
const fs = require("node:fs/promises");
const path = require("node:path");
const matter = require("gray-matter");
const { marked } = require("marked");

const POSTS_DIR = path.join(__dirname, "../posts");
const GLOSSARY_DIR = path.join(__dirname, "../ordbok");
const TEMPLATES_DIR = path.join(__dirname, "../templates");
const ASSETS_DIR = path.join(__dirname, "../assets");
const OUTPUT_DIR = path.join(__dirname, "../dist");

// Public address of the site, used for link previews when sharing.
const SITE_URL = "https://joipoi.github.io/Joel-AI/";
const SITE_NAME = "Joels AI-blogg";
const FEED_URL = `${SITE_URL}feed.xml`;

// Max length of the preview text shown when a link is shared.
const DESCRIPTION_LENGTH = 160;

// Old addresses that moved. Each gets a small page that sends the reader on,
// so links people already shared keep working.
const REDIRECTS = {
    "ai-ordbok": "termer"
};

// Filled in by loadGlossaries() before any page is turned into HTML.
// Every "## Heading" in the files in ordbok/ becomes a term that posts can
// link to with [[Term]] or [[Term|text to show]].
let glossaries = [];
let glossary = new Map();
// Slug of the page currently being built, so links inside a glossary to its
// own terms can point to "#term" instead of to another page.
let currentSlug = "";

marked.use({
    renderer: {
        // Give headings an id so the glossary (and other posts) can be linked to
        // a specific section, e.g. /posts/termer/#hallucination
        heading({ tokens, depth }) {
            const inner = this.parser.parseInline(tokens);
            const id = slugify(unescapeHtml(stripTags(inner)));
            return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
        }
    },
    extensions: [{
        // [[Term]] or [[Term|text to show]] -> link to the glossary with a popup.
        name: "glossaryTerm",
        level: "inline",
        start(src) {
            return src.indexOf("[[");
        },
        tokenizer(src) {
            const match = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(src);

            if (!match) {
                return undefined;
            }

            const term = match[1].trim();
            const entry = glossary.get(normalizeTerm(term));

            if (!entry) {
                throw new Error(
                    `[[${term}]] was not found in any glossary in ordbok/. ` +
                    `Known terms: ${[...new Set(glossary.values())].map(e => e.title).join(", ")}`
                );
            }

            return {
                type: "glossaryTerm",
                raw: match[0],
                text: (match[2] || term).trim(),
                entry
            };
        },
        renderer(token) {
            const { slug, nav } = token.entry.glossary;
            const href = currentSlug === slug
                ? `#${token.entry.id}`
                : `../${slug}/#${token.entry.id}`;

            return `<a class="glossary-term" href="${href}"` +
                ` data-glossary="${escapeHtml(nav)}"` +
                ` data-term="${escapeHtml(token.entry.title)}"` +
                ` data-definition="${escapeHtml(token.entry.definition)}"` +
                `>${escapeHtml(token.text)}</a>`;
        }
    }]
});

const dateFormatter = new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
});

async function readTemplate(filename) {
    return fs.readFile(
        path.join(TEMPLATES_DIR, filename),
        "utf8"
    );
}

async function build() {
    const postTemplate = await readTemplate("post.html");
    const indexTemplate = await readTemplate("index.html");
    // Substack e-mail signup, shown at the bottom of every post and the front page.
    const subscribeHtml = await readTemplate("subscribe.html");

    const files = (await fs.readdir(POSTS_DIR))
        .filter(file => file.endsWith(".md"))
        .sort();

    await loadGlossaries();

    const posts = [];

    for (const file of files) {
        const filePath = path.join(POSTS_DIR, file);
        const source = await fs.readFile(filePath, "utf8");

        // Separate frontmatter from the Markdown body.
        const { data, content } = matter(source);

        if (!data.title || !data.date) {
            throw new Error(
                `${file} must have a title and date in frontmatter`
            );
        }

        const date = new Date(data.date);

        if (Number.isNaN(date.getTime())) {
            throw new Error(`${file} has an invalid date`);
        }

        // Use the frontmatter slug if given, otherwise make one from the filename.
        const slug = slugify(data.slug || path.basename(file, ".md"));

        if (!slug) {
            throw new Error(`${file} produced an empty URL slug`);
        }

        if (posts.some(post => post.slug === slug) ||
            glossaries.some(g => g.slug === slug) ||
            slug in REDIRECTS) {
            throw new Error(`${file} has the same URL slug as another page: ${slug}`);
        }

        currentSlug = slug;

        posts.push({
            title: data.title,
            date: date.toISOString().slice(0, 10),
            displayDate: dateFormatter.format(date),
            slug,
            about: data.about === true,
            tags: [data.tags ?? []].flat().map(String),
            description: data.description
                ? String(data.description)
                : firstParagraphText(content),
            content: marked.parse(content)
        });
    }

    // Sort newest first.
    posts.sort((a, b) => b.date.localeCompare(a.date));

    // The post marked "about: true" is pinned to the top and linked in the header.
    const aboutPosts = posts.filter(post => post.about);

    if (aboutPosts.length > 1) {
        throw new Error("Only one post can have about: true in frontmatter");
    }

    const aboutPost = aboutPosts[0];

    // Recreate the generated output directory.
    await fs.rm(OUTPUT_DIR, { recursive: true, force: true });
    await fs.mkdir(OUTPUT_DIR, { recursive: true });
    await fs.cp(ASSETS_DIR, path.join(OUTPUT_DIR, "assets"), { recursive: true });

    // Generate an individual HTML page for every post and every glossary.
    // Glossaries use the same template but have no date or tags.
    for (const post of [...posts, ...glossaries]) {
        const dated = Boolean(post.date);

        const html = postTemplate
            .replaceAll("{{title}}", escapeHtml(post.title))
            .replaceAll("{{siteName}}", escapeHtml(SITE_NAME))
            .replaceAll("{{description}}", escapeHtml(post.description))
            .replaceAll("{{url}}", escapeHtml(postUrl(post)))
            .replaceAll("{{feedUrl}}", escapeHtml(FEED_URL))
            .replace("{{nav}}", () => navHtml("../../", aboutPost, post.slug))
            .replace("{{dateMeta}}", dated
                ? `<meta property="article:published_time" content="${escapeHtml(post.date)}">`
                : "")
            .replace("{{dateLine}}", dated
                ? `<p class="date"><time datetime="${escapeHtml(post.date)}">${escapeHtml(post.displayDate)}</time></p>`
                : "")
            .replace("{{tags}}", () => tagsHtml(post.tags ?? []))
            .replace("{{subscribe}}", () => subscribeHtml)
            .replace("{{content}}", () => post.content);

        await writePage(path.join("posts", post.slug), html);
    }

    // Small pages at old addresses that forward to the new ones.
    for (const [from, to] of Object.entries(REDIRECTS)) {
        await writePage(path.join("posts", from), `<!DOCTYPE html>
<html lang="sv">
<head>
    <meta charset="UTF-8">
    <title>Sidan har flyttat</title>
    <link rel="canonical" href="${escapeHtml(`${SITE_URL}posts/${to}/`)}">
    <meta http-equiv="refresh" content="0; url=../${to}/">
</head>
<body>
    <p>Sidan har flyttat till <a href="../${to}/">en ny adress</a>.</p>
    <script>location.replace("../${to}/" + location.hash);</script>
</body>
</html>
`);
    }

    // Generate the homepage listing.
    const postListHtml = posts
        .filter(post => !post.about)
        .map(post => `
        <article class="post">
            <h3>
                <a href="posts/${post.slug}/">
                    ${escapeHtml(post.title)}
                </a>
            </h3>
            <p class="date"><time datetime="${post.date}">${escapeHtml(post.displayDate)}</time></p>
            <p class="description">${escapeHtml(post.description)}</p>
        </article>
    `).join("\n");

    const pinnedHtml = aboutPost ? `
        <section class="pinned">
            <p class="pinned-label">Ny här? Börja här</p>
            <h3>
                <a href="posts/${aboutPost.slug}/">${escapeHtml(aboutPost.title)}</a>
            </h3>
            <p class="description">${escapeHtml(aboutPost.description)}</p>
        </section>
    ` : "";

    const indexHtml = indexTemplate
        .replaceAll("{{siteName}}", escapeHtml(SITE_NAME))
        .replaceAll("{{url}}", escapeHtml(SITE_URL))
        .replaceAll("{{feedUrl}}", escapeHtml(FEED_URL))
        .replace("{{nav}}", () => navHtml("", aboutPost, ""))
        .replace("{{pinned}}", pinnedHtml)
        .replace("{{subscribe}}", subscribeHtml)
        .replace("{{posts}}", () => postListHtml || "<p>Inga inlägg än.</p>");

    await fs.writeFile(
        path.join(OUTPUT_DIR, "index.html"),
        indexHtml,
        "utf8"
    );

    await fs.writeFile(
        path.join(OUTPUT_DIR, "feed.xml"),
        buildFeed(posts),
        "utf8"
    );

    console.log(`Built ${posts.length} posts successfully.`);
}

async function writePage(relativeDir, html) {
    const dir = path.join(OUTPUT_DIR, relativeDir);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "index.html"), html, "utf8");
}

// The menu at the top of every page: the about post and the glossaries.
// "root" is the way back to the front page from the page being built.
function navHtml(root, aboutPost, activeSlug) {
    const link = (slug, text) => {
        const current = slug === activeSlug ? ` aria-current="page"` : "";
        return `<a href="${root}posts/${slug}/"${current}>${escapeHtml(text)}</a>`;
    };

    const glossaryLinks = glossaries
        .map(g => link(g.slug, g.nav))
        .join(`<span aria-hidden="true">·</span>`);

    return `<nav class="site-nav">
            ${aboutPost ? link(aboutPost.slug, "Om bloggen") : ""}
            <span class="nav-group"><span class="nav-label">Ordböcker:</span> ${glossaryLinks}</span>
        </nav>`;
}

function tagsHtml(tags) {
    if (tags.length === 0) {
        return "";
    }

    const items = tags.map(tag => `<li>${escapeHtml(tag)}</li>`).join("");
    return `<ul class="tags">${items}</ul>`;
}

// RSS feed with the same posts as the front page, full text included.
function buildFeed(posts) {
    const items = posts
        .filter(post => !post.about)
        .map(post => `    <item>
      <title>${escapeHtml(post.title)}</title>
      <link>${escapeHtml(postUrl(post))}</link>
      <guid isPermaLink="true">${escapeHtml(postUrl(post))}</guid>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <description>${escapeHtml(post.description)}</description>
      <content:encoded>${escapeHtml(absoluteLinks(post))}</content:encoded>
    </item>`)
        .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeHtml(SITE_NAME)}</title>
    <link>${escapeHtml(SITE_URL)}</link>
    <description>${escapeHtml(SITE_NAME)}</description>
    <language>sv</language>
    <atom:link href="${escapeHtml(FEED_URL)}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

// Feed readers show a post outside the site, so relative glossary links and
// images need the full address to keep working.
function absoluteLinks(post) {
    return post.content
        .replaceAll('src="../../', `src="${SITE_URL}`)
        .replaceAll('href="../', `href="${SITE_URL}posts/`)
        .replaceAll('href="#', `href="${postUrl(post)}#`);
}

// Read every glossary in ordbok/ and collect each "## Heading" as a term.
// A heading like "Rekursiv Självförbättring, RSI(Recursive Self Improvement)"
// can be linked with any of its parts: [[RSI]], [[Rekursiv Självförbättring]] ...
// A heading that is a link, like "## [OpenAI](https://...)", uses the link text.
async function loadGlossaries() {
    const files = (await fs.readdir(GLOSSARY_DIR))
        .filter(file => file.endsWith(".md"))
        .sort();

    glossaries = [];
    glossary = new Map();

    for (const file of files) {
        const source = await fs.readFile(path.join(GLOSSARY_DIR, file), "utf8");
        const { data, content } = matter(source);

        if (!data.title) {
            throw new Error(`ordbok/${file} must have a title in frontmatter`);
        }

        const page = {
            file,
            title: String(data.title),
            nav: String(data.nav || data.title),
            slug: slugify(data.slug || path.basename(file, ".md")),
            source: content
        };

        if (glossaries.some(g => g.slug === page.slug)) {
            throw new Error(`ordbok/${file} has the same URL slug as another glossary: ${page.slug}`);
        }

        glossaries.push(page);

        let entry = null;

        for (const token of marked.lexer(content)) {
            if (token.type === "heading" && token.depth === 2) {
                const title = plainText(token.text);
                entry = { title, id: slugify(title), definition: "", glossary: page };

                const names = [title, ...title.split(/[(),]/)];

                for (const name of names) {
                    const key = normalizeTerm(name);
                    const existing = glossary.get(key);

                    if (!key) {
                        continue;
                    }

                    if (existing && existing.glossary !== page) {
                        throw new Error(
                            `"${name.trim()}" is a term in both ordbok/${existing.glossary.file} ` +
                            `and ordbok/${file}. Rename one of them so [[${name.trim()}]] ` +
                            `knows where to go.`
                        );
                    }

                    glossary.set(key, entry);
                }
            } else if (entry && token.type === "paragraph") {
                addDefinition(entry, plainText(token.text));
            } else if (entry && token.type === "list") {
                // One line per bullet point in the popup.
                addDefinition(entry, token.items.map(item => plainText(item.text)).join("\n"));
            }
        }
    }

    // Turn the glossaries into HTML only now, when every term is known,
    // so a glossary can link to terms in the other glossaries.
    for (const page of glossaries) {
        currentSlug = page.slug;
        page.description = firstParagraphText(page.source);
        page.content = marked.parse(page.source);
    }
}

function addDefinition(entry, text) {
    entry.definition = entry.definition ? `${entry.definition}\n${text}` : text;
}

// Markdown to plain text: "[OpenAI](https://...)" -> "OpenAI",
// "[[Hallucination|hallucinera]]" -> "hallucinera".
function plainText(markdown) {
    const withoutTerms = String(markdown)
        .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
        .replace(/\[\[([^\]]+)\]\]/g, "$1");

    return unescapeHtml(stripTags(marked.parseInline(withoutTerms)))
        .replace(/[ \t]+/g, " ")
        .trim();
}

function stripTags(html) {
    return String(html).replace(/<[^>]*>/g, "");
}

function normalizeTerm(value) {
    return String(value).toLowerCase().replace(/\s+/g, " ").trim();
}

// Turn a filename like "AI_företag" into a clean URL part like "ai-foretag".
function slugify(value) {
    return String(value)
        .toLowerCase()
        .replace(/[åä]/g, "a")
        .replace(/ö/g, "o")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function postUrl(post) {
    return `${SITE_URL}posts/${post.slug}/`;
}

// Use the first paragraph of the post as preview text, shortened if needed.
function firstParagraphText(markdown) {
    // Skip paragraphs without text, e.g. a post that starts with an image.
    const text = marked.lexer(markdown)
        .filter(token => token.type === "paragraph")
        .map(paragraph => unescapeHtml(
            marked.parser([paragraph]).replace(/<[^>]*>/g, "")
        ).replace(/\s+/g, " ").trim())
        .find(Boolean) ?? "";

    if (text.length <= DESCRIPTION_LENGTH) {
        return text;
    }

    const cut = text.slice(0, DESCRIPTION_LENGTH);
    return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function unescapeHtml(value) {
    return value
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}

build().catch(error => {
    console.error("Build failed:", error);
    process.exitCode = 1;
});
