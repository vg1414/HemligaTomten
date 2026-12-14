# 🎅 Hemliga Tomten

En julig Secret Santa-sida som vem som helst kan använda för sin familj eller sitt kompisgäng. Någon gör lottningen, skickar ut en länk, och var och en trycker på sin namnlapp och får se en animerad dragning som visar vem man ska ge en julklapp till. Ingen, inte ens den som lottar, ser vem som fått vem.

**Sidan:** https://vg1414.github.io/HemligaTomten/
**Gör en lottning:** https://vg1414.github.io/HemligaTomten/skapa.html

Bygger på [SecretSanta](https://github.com/vg1414/SecretSanta) (Davids egen familjeversion), men utan data.js och utan notiser.

## Funktioner
- **Startsida** med knappar för att göra en egen lottning eller prova en demo (alla koder 1234).
- **Skapa-sidan (Tomtens kontor):** rubrik, budget, datum, plats, meddelande, deltagare (högst 30 tecken per namn), undantag (par som inte får dra varandra) och valet att inga två personer får varandra.
- **Resultat:** en gemensam länk för gruppen, en 4-siffrig kod per person och en personlig länk per person (koden följer med, så den personen behöver inte skriva något). "Dela" öppnar telefonens dela-meny, och på datorn kopieras texten.
- Senaste lottningen (länkar och koder) sparas i webbläsaren som gjorde den, så att man kan komma tillbaka till den.
- **Gruppens sida:** samma som originalet. Namnlappar, PIN-ark som går att svepa ner, dragningsshow med säck, karusell, paket, konfetti och klockspel, uppdragskort, infoskyltar, snö, ljusslinga och ljud.
- **Personlig länk:** hälsar personen med namn, lyfter fram hennes eller hans lapp och skriver i koden av sig själv.
- **Trasig (avklippt) länk** ger ett tydligt meddelande.
- **Förhandsvisning när länken delas** (SMS, iMessage, WhatsApp, Messenger): bild med träskylten och paketet, rubrik och kort text (Open Graph-taggar). Samma för alla grupper, eftersom delen efter # aldrig skickas till den som hämtar förhandsvisningen. Riktig ikon för flikar och iPhones hemskärm.

## Så fungerar det (ingen server)
1. På skapa-sidan lottas allt i webbläsaren. Varje deltagares mottagare sparas som ett nummer (1 byte) och krypteras med AES-GCM. Nyckeln tas fram ur PIN + namn med PBKDF2 i 300 000 varv. Kontrollsumman är 4 byte, så en felskriven kod upptäcks (risken att fel kod godkänns är 1 på 4 miljarder).
2. Allt packas binärt: version, flaggor, gemensam salt (16 byte), antal, 5 byte per person och sist texterna (rubrik, info och namn). Sedan görs det om till base64url och läggs i länken efter `#d=`. En personlig länk har dessutom `&n=<nummer>&k=<kod>`.
3. Delen efter `#` skickas aldrig till servern. GitHub Pages ser alltså inget, och inget sparas någonstans utom i länken.
4. Länkdelens längd: ca 90 tecken för 3 personer, 125 för 5, 225 för 10 och 280 för 14 (plus adressen och längre infotexter).
5. "Redan sett" sparas per grupp (början av salten är gruppens id) i webbläsaren, så att flera grupper inte blandas ihop.

### Säkerhet, ärligt sagt
Det räcker gott för en familj. Den som har allas koder (den som lottade) kan logga in som någon annan. Den som har länken kan i teorin prova alla 10 000 koder på sin egen dator, men det tar en stund på grund av PBKDF2. En personlig länk innehåller koden, så den ska bara skickas till rätt person.

## Filer
| Fil | Vad |
|---|---|
| `index.html` | Startsidan och gruppens sida (läser lottningen ur länken) |
| `skapa.html` | Lottning, koder och länkar |
| `santa-crypto.js` | Kryptering, lottning och länkformat (delas av båda sidorna) |
| `demo.js` | Färdig demolottning (alla koder 1234) |
| `bilder/` | Delningsbild (`dela.jpg`, 1200×630) och ikoner |
| `verktyg/bilder.html` + `verktyg/skapa-bilder.js` | Ritar och fotograferar bilderna (`node verktyg/skapa-bilder.js`, kräver Chromium) |
| `verktyg/skapa-demo.js` | Skapar en ny `demo.js` (`node verktyg/skapa-demo.js`) |

Made by: David Hefner
