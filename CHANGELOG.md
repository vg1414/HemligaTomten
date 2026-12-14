# Changelog

## 2026-12-14 (delning)
- Förhandsvisning när länken delas: bild (träskylt + paket), rubrik och text via Open Graph-taggar.
- Riktiga ikoner (flik, iPhone-hemskärm) i stället för emoji-ikonen.

## 2026-12-14
- Första versionen, byggd på SecretSanta. Vem som helst kan nu göra en egen lottning på skapa.html.
- Lottningen ligger krypterad i länken (`#d=…`), så det behövs varken data.js, GitHub eller någon server.
- Kompakt binärt länkformat: mottagaren krypteras som ett nummer, salten är gemensam och kontrollsumman 4 byte. Länken för 10 personer krympte från ca 1 900 till ca 225 tecken.
- Gemensam länk + koder, och en personlig länk per person där koden redan finns med.
- Startsida med "Gör er egen lottning" och demo. Meddelande när en länk är avklippt.
- Notiserna (ntfy) är borttagna.
