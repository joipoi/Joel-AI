---
title: Hur fungerar AI faktiskt?
date: 2026-11-27
tags:
  - förklarat
---
Jag tänker alla har hört talas om AI nu men det är nog många som har ingen aning om vad det faktiskt är och hur det funkar. Jag tror jag kan ge en väldigt grundläggande förklaring utan att bli för teknisk. Jag vill gå igenom specifikt text-baserad AI som t.ex. ChatGPT. 

# Olika sorters AI
En sak jag märker att folk ofta missförstår är att de tror dagens AI (t.ex. ChatGPT) är den enda sortens AI som finns. Det verkar som vissa tror att AI började 2022 när ChatGPT kom ut. I verkligheten så har AI diskuterats sedan 40-talet och vi har haft användbar AI sedan typ 80-talet.  [En schack-AI slog världsmästaren 1997](https://en.wikipedia.org/wiki/Deep_Blue_versus_Garry_Kasparov),  [Google translate använde AI circa 2006](https://en.wikipedia.org/wiki/Google_Translate#Translation_methodology), osv. 

Den sortens AI som vi pratar mest om nu är en specifik sort AI som kallas Large Language Model (Stor Språkmodell). Denna sortens AI visade väldigt mycket potential under 2010-talet och verkar nu vara den bästa sortens AI. Om du hör någon prata om AI idag, är det nästan säkert de pratar om denna sortens AI.
# Träning
Så hur gör man en LLM(Large Language Model)? Jag ska försöka förklara på ett enkelt sätt.

För att träna en AI behöver man såklart en dator. En vanlig dator använder chip som kallas CPU men när man tränar AI använder man något annat som kallas GPU. Det är ett chip som förut användes mest för att spela datorspel. Cirka 2012 kom man på att dessa chip är super bra på att träna AI så det är nu vad de flesta använder. Det finns vissa företag som inte använder GPU och har gjort helt andra sorters chip t.ex. Google, men de flesta behöver GPU. Det företag som gör bäst GPU är [[Nvidia]], vilket gör dem till ett super viktigt och rikt företag.

## Början (pre-training)
Det första steget som brukar kallas 'pre-training' är till för att AI:n ska förstå språk och grundläggande fakta. 

LLM är designade att gissa vad nästa ord är i en text. Så om texten är "Jag är 20 år \_\_", så borde den gissa att nästa ord är "gammal". För att träna den att förstå detta så behöver vi extrema mängder text. AI-företag hämtar denna texten från Internet och böcker. 

När vi har text så kan vi gömma ett ord och låta modellen gissa vad ordet är, sedan kollar vi om den hade rätt. Efter varje gissning så ändrar vi lite på modellen så den ger en bättre gissning, vi gör detta biljoner gånger tills AI:n börjar ha rätt oftare.

När man tränar AI:n så här så vet man inte exakt hur resultatet kommer bli. Vi har koll på datan och på algoritmerna, men vi kan inte helt veta hur det blir när vi sätter ihop dem. Man brukar ibland säga att vi skapar inte AI:n utan att den växer fram, på samma sätt att man skapar inte ett äppleträd, man bara planterar frö och vattnar. 

## Nästa steg (post-training)
När man är klar med det första steget så har man en AI som förstår språk och fakta om världen, men det räcker inte. Om AI:n bara gissar nästa ord så kommer den inte svara på frågor ordentligt. Den måste förstå att det finns en användare och att dess mål är att hjälpa användaren. Detta fixar man med 'post-training'.

Det finns ungefär 3 olika sorters post-training:

1.) Man skriver ett exempel på en fråga från en användare och ett bra svar och visar  AI:n, på detta sätt kan den förstå hur den ska bete sig. 

2.) Man låter AI:n generera svar och ger betyg på hur bra svaret är. På detta sätt lär den sig vad som är bra svar och vad som är dåligt. Dessa betyg på hur bra svaret är kan antingen ges av människor eller (speciellt nu för tiden) andra AI-modeller.

3.) Man ger den utmaningar inom olika ämnen som programmering eller matematik. AI:n försöker lösa dessa utmaningar och ändras lite beroende på om den lyckas eller inte. Detta görs hundra-tusentals gånger.


# Användning
När en modell har blivit färdigtränad så släpps den till användare, den fortsätter inte sin träning efter detta. Det finns en tydlig gräns mellan träning och när användare får tillgång, dagens AI kan inte lära sig medan den används. Men det är många AI företag som tränar nästa modeller på användares konversationer med tidigare modeller, så din chatt med AI är inte helt privat.

Det betyder också att AI:n vet ingenting som har hänt efter träningen avslutades.  Man brukar kalla sista datumet den känner till för "cut-off date" (brytdatum). Detta datumet brukar vara flera månader innan den släpps till användare, en modell som släpps i november kanske inte vet vad som hände i september.

Fast ibland kanske det verkar som AI:n lär sig saker om dig från tidigare konversationer. Det är annorlunda från träning. Det som faktiskt händer är att viss information om användaren från tidigare konversationer läggs till i början av en ny konversation. Detta syns inte till dig som användare. Om du tidigare hade en konversation med AI:n om att du älskar jordgubbar så kan det se ut typ så här för AI:n:
"användare-fakta = Joel gillar Jordgubbar".

Så nästa konversation finns det med och AI:n kan tänka på det och nämna det, men det är fortfarande bara text. 

# Modeller
AI-företag håller alltid på att träna nya och bättre modeller. De släpper nya konstant. De brukar också ha olika sorters modeller. Vissa är extra smarta men är mycket dyra medan andra är billigare men inte lika smarta. De kan ha olika namn så det kan bli lite svårt att hålla koll på. Det brukas släppas en ny modell ungefär varje månad, den hastigheten har ökats på senaste tiden.

Här är en bild på vad de 3 största företagen kallar sina AI idag:

![AI Model Names](../../assets/images/ai-model-names.png)