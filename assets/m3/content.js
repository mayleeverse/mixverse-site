// The website's words, and how a section's blocks are laid out onto a board's face (a canvas), page by page: blocks
// flow down the board and start a new page when they don't fit, so the same content fits a wide board and a tall one.
// Buttons in a page come back as rectangles; the site turns them into 3D keys on the board.
export const imgEvents = new EventTarget();
const IMG = new Map();
function img(src) { if (!IMG.has(src)) { const i = new Image(); i.onload = () => imgEvents.dispatchEvent(new Event('load')); i.src = src; IMG.set(src, i); } return IMG.get(src); }

const INK = '#3a1450', PINK = '#ff4fa0';
export const SECTIONS = [
  { id: 'music', en: 'MUSIC', jp: 'ミュージック', title: 'HIT THE BEAT!', color: '#ff4fa0', icon: 'music', blocks: [
    { t: 'p', s: 'Syaski dances to the song while the notes fly in. Hit each one as it lands, **right on the beat**.' },
    { t: 'keys' },
    { t: 'p', s: 'A and S are your left hand, L and ; your right. SPACE is the heart: hit it when the two halves meet over her head. Hold the key for long notes.' },
    { t: 'row', items: [
      { t: 'box', c: '#d9f1ff', items: [{ t: 'tag', s: 'DIFFICULTY', c: '#33b6ff' }, { t: 'chips', items: ['EASY', 'NORMAL', 'HARD', 'EXPERT'] }, { t: 'small', s: 'AUTO plays Expert by itself so you can watch.' }] },
      { t: 'box', c: '#ece0ff', items: [{ t: 'tag', s: 'JUDGE', c: '#a46bff' }, { t: 'judge' }, { t: 'small', s: 'PERFECTs fill FEVER. Too many misses and the screen cracks.' }] }] },
    { t: 'break' },
    { t: 'album', cover: 'assets/cover_syaski.webp', kicker: 'SYASKI · ALBUM · VOL.3', title: 'I WISH YOU WELL', note: 'Hit a song to hear it. 9 more arrive in later builds.', btns: [
      { label: 'BAKA!! 2.0', act: 'prev:assets/prev_t01.mp3' }, { label: 'HYPNOTIZED', act: 'prev:assets/prev_t02.mp3', c: '#33b6ff' }, { label: '待ってください', act: 'prev:assets/prev_t03.mp3', c: '#ffc21f', dark: 1 },
      { label: 'F*CK IT', act: 'prev:assets/prev_t04.mp3', c: '#a46bff' }, { label: 'ZOMBIES', act: 'prev:assets/prev_t05.mp3', c: '#2fd29a' }] },
    { t: 'break' },
    { t: 'h', s: 'Every song is a music video', c: PINK },
    { t: 'p', s: 'Each of Syaski\'s songs plays out as its own music video behind the notes: AMV cuts and flying lyrics in BAKA!! 2.0, pop-up windows piling over a spiral in HYPNOTIZED, sticker cut-ins in 待ってください, the motorway at full speed in F*CK IT and a breakdance battle in ZOMBIES.' },
    { t: 'break' },
    { t: 'album', dark: 1, cover: 'assets/cover_alki.webp', kicker: 'ALKI · SINGLE · 138 BPM', title: 'FLY AWAY', note: 'Pick Alki and the notes ride down a graveyard road. Every hit is a shot from her pistol; close in, a HEADSHOT drops a zombie on the spot. Fill RAGE and every zombie drops.', btns: [{ label: 'HEAR FLY AWAY', act: 'prev:assets/prev_a01.mp3', c: '#e3173b' }] },
  ] },
  { id: 'chars', en: 'CHARACTERS', jp: 'キャラクター', title: 'CHARACTERS', color: '#33b6ff', icon: 'chars', board: [[2.8, 2.5], [2.6, 3.0]] },
  { id: 'world', en: 'WORLD', jp: 'ワールド', title: 'HANG OUT IN WORLD', color: '#2fd29a', icon: 'world', blocks: [
    { t: 'p', s: 'Between songs, walk round a 3D town with your friends. **Host your own world or join theirs**, talk, dance together, play mini games for coins, and drive.' },
    { t: 'feats', items: [['HOST OR JOIN', 'Open your own world, or pick a friend\'s from the JOIN list.'], ['CHAT', 'Type to everyone, see who joins. M opens the map.'], ['9 EMOTES', 'Wave, dance, blow a kiss: keys 1 to 9.'],
      ['BUILD MODE', 'The host builds, from Blank Canvas up.'], ['VOICE CHAT', 'V turns your mic on; mouths move as you talk.'], ['COINS + MINI GAMES', 'Sweet Catch, Cake Stack, Star Dash, the claw machine, fishing, potions.']] },
    { t: 'break' },
    { t: 'h', s: 'Your car', c: '#33b6ff' },
    { t: 'row', items: [{ t: 'img', src: 'assets/shot_garage.webp', ar: 16 / 9 }, { t: 'img', src: 'assets/shot_garage2.webp', ar: 16 / 9 }] },
    { t: 'p', s: 'Press F by your car to open the garage: body kits, paint in gloss, matte, pearl or chrome, wheels, vinyls, underglow and tuning.' },
    { t: 'cars', items: [['Lovebite', 'Syaski\'s', 'A light widebody coupe with a rotary engine that loves to slide.'], ['Nocturne', 'Alki\'s', 'A black V8 muscle car with fang lights.'], ['Pip', '1,500 coins', 'A small, happy city car.'], ['Towne', '4,000 coins', 'A comfy saloon.'], ['Pip R', '9,000 coins', 'The Pip with a race kit.'], ['Halo', '60,000 coins', 'The fastest car at the dealership.']] },
    { t: 'break' },
    { t: 'h', s: 'Level up', c: '#a46bff' },
    { t: 'p', s: 'Every song earns EXP. Levels unlock outfits, note skins and titles for your player card. Three daily challenges, the same for everyone on the same day, plus achievements for the big moments.' },
    { t: 'p', s: 'Sign up with a username that\'s yours alone and you get a check by your name in WORLD.' },
    { t: 'btns', items: [{ label: 'SIGN IN', act: 'link:verify.html', c: '#ffc21f', dark: 1 }] },
  ] },
  { id: 'trailer', en: 'TRAILER', jp: 'トレーラー', title: 'TRAILER', color: '#a46bff', icon: 'star', blocks: [
    { t: 'video', src: 'assets/trailer.mp4', srcV: 'assets/trailer_v.mp4', poster: 'assets/trailer_poster.jpg', posterV: 'assets/trailer_poster_v.jpg' },
    { t: 'btns', items: [{ label: 'PLAY WITH SOUND', act: 'video', c: '#a46bff' }] },
    { t: 'small', s: 'The pre-alpha trailer: 36 seconds of in-game footage from an earlier build.' },
  ] },
  { id: 'download', en: 'DOWNLOAD', jp: 'ダウンロード', title: 'DOWNLOAD FOR PC', color: '#ffc21f', ink: 'dark', icon: 'heart', blocks: [
    { t: 'chips', items: ['PRE-ALPHA', 'WINDOWS 10 & 11', '64-BIT', '.ZIP · ABOUT 720 MB'] },
    { t: 'btns', items: [{ label: 'COMING SOON', act: 'soon', c: '#c8b7d6' }, { label: 'SIGN IN', act: 'link:verify.html', c: '#33b6ff' }] },
    { t: 'p', s: 'MiXVERSE runs on your PC; it isn\'t playable in a web browser. The first build is an early one: songs, characters and screens will keep changing.' },
    { t: 'warn', s: 'PHOTOSENSITIVITY WARNING. MiXVERSE has flashing lights and fast-changing colours.' },
    { t: 'break' },
    { t: 'row', items: [
      { t: 'box', c: '#fff3f9', items: [{ t: 'tag', s: 'INSTALL', c: PINK }, { t: 'list', items: ['Download the .zip.', 'Right-click it, Extract All.', 'Open the folder, double-click MiXVERSE.exe.', 'If Windows protects your PC: More info, then Run anyway.'] }] },
      { t: 'box', c: '#d9f1ff', items: [{ t: 'tag', s: 'YOU NEED', c: '#33b6ff' }, { t: 'rows', items: [['System', 'Windows 10 or 11, 64-bit'], ['Controls', 'A keyboard'], ['Sound', 'Headphones play it best'], ['Online', 'Only for WORLD and accounts']] }] }] },
    { t: 'break' },
    { t: 'h', s: 'Join the Discord', c: '#a46bff' },
    { t: 'p', s: 'Sign in with your MiXVERSE account to see the MiXVERSE Discord server.' },
    { t: 'btns', items: [{ label: 'SIGN IN', act: 'link:verify.html', c: '#a46bff' }] },
    { t: 'small', s: 'MiXVERSE is made by mayleeverse. © 2026 mayleeverse.' },
  ] },
];

// the cast (the CHARACTERS board shows one at a time)
export const CHARS = {
  syaski: { name: 'SYASKI', world: 'PINK WORLD', wc: '#ff4fa0', tag: 'Just a girl in a pink world', quote: '“More Kawaii, More Happy”', chips: ['KAWAII', 'HYPERPOP', 'DIGICORE'],
    rows: [['Height', '152 cm'], ['Likes', 'Pink, games, music, sweets'], ['Voice', 'A little shy, but always with you']], plays: ['ALBUM', 'I WISH YOU WELL'] },
  alki: { name: 'ALKI', world: 'TRAP METAL', wc: '#e3173b', tag: 'Trap metal menace with shark teeth', quote: '“Pick her if you dare.”', chips: ['TRAP METAL', 'EVIL', 'BADASS'],
    rows: [['Family', 'Syaski\'s big sister, and her rival'], ['Style', 'Gothic dress, reaper cloak, fur jacket, skeleton tee']], plays: ['SINGLE', 'FLY AWAY: HIGHWAY MODE'] },
  r1nner: { name: 'R1NNER', world: 'HEAVY METAL', wc: '#ff6a1a', tag: 'Loud, fast and completely unhinged', quote: '“Pick him and turn it up.”', chips: ['HEAVY METAL', 'LOUD', 'UNHINGED'],
    rows: [['Style', 'Leather, chains and camo']], plays: ['SONGS', 'COMING IN A LATER BUILD'] },
  neezoo: { name: 'NEEZOO', world: 'MUSIC FRIEND', wc: '#ff8cc6', tag: 'Syaski\'s music friend', quote: '', chips: ['NEW', 'FRIENDS WITH SYASKI'],
    rows: [], plays: ['', 'NEW TO THE CAST'] },
  carson: { name: 'CARSON', world: 'WILD WEST', wc: '#ffb000', tag: 'The fastest hat-tip in the west', quote: '“Howdy, partner.”', chips: ['COWBOY', 'WILD WEST', 'WORLD'],
    rows: [['Plays', 'WORLD (no songs yet)']], plays: ['WORLD', 'WALK, DRIVE AND HANG OUT'] },
};
const ORDER = ['syaski', 'alki', 'r1nner', 'neezoo', 'carson'];
function charBlocks(id) {
  const C = CHARS[id], i = ORDER.indexOf(id);
  return [
    { t: 'tag', s: C.world, c: C.wc },
    { t: 'p', s: '**' + C.tag + '**' },
    ...(C.rows.length ? [{ t: 'rows', items: C.rows }] : []),
    ...(C.quote ? [{ t: 'quote', s: C.quote, c: C.wc }] : []),
    { t: 'chips', items: C.chips },
    { t: 'small', s: (C.plays[0] ? C.plays[0] + ': ' : '') + C.plays[1] },
    { t: 'btns', items: [{ label: 'PREV', act: 'char:' + ORDER[(i + 4) % 5], c: '#ffffff', dark: 1 }, { label: 'NEXT', act: 'char:' + ORDER[(i + 1) % 5], c: C.wc }] },
  ];
}

// ---------------------------------------------------------------- layout
const F = { body: '"Nunito", "MV JP", sans-serif', ui: '"Lilita One", "MV JP", sans-serif', big: '"Titan One", "MV JP", sans-serif' };
function rich(x, s, X, Y, maxW, size, lh, color, draw) {
  // words with **bold** runs (pink), wrapped to maxW; returns the height used
  const parts = []; s.split('**').forEach((seg, k) => seg.split(/(\s+)/).forEach(w => w && parts.push([w, k % 2 === 1])));
  let x0 = 0, y = 0; x.textBaseline = 'alphabetic';
  for (const [w, b] of parts) { x.font = `${b ? 900 : 800} ${size}px ${F.body}`; const ww = x.measureText(w).width;
    if (/^\s+$/.test(w)) { if (x0 > 0) x0 += ww; continue; }
    if (x0 + ww > maxW && x0 > 0) { x0 = 0; y += size * lh; }
    if (draw) { x.fillStyle = b ? '#d92a7c' : color; x.fillText(w, X + x0, Y + y + size * 0.95); } x0 += ww; }
  return y + size * lh;
}
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function pill(x, X, Y, s, size, bg, fg = '#fff') { x.font = `${size}px ${F.ui}`; const w = x.measureText(s).width + size * 0.9, h = size * 1.4;
  rr(x, X - 4, Y - 4, w + 8, h + 8, h / 2 + 4); x.fillStyle = INK; x.fill(); rr(x, X, Y, w, h, h / 2); x.fillStyle = bg; x.fill(); x.fillStyle = fg; x.textBaseline = 'middle'; x.fillText(s, X + size * 0.45, Y + h / 2 + 1); return [w + 8, h + 8]; }

// one block: measure (and draw when draw is true) at X,Y in width W; returns its height; buttons pushed into out
function block(x, b, X, Y, W, f, draw, out) {
  const gap = f * 0.5;
  switch (b.t) {
    case 'p': return rich(x, b.s, X, Y, W, f, 1.38, INK, draw) + gap * 0.4;
    case 'small': return rich(x, b.s, X, Y, W, f * 0.78, 1.35, '#6b4a86', draw) + gap * 0.3;
    case 'h': if (draw) { x.font = `${f * 1.35}px ${F.big}`; x.fillStyle = b.c || INK; x.textBaseline = 'alphabetic'; x.fillText(b.s, X, Y + f * 1.3); } return f * 1.75;
    case 'quote': if (draw) { x.font = `${f * 1.05}px ${F.big}`; x.fillStyle = b.c; x.textBaseline = 'alphabetic'; x.fillText(b.s, X, Y + f); } return f * 1.5;
    case 'tag': { if (draw) pill(x, X + 4, Y + 4, b.s, f * 0.78, b.c || '#ff4fa0'); return f * 0.78 * 1.4 + 8 + gap; }
    case 'chips': { let cx = 0, cy = 0; const s = f * 0.66, h = s * 1.4 + 12; x.font = `${s}px ${F.ui}`;
      const bgs = ['#ffe0ef', '#d9f1ff', '#fff1c2', '#ece0ff', '#d6f7ea'];
      b.items.forEach((it, i) => { const w = x.measureText(it).width + s * 0.9 + 8; if (cx + w > W && cx > 0) { cx = 0; cy += h + 8; } if (draw) pill(x, X + cx + 4, Y + cy + 4, it, s, bgs[i % 5], INK); cx += w + 10; });
      return cy + h + gap; }
    case 'judge': { const cols = ['#ffc21f', '#ff4fa0', '#33b6ff', '#a46bff', '#9a8aa8'], ws = ['PERFECT!!', 'GREAT!', 'GOOD', 'BAD', 'MISS']; let cx = 0, cy = 0; const s = f * 0.95; x.font = `${s}px ${F.big}`;
      ws.forEach((w, i) => { const ww = x.measureText(w).width + 16; if (cx + ww > W && cx > 0) { cx = 0; cy += s * 1.3; } if (draw) { x.lineJoin = 'round'; x.lineWidth = s * 0.22; x.strokeStyle = INK; x.textBaseline = 'alphabetic'; x.strokeText(w, X + cx, Y + cy + s); x.fillStyle = cols[i]; x.fillText(w, X + cx, Y + cy + s); } cx += ww; });
      return cy + s * 1.45; }
    case 'keys': { const k = ['A', 'S', 'L', ';', 'SPACE'], s = Math.min(f * 1.7, W / 9.5); let cx = 0;
      if (draw) k.forEach((c, i) => { const w = i === 4 ? s * 2.9 : s; rr(x, X + cx, Y + 8, w, s, s * 0.2); x.fillStyle = INK; x.fill(); rr(x, X + cx, Y, w, s, s * 0.2); x.fillStyle = i === 4 ? '#ffd0e7' : '#fff'; x.fill(); x.lineWidth = 6; x.strokeStyle = INK; x.stroke();
        x.font = `${s * (i === 4 ? 0.42 : 0.5)}px ${F.ui}`; x.fillStyle = INK; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(c, X + cx + w / 2, Y + s / 2 + 2); x.textAlign = 'left'; cx += w + s * 0.25; });
      return s + 8 + gap; }
    case 'img': { const h = Math.min(W / b.ar, b.maxH || 1e9), w = h * b.ar; if (draw) { const im = img(b.src); rr(x, X + 10, Y + 12, w, h, 26); x.fillStyle = INK; x.fill(); x.save(); rr(x, X, Y, w, h, 26); x.clip(); x.fillStyle = '#e9dcef'; x.fill(); if (im.complete && im.naturalWidth) x.drawImage(im, X, Y, w, h); x.restore(); rr(x, X, Y, w, h, 26); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); }
      return h + 12 + gap; }
    case 'row': { const n = b.items.length, wide = W > 1500 || b.force, cw = wide ? (W - gap * 2 * (n - 1)) / n : W; let y = 0, mh = 0;
      b.items.forEach((it, i) => { const h = block(x, it, wide ? X + i * (cw + gap * 2) : X, Y + (wide ? 0 : y), cw, f, draw, out); if (wide) mh = Math.max(mh, h); else y += h; });
      return wide ? mh : y; }
    case 'box': { const pad = f * 0.6; let h = pad; for (const it of b.items) h += block(x, it, 0, 0, W - pad * 2, f * 0.9, false, []); h += pad * 0.5;
      if (draw) { rr(x, X + 10, Y + 12, W - 10, h, 30); x.fillStyle = INK; x.fill(); rr(x, X, Y, W - 10, h, 30); x.fillStyle = b.c || '#fff'; x.fill(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke();
        let y = Y + pad; for (const it of b.items) y += block(x, it, X + pad, y, W - pad * 2 - 10, f * 0.9, true, out); }
      return h + 12 + gap; }
    case 'feats': { const wide = W > 1250, cols = wide ? 2 : 1, cw = (W - gap * 2 * (cols - 1)) / cols; let y = 0, rowH = 0;
      b.items.forEach(([h, p], i) => { const c = i % cols; if (c === 0 && i) { y += rowH; rowH = 0; } const X0 = X + c * (cw + gap * 2);
        if (draw) { x.fillStyle = ['#ff4fa0', '#33b6ff', '#ffc21f', '#a46bff', '#2fd29a', '#ff8a3d'][i % 6]; rr(x, X0, Y + y + 4, f * 0.5, f * 0.5, 8); x.fill(); x.font = `${f * 0.9}px ${F.ui}`; x.fillStyle = INK; x.textBaseline = 'alphabetic'; x.fillText(h, X0 + f * 0.75, Y + y + f * 0.72); }
        const ph = rich(x, p, X0 + f * 0.75, Y + y + f * 1.0, cw - f * 0.75, f * 0.8, 1.3, '#5b3a78', draw); rowH = Math.max(rowH, f * 1.0 + ph + gap * 0.6); });
      return y + rowH + gap * 0.3; }
    case 'cars': { let y = 0; b.items.forEach(([n, who, d]) => { if (draw) { x.font = `${f * 0.85}px ${F.ui}`; x.fillStyle = INK; x.textBaseline = 'alphabetic'; x.fillText(n, X, Y + y + f * 0.85); x.fillStyle = '#d92a7c'; x.fillText(who, X + f * 3.6, Y + y + f * 0.85); }
      y += Math.max(f * 1.15, rich(x, d, X + f * 7.2, Y + y + f * 0.05, W - f * 7.2, f * 0.72, 1.25, '#5b3a78', draw)); }); return y + gap; }
    case 'rows': { let y = 0; b.items.forEach(([k, v]) => { if (draw) { x.font = `${f * 0.82}px ${F.ui}`; x.fillStyle = '#6b4a86'; x.textBaseline = 'alphabetic'; x.fillText(k, X, Y + y + f * 0.85); }
      y += Math.max(f * 1.1, rich(x, v, X + f * 3.6, Y + y, W - f * 3.6, f * 0.82, 1.3, INK, draw)); }); return y + gap * 0.5; }
    case 'list': { let y = 0; b.items.forEach((it, i) => { if (draw) { x.font = `${f * 0.8}px ${F.ui}`; x.fillStyle = '#d92a7c'; x.textBaseline = 'alphabetic'; x.fillText(i + 1 + '.', X, Y + y + f * 0.8); } y += rich(x, it, X + f * 0.9, Y + y, W - f * 0.9, f * 0.8, 1.3, INK, draw); }); return y + gap * 0.4; }
    case 'warn': { const pad = f * 0.45, th = rich(x, b.s, 0, 0, W - pad * 2 - 20, f * 0.75, 1.3, INK, false), h = th + pad * 2;
      if (draw) { rr(x, X, Y, W - 10, h, 24); x.fillStyle = '#fff1c2'; x.fill(); x.setLineDash([20, 14]); x.lineWidth = 6; x.strokeStyle = INK; x.stroke(); x.setLineDash([]); rich(x, b.s, X + pad, Y + pad, W - pad * 2 - 20, f * 0.75, 1.3, INK, true); }
      return h + gap; }
    case 'btns': { const h = f * 1.7, s = f * 0.72; let cx = 0, cy = 0; x.font = `${s}px ${F.big}`;
      b.items.forEach((it) => { const w = Math.max(f * 5.2, x.measureText(it.label).width * 1.35 + f * 1.6); if (cx + w > W && cx > 0) { cx = 0; cy += h + 22; } if (draw) out.push({ x: X + cx, y: Y + cy, w, h, label: it.label, act: it.act, c: it.c, dark: it.dark }); cx += w + 26; });
      return cy + h + gap + 10; }
    case 'album': { const wide = W > 1250, cs = wide ? Math.min(W * 0.27, 520) : Math.min(W * 0.42, 420); let hh = 0;
      if (draw) { const im = img(b.cover); rr(x, X + 10, Y + 12, cs, cs, 26); x.fillStyle = INK; x.fill(); x.save(); rr(x, X, Y, cs, cs, 26); x.clip(); if (im.complete && im.naturalWidth) x.drawImage(im, X, Y, cs, cs); x.restore(); rr(x, X, Y, cs, cs, 26); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); }
      const tx = wide ? X + cs + f : X, tw = wide ? W - cs - f : W; let y = wide ? 0 : cs + gap * 2;
      if (draw) { x.font = `${f * 0.7}px ${F.ui}`; x.fillStyle = '#6b4a86'; x.textBaseline = 'alphabetic'; x.fillText(b.kicker, tx, Y + y + f * 0.7); x.font = `${f * 1.35}px ${F.big}`; x.fillStyle = b.dark ? '#e3173b' : PINK; x.fillText(b.title, tx, Y + y + f * 2.1); }
      y += f * 2.5; y += block(x, { t: 'btns', items: b.btns }, tx, Y + y, tw, f * 0.85, draw, out); y += rich(x, b.note, tx, Y + y, tw, f * 0.75, 1.3, '#5b3a78', draw);
      hh = wide ? Math.max(cs + 12, y) : y; return hh + gap; }
    case 'video': { const ar = b.portrait ? 9 / 16 : 16 / 9, h = Math.min(W / ar, b.maxH || 1e9), w = h * ar, vx = X + (W - w) / 2;
      if (draw) { rr(x, vx + 10, Y + 12, w, h, 26); x.fillStyle = INK; x.fill(); rr(x, vx, Y, w, h, 26); x.fillStyle = '#1a0e22'; x.fill(); { const im = img(b.portrait ? b.posterV : b.poster); if (im.complete && im.naturalWidth) { x.save(); rr(x, vx + 6, Y + 6, w - 12, h - 12, 20); x.clip(); x.drawImage(im, vx + 6, Y + 6, w - 12, h - 12); x.restore(); } } out.video = { x: vx + 6, y: Y + 6, w: w - 12, h: h - 12 }; }
      return h + 12 + gap; }
    default: return 0;
  }
}

let VID = null;
export function layout(sec, W, H, who) {
  const f = W > 1500 ? 58 : 58, pad = Math.round(f * 1.1);
  let blocks = sec.id === 'chars' ? charBlocks(who) : sec.blocks;
  const portrait = H > W;
  if (sec.id === 'trailer') blocks = blocks.map(b => b.t === 'video' ? { ...b, portrait, maxH: H - pad * 2 - f * 4.5 } : b);
  const m = document.createElement('canvas').getContext('2d'), pages = []; let cur = [], y = pad;
  for (let bi = 0; bi < blocks.length; bi++) { const b = blocks[bi];
    if (b.t === 'break') { if (!portrait || cur.length > 3) { if (cur.length) { pages.push(cur); cur = []; y = pad; } } continue; }
    let h = block(m, b, pad, y, W - pad * 2, f, false, []);
    if (b.t === 'h' && blocks[bi + 1] && blocks[bi + 1].t !== 'break') h += block(m, blocks[bi + 1], pad, y + h, W - pad * 2, f, false, []);   // (a heading never ends a page)
    if (y + h > H - pad * 0.6 && cur.length) { pages.push(cur); cur = []; y = pad; }
    cur.push(b); y += block(m, b, pad, y, W - pad * 2, f, false, []);
  }
  if (cur.length) pages.push(cur);
  return pages.map((bs) => {
    const P = { buttons: [] }; const out = P.buttons; let yy = pad;
    // (a dry run places the buttons and the video, so the site can build them before the page is painted)
    const m2 = document.createElement('canvas').getContext('2d'); for (const b of bs) yy += block(m2, b, pad, yy, W - pad * 2, f, true, out);
    if (out.video) { const vb = bs.find(b => b.t === 'video'); if (!VID) { VID = document.createElement('video'); VID.playsInline = true; VID.preload = 'metadata'; VID.crossOrigin = 'anonymous'; }
      const src = portrait ? vb.srcV : vb.src; if (!VID.src.endsWith(src)) { VID.src = src; VID.poster = portrait ? vb.posterV : vb.poster; } P.video = { el: VID, rect: out.video }; }
    P.draw = (x) => { x.clearRect(0, 0, W, H); let y = pad; const sink = []; for (const b of bs) y += block(x, b, pad, y, W - pad * 2, f, true, sink); };
    return P;
  });
}
