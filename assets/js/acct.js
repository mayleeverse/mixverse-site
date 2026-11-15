// Accounts: a name you sign up with is yours, and nobody else can use it ("USERNAME TAKEN"). There's no server of our
// own, so the accounts live on the same free public MQTT relays as WORLD (js/net/mqtt.js): one retained record per name
// on every relay that answers. A record holds the name, its public key (ECDSA P-256) and its private key twice over,
// locked (AES-GCM, key from PBKDF2) once with your password and once with your recovery code, and a salted hash of
// your backup email if you gave one; the record is signed with its own key, so only whoever holds the key can change it.
// * SIGN UP checks every relay for the name first, then publishes the record and checks again (two people grabbing the
//   same name at the same moment: the first record wins).
// * SIGN IN on any computer fetches the record and unlocks the key with your password.
// * FORGOT PASSWORD unlocks it with the recovery code you were given at sign-up and sets a new password.
//   FORGOT USERNAME finds your name from your backup email (only its hash is kept, never the email itself).
// * In a world, everyone signs their hello with their key, so the others can check it's really them. The creator's
//   account (mayleeverse) is checked against her public key built into the game: nobody else can ever wear her badge.
// * VERIFIED ARTISTS: the creator makes an ARTIST CODE for a name (signed with her key). An account with a valid code
//   for its own name wears the VERIFIED ARTIST badge; a code also opens the names kept back for the game's artists
//   (r1nner, neezoo...). She can take a badge back (a signed note on the relays; a newer code gives it again).
// * PARTNERS: the same with a PARTNER CODE (MXP:...) and the PARTNER badge, taken back on its own. One account can
//   wear both.
// Your own record is put back on the relays each time you sign in or open WORLD (public relays forget things).
import { mqttConnect, textOf } from './mqtt.js';

export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt'];
const NS = 'mixverse-mayleeverse/acct1';
// the creator: her public key (her private key never ships with the game; she imports her key file once to sign up)
export const CREATOR = { name: 'mayleeverse', pub: 'BB2cymyk2jnz/bYAeXG2BzLLFMctFr7RMoo9EsHM6cuW7sUOKgm2Bjeftx2AQVIDubl+iBKmnfJg3Q3i9BfodcE=' };
const RESERVED = new Set(['mixverse', 'admin', 'administrator', 'moderator', 'mod', 'owner', 'creator', 'staff', 'system', 'official', 'support', 'host', 'guest', 'player', 'mayleverse', 'maylee', 'syaski', 'alki', 'r1nner', 'neezoo']);
// banned from MiXVERSE for good (the creator's call): no account, no sign-in, no badge, and in a world the others never let
// them in. Any name containing one of these counts.
const BANNED = ['kalijero'];
export const isBanned = (n) => { const k = String(n || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return BANNED.some(b => k.includes(b)); };
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fag', 'retard', 'whore', 'slut', 'rape', 'kys', 'dick', 'pussy', 'porn', 'nazi'];
const LOCAL = 'mixverse.acct.v1', PINS = 'mixverse.acct.pins.v1', REVOKES = 'mixverse.acct.revokes.v1';
const IT = 210000;   // (PBKDF2 rounds: slow enough to make guessing a password from a record expensive)

const enc = new TextEncoder();
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(String(s || '')), c => c.charCodeAt(0));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
export const nameKey = (n) => String(n || '').trim().toLowerCase();

// ---- names: 3 to 12 letters, numbers, _ . - (the player card's name); none of the worst words; a few kept back
export function checkName(n, artist = false) {   // (artist: it comes with an artist code, which opens the names kept back)
  const v = String(n || '').trim();
  if (v.length < 3) return 'NAME: 3 CHARACTERS OR MORE';
  if (v.length > 12) return 'NAME: 12 CHARACTERS AT MOST';
  if (!/^[A-Za-z0-9_.\-]+$/.test(v)) return 'NAME: LETTERS, NUMBERS, _ . - ONLY';
  const k = nameKey(v).replace(/[_.\-]/g, '');
  if (BAD.some(w => k.includes(w))) return "THAT NAME ISN'T ALLOWED";
  if (isBanned(v)) return 'THAT NAME IS BANNED';
  if (k.includes('maylee') || k.includes('mixverse') || (RESERVED.has(nameKey(v)) && !artist)) return 'THAT NAME IS RESERVED';   // (nothing that passes for the creator)
  return '';
}
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function recoveryCode() {   // (16 characters in 4 groups, no look-alikes: 0/O, 1/I)
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = rnd(16); let s = '';
  for (let i = 0; i < 16; i++) { s += A[r[i] % A.length]; if (i % 4 === 3 && i < 15) s += '-'; }
  return s;
}

// ---- crypto
async function pbkdf(secret, saltB64, it = IT) {
  const base = await crypto.subtle.importKey('raw', enc.encode('mxv-acct|' + secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(saltB64), iterations: it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function lock(key, u8) { const iv = rnd(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, u8)); const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return b64(o); }
async function unlock(key, s) { try { const u = unb64(s); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12))); } catch (e) { return null; } }
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
async function newPair() {
  const k = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  return { pub: b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))), pkcs8: b64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', k.privateKey))) };
}
const privOf = (pkcs8) => crypto.subtle.importKey('pkcs8', unb64(pkcs8), ALG, false, ['sign']);
async function sign(pkcs8, s) { return b64(new Uint8Array(await crypto.subtle.sign(SIG, await privOf(pkcs8), enc.encode(s)))); }
const pubCache = new Map();
async function verify(pubB64, s, sigB64) {
  try {
    let k = pubCache.get(pubB64); if (!k) { k = await crypto.subtle.importKey('raw', unb64(pubB64), ALG, false, ['verify']); pubCache.set(pubB64, k); }
    return await crypto.subtle.verify(SIG, k, unb64(sigB64), enc.encode(s));
  } catch (e) { return false; }
}
// (a private key matches a public key: it signs something the public key accepts)
async function matches(pkcs8, pub) { try { return await verify(pub, 'mxv-check', await sign(pkcs8, 'mxv-check')); } catch (e) { return false; } }
async function sha(s) { return b64(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c])); }
const mailHash = (email) => sha('mxv-mail|' + String(email || '').trim().toLowerCase());

// ---- the records
// (ts: when the name was first taken; up: this version of it; ac / pc: the artist / partner code. pc only when there is
// one, so the records made before partners still check)
const canon = (r) => JSON.stringify([r.v, r.n, r.pub, r.salt, r.it, r.ek, r.rk, r.eh || '', r.ts, r.up || 0, r.ac || ''].concat(r.pc ? [r.pc] : []));
async function validRecord(r, key) {
  if (!r || r.v !== 1 || typeof r.n !== 'string' || nameKey(r.n) !== key || typeof r.pub !== 'string' || typeof r.sig !== 'string' || !(r.ts > 0)) return false;
  if (key === CREATOR.name && r.pub !== CREATOR.pub) return false;   // (her name only ever with her key)
  return verify(r.pub, canon(r), r.sig);
}
// ---- badge codes: <MXA for an artist, MXP for a partner>:<name>:<when, base 36>:<the creator's signature>, and the
// creator taking a badge back (each badge on its own: rv/ for the artist badge, rvp/ for the partner one)
const ROLE = {
  artist: { tag: 'MXA', text: 'mxv-artist', rv: 'mxv-revoke', topic: 'rv', field: 'ac' },
  partner: { tag: 'MXP', text: 'mxv-partner', rv: 'mxv-revoke-partner', topic: 'rvp', field: 'pc' },
};
const codeText = (role, key, ts) => `${ROLE[role].text}|${key}|${ts}`, revokeText = (role, key, ts) => `${ROLE[role].rv}|${key}|${ts}`;
export function parseCode(code) {
  const m = /^(MXA|MXP):([a-z0-9_.\-]{3,12}):([0-9a-z]{1,12}):([A-Za-z0-9+/=]{40,140})$/.exec(String(code || '').trim().replace(/\s+/g, ''));
  return m ? { role: m[1] === 'MXP' ? 'partner' : 'artist', key: m[2], ts: parseInt(m[3], 36), sig: m[4] } : null;
}
export const parseArtistCode = parseCode;
const validCode = (c) => !!c && !!ROLE[c.role] && c.ts > 0 && verify(CREATOR.pub, codeText(c.role, c.key, c.ts), c.sig);
const validRevoke = (rv, key, role) => !!rv && rv.n === key && rv.ts > 0 && typeof rv.sig === 'string' && verify(CREATOR.pub, revokeText(role, key, rv.ts), rv.sig);
const fieldOf = (c) => `${c.ts.toString(36)}:${c.sig}`;
// (a record's own code for a badge: for its own name, signed by the creator, and not taken back since)
async function validRole(rec, role) {
  const f = rec?.[ROLE[role].field]; if (!f) return false;
  const [t36, sig] = String(f).split(':'), key = nameKey(rec.n), ts = parseInt(t36, 36);
  if (!(await validCode({ role, key, ts, sig }))) return false;
  const rv = rvCache.get(key)?.[role];
  return !(rv && rv.ts >= ts && (await validRevoke(rv, key, role)));
}
const badgesOf = async (rec) => ({ artist: await validRole(rec, 'artist'), partner: await validRole(rec, 'partner') });
// the badge a player wears, as the UI names it: 'creator', 'artist', 'partner', 'artist partner', or 'ok' (signed in)
export const badgeKind = (x) => x?.creator ? 'creator' : [x?.artist && 'artist', x?.partner && 'partner'].filter(Boolean).join(' ') || 'ok';
const rvCache = new Map();   // name -> { artist, partner }: the creator's newest take-back of each badge
const pins = () => { try { return JSON.parse(localStorage.getItem(PINS) || '{}') || {}; } catch (e) { return {}; } };
function pin(key, pub) { try { const p = pins(); if (!p[key]) { p[key] = pub; localStorage.setItem(PINS, JSON.stringify(p)); } } catch (e) {} }

// ---- the relays: connect to every one that answers (in parallel), do something, hang up
async function withRelays(fn, { timeout = 6000 } = {}) {
  const got = new Map();   // topic -> [payload text]
  const cs = (await Promise.all((globalThis.__ACCT_RELAYS || RELAYS).map(url => mqttConnect(url, { clientId: 'mxa' + b64(rnd(6)).replace(/[^A-Za-z0-9]/g, ''), keepalive: 30, timeout,
    onMessage: (t, p) => { const a = got.get(t) || []; a.push(textOf(p)); got.set(t, a); } }).catch(() => null)))).filter(Boolean);
  if (!cs.length) throw new Error("COULDN'T REACH THE ACCOUNT RELAYS. CHECK YOUR INTERNET");
  try { return await fn(cs, got); } finally { for (const c of cs) { try { c.close(); } catch (e) {} } }
}
// the record for a name (null: nobody has it). When relays disagree: the one this computer has seen before, else the
// first one ever made
const recCache = new Map();
async function readRecord(key, cs, got, wait = 1800) {
  const topic = `${NS}/u/${key}`, rvt = { artist: `${NS}/rv/${key}`, partner: `${NS}/rvp/${key}` };
  for (const t of [topic, rvt.artist, rvt.partner]) { got.delete(t); for (const c of cs) c.subscribe(t); }
  await sleep(wait);
  const rvs = {};   // (the creator's newest take-back of each badge for this name, if any)
  for (const role of ['artist', 'partner']) {
    let rv = null;
    for (const s of got.get(rvt[role]) || []) { try { const j = JSON.parse(s); if ((!rv || j.ts > rv.ts) && (await validRevoke(j, key, role))) rv = j; } catch (e) {} }
    rvs[role] = rv;
  }
  rvCache.set(key, rvs);
  const L = [];
  for (const s of got.get(topic) || []) { try { const r = JSON.parse(s); if (await validRecord(r, key)) L.push(r); } catch (e) {} }
  if (!L.length) return null;
  const pinned = pins()[key], P = pinned ? L.filter(r => r.pub === pinned) : [];
  const first = (P.length ? P : L).sort((a, b) => a.ts - b.ts)[0];
  const r = L.filter(x => x.pub === first.pub).sort((a, b) => (b.up || 0) - (a.up || 0))[0];   // (that key's newest version: a new password)
  recCache.set(key, r); return r;
}
export async function lookup(name, { fresh = false } = {}) {
  const key = nameKey(name);
  if (!fresh && recCache.has(key)) return recCache.get(key);
  return withRelays((cs, got) => readRecord(key, cs, got));
}
const publishRecord = (cs, key, rec) => { for (const c of cs) c.publish(`${NS}/u/${key}`, JSON.stringify(rec), { retain: true }); };

// ---- this computer's session: who you're signed in as (your key stays here)
export function session() {
  try { const s = JSON.parse(localStorage.getItem(LOCAL) || 'null'); if (s && isBanned(s.name)) { signOut(); return null; } return s && typeof s.name === 'string' && s.pkcs8 && s.rec ? s : null; } catch (e) { return null; }
}
function saveSession(rec, pkcs8, b = {}) { try { localStorage.setItem(LOCAL, JSON.stringify({ name: rec.n, key: nameKey(rec.n), pub: rec.pub, pkcs8, rec, creator: nameKey(rec.n) === CREATOR.name, artist: !!b.artist, partner: !!b.partner })); } catch (e) {} }
export function signOut() { try { localStorage.removeItem(LOCAL); } catch (e) {} }

// a key file (the creator's): { mixverse: 'creator-key', pub, pkcs8 }
export async function readKeyFile(text) {
  let j = null; try { j = JSON.parse(text); } catch (e) {}
  if (!j || j.mixverse !== 'creator-key' || typeof j.pkcs8 !== 'string' || typeof j.pub !== 'string') throw new Error("THAT ISN'T A MIXVERSE KEY FILE");
  if (j.pub !== CREATOR.pub || !(await matches(j.pkcs8, j.pub))) throw new Error("THAT KEY ISN'T THE CREATOR'S");
  return { pub: j.pub, pkcs8: j.pkcs8 };
}

async function makeRecord(name, pair, password, code, email, ts = Date.now(), ac = '', pc = '') {
  const salt = b64(rnd(16)), key = await pbkdf(password, salt), rkey = await pbkdf(normCode(code), salt), raw = unb64(pair.pkcs8);
  const rec = { v: 1, n: name, pub: pair.pub, salt, it: IT, ek: await lock(key, raw), rk: await lock(rkey, raw), eh: email ? await mailHash(email) : '', ts, up: Date.now(), ac };
  if (pc) rec.pc = pc;
  rec.sig = await sign(pair.pkcs8, canon(rec));
  return rec;
}

// SIGN UP. creatorKey: the creator's key file, read with readKeyFile (only for her name). Resolves with the recovery code.
export async function signUp({ name, password, email = '', creatorKey = null, artistCode = '' }) {
  name = String(name || '').trim(); const key = nameKey(name);
  if (isBanned(name)) throw new Error('THAT NAME IS BANNED');
  const creator = key === CREATOR.name;
  // (artistCode: an artist's or a partner's code, either one)
  const bc = String(artistCode || '').trim() ? parseCode(artistCode) : null;
  if (String(artistCode || '').trim() && !(await validCode(bc))) throw new Error("THAT CODE ISN'T VALID");
  if (bc && bc.key !== key) throw new Error('THAT CODE IS FOR ANOTHER NAME');
  const err = creator ? '' : checkName(name, !!bc); if (err) throw new Error(err);
  if (String(password || '').length < 6) throw new Error('PASSWORD: 6 CHARACTERS OR MORE');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error("THAT EMAIL DOESN'T LOOK RIGHT");
  if (creator && !creatorKey) throw new Error('CREATOR KEY NEEDED');
  if (creator && (creatorKey.pub !== CREATOR.pub || !(await matches(creatorKey.pkcs8, creatorKey.pub)))) throw new Error("THAT KEY ISN'T THE CREATOR'S");
  const pair = creator ? creatorKey : await newPair();
  const code = recoveryCode();
  return withRelays(async (cs, got) => {
    const had = await readRecord(key, cs, got);
    if (had && had.pub !== pair.pub) throw new Error('USERNAME TAKEN');
    const rec = await makeRecord(name, pair, password, code, email, had?.ts || Date.now(),
      bc?.role === 'artist' ? fieldOf(bc) : (had?.ac || ''), bc?.role === 'partner' ? fieldOf(bc) : (had?.pc || ''));
    publishRecord(cs, key, rec);
    if (rec.eh) for (const c of cs) c.publish(`${NS}/mail/${rec.eh}`, JSON.stringify({ n: rec.n, ts: rec.ts }), { retain: true });
    // (the check again: someone else's record that came first means the name was theirs)
    await sleep(700); const now = await readRecord(key, cs, got, 1500);
    if (now && now.pub !== rec.pub) throw new Error('USERNAME TAKEN');
    saveSession(rec, pair.pkcs8, await badgesOf(rec)); pin(key, rec.pub); recCache.set(key, rec);
    return { name: rec.n, code };
  });
}
// SIGN IN with a name and password (on any computer)
export async function signIn({ name, password }) {
  if (isBanned(name)) throw new Error('THIS ACCOUNT IS BANNED');
  const key = nameKey(name);
  return withRelays(async (cs, got) => {
    const rec = await readRecord(key, cs, got);
    if (!rec) throw new Error('NO ACCOUNT WITH THAT NAME');
    const raw = await unlock(await pbkdf(password, rec.salt, rec.it), rec.ek);
    if (!raw) throw new Error('WRONG PASSWORD');
    const pkcs8 = b64(raw); if (!(await matches(pkcs8, rec.pub))) throw new Error('WRONG PASSWORD');
    saveSession(rec, pkcs8, await badgesOf(rec)); pin(key, rec.pub);
    return { name: rec.n };
  });
}
// FORGOT PASSWORD: the recovery code unlocks the key; a new password locks it again (the code keeps working)
export async function resetPassword({ name, code, password }) {
  const key = nameKey(name);
  if (String(password || '').length < 6) throw new Error('PASSWORD: 6 CHARACTERS OR MORE');
  return withRelays(async (cs, got) => {
    const rec = await readRecord(key, cs, got);
    if (!rec) throw new Error('NO ACCOUNT WITH THAT NAME');
    const raw = await unlock(await pbkdf(normCode(code), rec.salt, rec.it), rec.rk);
    if (!raw) throw new Error("THAT RECOVERY CODE DOESN'T MATCH");
    const pkcs8 = b64(raw), nrec = await makeRecord(rec.n, { pub: rec.pub, pkcs8 }, password, code, '', rec.ts);
    nrec.eh = rec.eh; nrec.ac = rec.ac || ''; if (rec.pc) nrec.pc = rec.pc; nrec.sig = await sign(pkcs8, canon(nrec));
    publishRecord(cs, key, nrec);
    saveSession(nrec, pkcs8, await badgesOf(nrec)); pin(key, nrec.pub); recCache.set(key, nrec);
    return { name: nrec.n };
  });
}
// FORGOT USERNAME: the name signed up with this backup email
export async function findName(email) {
  const h = await mailHash(email);
  return withRelays(async (cs, got) => {
    const topic = `${NS}/mail/${h}`; for (const c of cs) c.subscribe(topic);
    await sleep(1800);
    for (const s of got.get(topic) || []) { try { const j = JSON.parse(s); if (j && typeof j.n === 'string') { const r = await readRecord(nameKey(j.n), cs, got, 1200); if (r && r.eh === h) return r.n; } } catch (e) {} }
    throw new Error('NO ACCOUNT WITH THAT EMAIL');
  });
}
// put your record back on the relays if they've lost it (public relays forget): quietly, in the background
export async function refresh() {
  const s = session(); if (!s) return false;
  try {
    return await withRelays(async (cs, got) => {
      const r = await readRecord(s.key, cs, got, 1500);
      if (r && r.pub !== s.pub) return false;   // (someone else's record there: leave it, ours is still good here)
      if (s.creator) for (const rv of revokes()) for (const c of cs) c.publish(`${NS}/${ROLE[rv.r || 'artist']?.topic || 'rv'}/${rv.n}`, JSON.stringify({ n: rv.n, ts: rv.ts, sig: rv.sig }), { retain: true });
      if (r && (r.up || 0) > (s.rec.up || 0)) { saveSession(r, s.pkcs8, await badgesOf(r)); return true; }   // (a newer version from another computer: a new password)
      if (!r || r.sig !== s.rec.sig) publishRecord(cs, s.key, s.rec);
      saveSession(s.rec, s.pkcs8, await badgesOf(s.rec));   // (the badges as they stand: the creator may have taken it back)
      return true;
    }, { timeout: 5000 });
  } catch (e) { return false; }
}

// ---- in a world: a signed hello, and checking someone else's
const proofText = (room, peer, ts) => `mxv-hello|${room}|${peer}|${ts}`;
export async function proof(room, peer) {
  const s = session(); if (!s) return null;
  const ts = Date.now(); return { n: s.name, ts, sig: await sign(s.pkcs8, proofText(room, peer, ts)) };
}
// -> { name, creator, artist, partner } when the proof holds (the creator's against her built-in key; others against their record)
export async function check(p, room, peer) {
  if (!p || typeof p.n !== 'string' || typeof p.sig !== 'string' || !(Math.abs(Date.now() - p.ts) < 12 * 3600 * 1000)) return null;   // (bound to the room and the player's id in it; good for a long session)
  const key = nameKey(p.n), creator = key === CREATOR.name;
  let rec = null; if (!creator) { try { rec = await lookup(key); } catch (e) { rec = null; } }
  const pub = creator ? CREATOR.pub : (pins()[key] || rec?.pub);
  if (!pub || !(await verify(pub, proofText(room, peer, p.ts), p.sig))) return null;
  const b = !creator && !!rec && rec.pub === pub ? await badgesOf(rec) : {};
  return { name: p.n, creator, artist: !!b.artist, partner: !!b.partner };
}
export const isCreatorName = (n) => nameKey(n) === CREATOR.name;
export const isKeptName = (n) => RESERVED.has(nameKey(n));   // (an artist's name: it takes an artist code)

// ---- the creator's tools: a code for a name (artist or partner); taking a badge back (remembered here, so it goes
// back on the relays whenever she's online)
const revokes = () => { try { const a = JSON.parse(localStorage.getItem(REVOKES) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
export async function makeCode(name, role = 'artist') {
  const s = session(); if (!s?.creator) throw new Error('ONLY THE CREATOR CAN DO THAT');
  if (!ROLE[role]) throw new Error('NO SUCH BADGE');
  const key = nameKey(name), err = checkName(key, true); if (err) throw new Error(err);
  const ts = Date.now();
  return `${ROLE[role].tag}:${key}:${ts.toString(36)}:${await sign(s.pkcs8, codeText(role, key, ts))}`;
}
export const makeArtistCode = (name) => makeCode(name, 'artist');
export const makePartnerCode = (name) => makeCode(name, 'partner');
export async function takeBack(name, role = 'artist') {
  const s = session(); if (!s?.creator) throw new Error('ONLY THE CREATOR CAN DO THAT');
  if (!ROLE[role]) throw new Error('NO SUCH BADGE');
  const key = nameKey(name), err = checkName(key, true); if (err) throw new Error(err);
  const ts = Date.now(), rv = { n: key, ts, sig: await sign(s.pkcs8, revokeText(role, key, ts)) };
  try { localStorage.setItem(REVOKES, JSON.stringify(revokes().filter(x => !(x.n === key && (x.r || 'artist') === role)).concat([{ ...rv, r: role }]))); } catch (e) {}
  await withRelays(async (cs) => { for (const c of cs) c.publish(`${NS}/${ROLE[role].topic}/${key}`, JSON.stringify(rv), { retain: true }); await sleep(500); });
  rvCache.set(key, { ...(rvCache.get(key) || {}), [role]: rv });
  return key;
}
export const takeBackArtist = (name) => takeBack(name, 'artist');
export const takeBackPartner = (name) => takeBack(name, 'partner');
// a code (artist or partner) for the account you're signed in with (that badge from now on)
export async function addCode(code) {
  const s = session(); if (!s) throw new Error('SIGN IN FIRST');
  const c = parseCode(code);
  if (!(await validCode(c))) throw new Error("THAT CODE ISN'T VALID");
  if (c.key !== s.key) throw new Error('THAT CODE IS FOR ANOTHER NAME');
  return withRelays(async (cs, got) => {
    const r = await readRecord(s.key, cs, got);
    const base = r && r.pub === s.pub && (r.up || 0) >= (s.rec.up || 0) ? r : s.rec;
    const nrec = { ...base, [ROLE[c.role].field]: fieldOf(c), up: Date.now() }; delete nrec.sig;
    nrec.sig = await sign(s.pkcs8, canon(nrec));
    publishRecord(cs, s.key, nrec); recCache.set(s.key, nrec);
    const b = await badgesOf(nrec);
    saveSession(nrec, s.pkcs8, b);
    if (!b[c.role]) throw new Error('THAT CODE WAS TAKEN BACK. ASK FOR A NEW ONE');
    return { name: nrec.n, role: c.role };
  });
}
export const addArtistCode = addCode;
