/* Hemliga Tomten – kryptering, dragning och länkformat.
   Delas av index.html, skapa.html och demo-skriptet (Node 18+).
   Varje persons resultat krypteras med AES-GCM. Nyckeln tas fram ur
   personens PIN + namn med PBKDF2, så att länken inte avslöjar något.
   Hela lottningen packas sedan ihop och läggs i länken efter #,
   så att ingen server behövs. */
(function (g) {
  const subtle = g.crypto.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const toB64 = (buf) => {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  };
  const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const toB64url = (buf) => toB64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromB64url = (s) => fromB64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));

  /* Kompakt länkformat (version 2), allt binärt och sedan base64url:
       [version][flaggor][salt 16][antal n][n × 5 byte krypterat][text]
     Texten = rubrik, underrubrik, budget, datum, plats, meddelande och sedan
     alla namn, åtskilda med \u0000. Varje persons 5 byte = mottagarens nummer
     (1 byte) krypterat med AES-GCM + 4 byte kontrollsumma. Ett nummer har
     alltid samma längd, så inget avslöjas av längden. */
  const VER = 2, ITER = 300000, TAG = 32, SALT = 16;
  const FIELDS = ['subtitle', 'budget', 'date', 'place', 'note'];
  const norm = (name) => name.normalize('NFC').trim().toLowerCase();

  async function deriveKey(pin, name, salt) {
    const base = await subtle.importKey('raw', enc.encode(pin + '|' + norm(name)), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
  // Varje nyckel används bara en gång (namn + kod + salt är unika), så en fast IV är ofarlig.
  const IVEC = new Uint8Array(12);

  async function encryptIndex(name, pin, salt, idx) {
    const key = await deriveKey(pin, name, salt);
    return new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: IVEC, tagLength: TAG }, key, new Uint8Array([idx])));
  }

  /* Skapar länkdelen. names ska vara i den ordning de visas, map = { giver: mottagare }. */
  async function makeGroup({ title, event = {}, demo = false }, names, map, pins) {
    const salt = g.crypto.getRandomValues(new Uint8Array(SALT));
    const n = names.length;
    if (n > 255) throw new Error('För många deltagare');
    const text = enc.encode([title || '', ...FIELDS.map((f) => event[f] || ''), ...names].join('\u0000'));
    const out = new Uint8Array(3 + SALT + n * 5 + text.length);
    out[0] = VER; out[1] = demo ? 1 : 0; out.set(salt, 2); out[2 + SALT] = n;
    for (let i = 0; i < n; i++) out.set(await encryptIndex(names[i], pins[names[i]], salt, names.indexOf(map[names[i]])), 3 + SALT + i * 5);
    out.set(text, 3 + SALT + n * 5);
    return toB64url(out);
  }

  /* Läser länkdelen. Kastar fel om den är trasig. */
  function readGroup(str) {
    const b = fromB64url(str);
    if (b[0] !== VER) throw new Error('Okänd version');
    const salt = b.slice(2, 2 + SALT), n = b[2 + SALT], start = 3 + SALT + n * 5;
    const parts = dec.decode(b.slice(start), { fatal: true }).split('\u0000');
    if (n < 2 || parts.length !== 1 + FIELDS.length + n) throw new Error('Trasig länk');
    const event = {}; FIELDS.forEach((f, i) => { if (parts[1 + i]) event[f] = parts[1 + i]; });
    const people = parts.slice(1 + FIELDS.length).map((name, i) => ({ name, ct: b.slice(3 + SALT + i * 5, 3 + SALT + i * 5 + 5) }));
    return { title: parts[0], event, demo: !!(b[1] & 1), id: toB64url(salt.slice(0, 6)), salt, people };
  }

  // Returnerar { to: mottagarens namn }. Kastar fel om koden är fel (AES-GCM upptäcker det).
  async function decryptFor(group, person, pin) {
    const key = await deriveKey(pin, person.name, group.salt);
    const pt = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: IVEC, tagLength: TAG }, key, person.ct));
    const to = group.people[pt[0]];
    if (!to) throw new Error('Trasig länk');
    return { to: to.name };
  }

  function randInt(n) {
    // Opartiskt slumptal 0..n-1
    const max = Math.floor(0x100000000 / n) * n;
    const a = new Uint32Array(1);
    do g.crypto.getRandomValues(a); while (a[0] >= max);
    return a[0] % n;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* Dra lotter. exclusions = [[a,b],...] gäller åt båda håll.
     avoidMutual = ingen får någon som också fått en själv.
     Returnerar { giver: mottagare } eller null om det är omöjligt. */
  function draw(names, exclusions = [], avoidMutual = false) {
    const banned = new Set();
    for (const [a, b] of exclusions) {
      banned.add(a + '\u0000' + b);
      banned.add(b + '\u0000' + a);
    }
    for (let attempt = 0; attempt < 50000; attempt++) {
      const perm = shuffle(names);
      let ok = true;
      const map = {};
      for (let i = 0; i < names.length && ok; i++) {
        const giver = names[i], recv = perm[i];
        if (giver === recv || banned.has(giver + '\u0000' + recv)) ok = false;
        map[giver] = recv;
      }
      if (ok && avoidMutual) {
        for (const giver of names) if (map[map[giver]] === giver) { ok = false; break; }
      }
      if (ok) return map;
    }
    return null;
  }

  function makePin(used) {
    let pin;
    do pin = String(randInt(10000)).padStart(4, '0');
    while (used.has(pin) || /^(\d)\1{3}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin));
    used.add(pin);
    return pin;
  }

  g.SantaCrypto = { makeGroup, readGroup, decryptFor, draw, makePin, shuffle };
})(typeof window !== 'undefined' ? window : globalThis);
