// Skapar demo.js (en färdig demolottning där alla koder är 1234). Kör: node verktyg/skapa-demo.js
const fs = require('fs'), path = require('path');
require(path.join(__dirname, '..', 'santa-crypto.js'));
const { draw, makeGroup } = globalThis.SantaCrypto;
(async () => {
  const names = ['Anna', 'Björn', 'Clara', 'David', 'Elsa', 'Filip', 'Greta', 'Hugo', 'Ida', 'Johan'];
  const map = draw(names, [['Anna', 'Björn']], true);
  const pins = Object.fromEntries(names.map((n) => [n, '1234']));
  const data = { demo: true, title: 'Hemliga Tomten',
    event: { subtitle: 'Tomteverkstaden · 2026', budget: '300 kr', date: '2026-12-23T18:00', place: 'Hemma hos mormor', note: 'Glögg och pepparkakor bjuder tomten på!' } };
  const hash = 'd=' + await makeGroup(data, names, map, pins);
  fs.writeFileSync(path.join(__dirname, '..', 'demo.js'), '/* DEMO – alla koder är 1234. Skapad av verktyg/skapa-demo.js */\nwindow.DEMO_HASH = ' + JSON.stringify(hash) + ';\n');
  console.log('OK, länkdelen är', hash.length, 'tecken');
})();
