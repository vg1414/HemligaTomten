// Skapar demo.js (en färdig demolottning där alla koder är 1234). Kör: node verktyg/skapa-demo.js
const fs = require('fs'), path = require('path');
require(path.join(__dirname, '..', 'santa-crypto.js'));
const { draw, encryptFor, pack, makeId } = globalThis.SantaCrypto;
(async () => {
  const names = ['Anna', 'Björn', 'Clara', 'David', 'Elsa', 'Filip', 'Greta', 'Hugo', 'Ida', 'Johan'];
  const ITER = 300000;
  const map = draw(names, [['Anna', 'Björn']], true);
  const people = [];
  for (const n of names) people.push(await encryptFor(n, '1234', { to: map[n] }, ITER));
  const data = { v: 1, id: makeId(), demo: true, title: 'Hemliga Tomten', iterations: ITER,
    event: { subtitle: 'Tomteverkstaden · 2026', budget: '300 kr', date: '2026-12-23T18:00', place: 'Hemma hos mormor', note: 'Glögg och pepparkakor bjuder tomten på!' },
    people };
  const hash = 'd=' + await pack(data);
  fs.writeFileSync(path.join(__dirname, '..', 'demo.js'), '/* DEMO – alla koder är 1234. Skapad av verktyg/skapa-demo.js */\nwindow.DEMO_HASH = ' + JSON.stringify(hash) + ';\n');
  console.log('OK, länkdelen är', hash.length, 'tecken');
})();
