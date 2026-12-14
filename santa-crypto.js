/* Hemliga Tomten – kryptering, dragning och länkformat.
   Delas av index.html, skapa.html och demo-skriptet (Node 18+).
   Varje persons resultat krypteras med AES-GCM. Nyckeln tas fram ur
   personens PIN + namn med PBKDF2, så att länken inte avslöjar något.
   Hela lottningen packas sedan ihop (komprimeras) och läggs i länken
   efter #, så att ingen server behövs. */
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

  const PAD = 64; // bytes – räcker för {"to":"…"} med namn på upp till 40 tecken
  const SALT = 16, IV = 12;
  const norm = (name) => name.normalize('NFC').trim().toLowerCase();

  async function deriveKey(pin, name, salt, iterations) {
    const base = await subtle.importKey('raw', enc.encode(pin + '|' + norm(name)), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /* Returnerar [namn, blob] där blob = salt + iv + krypterad text (base64). */
  async function encryptFor(name, pin, payload, iterations) {
    const salt = g.crypto.getRandomValues(new Uint8Array(SALT));
    const iv = g.crypto.getRandomValues(new Uint8Array(IV));
    const key = await deriveKey(pin, name, salt, iterations);
    // Fyll ut till fast längd så att den krypterade textens längd inte avslöjar namnets längd.
    const raw = enc.encode(JSON.stringify(payload));
    if (raw.length > PAD) throw new Error('För långt namn');
    const padded = new Uint8Array(PAD).fill(32); // mellanslag – ofarligt i JSON
    padded.set(raw);
    const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, padded));
    const blob = new Uint8Array(SALT + IV + ct.length);
    blob.set(salt); blob.set(iv, SALT); blob.set(ct, SALT + IV);
    return [name, toB64(blob)];
  }

  // Kastar fel om PIN är fel (AES-GCM upptäcker det).
  async function decryptFor(person, pin, iterations) {
    const [name, b64] = person;
    const blob = fromB64(b64);
    const key = await deriveKey(pin, name, blob.slice(0, SALT), iterations);
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: blob.slice(SALT, SALT + IV) }, key, blob.slice(SALT + IV));
    return JSON.parse(dec.decode(pt));
  }

  /* Lottningen ⇄ text som får plats i en länk (JSON → deflate → base64url). */
  async function streamBytes(bytes, stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function pack(data) {
    return toB64url(await streamBytes(enc.encode(JSON.stringify(data)), new CompressionStream('deflate-raw')));
  }
  async function unpack(text) {
    return JSON.parse(dec.decode(await streamBytes(fromB64url(text), new DecompressionStream('deflate-raw'))));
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

  // Kort slumpat id för gruppen – håller isär olika gruppers "redan sett" i webbläsaren.
  function makeId() {
    return toB64url(g.crypto.getRandomValues(new Uint8Array(6)));
  }

  g.SantaCrypto = { encryptFor, decryptFor, draw, makePin, makeId, pack, unpack, shuffle };
})(typeof window !== 'undefined' ? window : globalThis);
