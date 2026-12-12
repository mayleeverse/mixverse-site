// The website's sections as pages of the game's own UI pieces (assets/m3/ui.js): titles in the glossy 3D letters, short
// lines on pill plates, keycaps, difficulty cards, framed covers and shots, badges, chips and buttons. Each page is a
// list of items; the site flows them into rows (wider rows on wide screens) and pops them up out of the record.
// Acts: 'prev:<mp3>' plays a preview, 'link:<url>', 'char:<id>', 'video', 'soon'.
export const SECTIONS = [
  { id: 'music', en: 'MUSIC', jp: 'ミュージック', color: '#ff4fa0', icon: 'music', pages: [
    [{ k: 'title', s: 'HIT THE BEAT!', mascot: 'NOTE2' }, { k: 'brk' },
      { k: 'line', s: 'Syaski dances while the notes fly in' }, { k: 'brk' }, { k: 'line', s: 'Hit every note right on the beat!', c: '#ff4fa0' }, { k: 'brk' },
      { k: 'key', s: 'A' }, { k: 'key', s: 'S' }, { k: 'key', s: 'L' }, { k: 'key', s: ';' }, { k: 'space' }, { k: 'brk' },
      { k: 'chip', s: 'LEFT HAND  A S', c: '#33b6ff', icon: 'STAR_S' }, { k: 'chip', s: 'RIGHT HAND  L', c: '#b46ef0', icon: 'STAR_S' }, { k: 'brk' },
      { k: 'line', s: 'SPACE is the heart: hit it when the halves meet' }],
    [{ k: 'title', s: 'PICK YOUR LEVEL', mascot: 'METRONOME' }, { k: 'brk' },
      { k: 'diff', s: 'EASY', n: 4, c: '#2fd29a' }, { k: 'diff', s: 'NORMAL', n: 7, c: '#33b6ff' }, { k: 'diff', s: 'HARD', n: 10, c: '#ffb12b' }, { k: 'diff', s: 'EXPERT', n: 13, c: '#ff4fa0' }, { k: 'brk' },
      { k: 'judge', s: 'PERFECT!!', c: '#ffc83a' }, { k: 'judge', s: 'GREAT!', c: '#ff4fa0' }, { k: 'judge', s: 'GOOD', c: '#33b6ff' }, { k: 'judge', s: 'BAD', c: '#b46ef0' }, { k: 'judge', s: 'MISS', c: '#9a8aa8' }, { k: 'brk' },
      { k: 'line', s: 'PERFECTs fill FEVER TIME' }, { k: 'chip', s: 'AUTO PLAYS EXPERT', c: '#b46ef0', icon: 'PLAY_TRI' }, { k: 'brk' }, { k: 'line', s: 'Too many misses and the screen cracks!', c: '#ff4fa0' }],
    [{ k: 'cover', src: 'assets/cover_syaski.webp', c: '#ff4fa0' }, { k: 'col', items: [
        { k: 'kicker', s: 'SYASKI  ALBUM  VOL.3' }, { k: 'title', s: 'I WISH YOU WELL', small: 1 },
        { k: 'row', items: [{ k: 'btn', s: 'BAKA!! 2.0', act: 'prev:assets/prev_t01.mp3', c: '#ff4fa0', icon: 'PLAY_TRI' }, { k: 'btn', s: 'HYPNOTIZED', act: 'prev:assets/prev_t02.mp3', c: '#33b6ff', icon: 'PLAY_TRI' }] },
        { k: 'row', items: [{ k: 'btn', s: '待ってください', act: 'prev:assets/prev_t03.mp3', c: '#ffb12b', icon: 'PLAY_TRI' }, { k: 'btn', s: 'F*CK IT', act: 'prev:assets/prev_t04.mp3', c: '#b46ef0', icon: 'PLAY_TRI' }] },
        { k: 'row', items: [{ k: 'btn', s: 'ZOMBIES', act: 'prev:assets/prev_t05.mp3', c: '#2fd29a', icon: 'PLAY_TRI' }] }] }, { k: 'brk' },
      { k: 'line', s: 'Every song is its own music video. 9 more coming!' }],
    [{ k: 'cover', src: 'assets/cover_alki.webp', c: '#d1102e' }, { k: 'col', items: [
        { k: 'kicker', s: 'ALKI  SINGLE  138 BPM' }, { k: 'title', s: 'FLY AWAY', small: 1, cols: ['#d1102e', '#ffffff'] },
        { k: 'btn', s: 'HEAR FLY AWAY', act: 'prev:assets/prev_a01.mp3', c: '#d1102e', icon: 'PLAY_TRI' },
        { k: 'chip', s: 'HIGHWAY MODE', c: '#3d3550', icon: 'MARK_BOLT' }] }, { k: 'brk' },
      { k: 'line', s: 'The notes ride down a graveyard road' }, { k: 'brk' }, { k: 'line', s: 'Every hit is a shot from her pistol' }, { k: 'brk' },
      { k: 'chip', s: 'HEADSHOT', c: '#d1102e', icon: 'MARK_X' }, { k: 'chip', s: 'RAGE MODE', c: '#3d3550', icon: 'MARK_BOLT' }]],
  },
  { id: 'chars', en: 'CHARACTERS', jp: 'キャラクター', color: '#33b6ff', icon: 'chars' },
  { id: 'world', en: 'WORLD', jp: 'ワールド', color: '#2fd29a', icon: 'world', pages: [
    [{ k: 'title', s: 'HANG OUT IN WORLD', mascot: 'CLOUD' }, { k: 'brk' },
      { k: 'line', s: 'Walk round a 3D town with your friends' }, { k: 'brk' },
      { k: 'feat', icon: 'CROWN', s: 'HOST OR JOIN' }, { k: 'feat', icon: 'BUBBLE', s: 'CHAT' }, { k: 'feat', icon: 'HEART', s: '9 EMOTES' },
      { k: 'feat', icon: 'PLUSBTN', s: 'BUILD MODE' }, { k: 'feat', icon: 'NOTE', s: 'VOICE CHAT' }, { k: 'feat', icon: 'COIN', s: 'MINI GAMES' }],
    [{ k: 'title', s: 'YOUR CAR', mascot: 'STAR' }, { k: 'brk' },
      { k: 'shot', src: 'assets/shot_garage.webp', c: '#33b6ff' }, { k: 'shot', src: 'assets/shot_garage2.webp', c: '#ff4fa0' }, { k: 'brk' },
      { k: 'line', s: 'Press F by your car to open the garage' }, { k: 'brk' },
      { k: 'chip', s: 'BODY KITS', c: '#ff4fa0' }, { k: 'chip', s: 'PAINT', c: '#33b6ff' }, { k: 'chip', s: 'WHEELS', c: '#ffb12b' }, { k: 'chip', s: 'VINYLS', c: '#b46ef0' }, { k: 'chip', s: 'UNDERGLOW', c: '#2fd29a' }, { k: 'chip', s: 'TUNING', c: '#3d3550' }],
    [{ k: 'title', s: 'THE DEALERSHIP', mascot: 'COIN', small: 1 }, { k: 'brk' },
      { k: 'car', s: 'Lovebite', who: "SYASKI'S", c: '#ff4fa0' }, { k: 'car', s: 'Nocturne', who: "ALKI'S", c: '#3d3550' }, { k: 'brk' },
      { k: 'car', s: 'Pip', who: '1,500', coin: 1, c: '#2fd29a' }, { k: 'car', s: 'Towne', who: '4,000', coin: 1, c: '#33b6ff' }, { k: 'brk' },
      { k: 'car', s: 'Pip R', who: '9,000', coin: 1, c: '#ffb12b' }, { k: 'car', s: 'Halo', who: '60,000', coin: 1, c: '#b46ef0' }],
    [{ k: 'title', s: 'LEVEL UP!', mascot: 'BADGE' }, { k: 'brk' },
      { k: 'line', s: 'Every song you play earns EXP' }, { k: 'brk' },
      { k: 'chip', s: 'OUTFITS', c: '#ff4fa0', icon: 'BOW' }, { k: 'chip', s: 'NOTE SKINS', c: '#33b6ff', icon: 'NOTE' }, { k: 'chip', s: 'TITLES', c: '#b46ef0', icon: 'CROWN' }, { k: 'brk' },
      { k: 'line', s: '3 daily challenges, the same for everyone' }, { k: 'brk' },
      { k: 'btn', s: 'SIGN IN', act: 'link:verify.html', c: '#ffc83a', icon: 'CROWN', dark: 1 }]],
  },
  { id: 'trailer', en: 'TRAILER', jp: 'トレーラー', color: '#b46ef0', icon: 'star', pages: [
    [{ k: 'title', s: 'TRAILER', mascot: 'STAR' }, { k: 'brk' }, { k: 'video' }, { k: 'brk' }, { k: 'btn', s: 'PLAY WITH SOUND', act: 'video', c: '#b46ef0', icon: 'PLAY_TRI' }, { k: 'line', s: 'The pre-alpha trailer, from an earlier build' }]],
  },
  { id: 'download', en: 'DOWNLOAD', jp: 'ダウンロード', color: '#ffc83a', dark: 1, icon: 'heart', pages: [
    [{ k: 'title', s: 'DOWNLOAD FOR PC', mascot: 'HEART_GING' }, { k: 'brk' },
      { k: 'btn', s: 'COMING SOON', act: 'soon', c: '#b9aec8', icon: 'PADLOCK', big: 1 }, { k: 'brk' },
      { k: 'chip', s: 'PRE-ALPHA', c: '#ff4fa0' }, { k: 'chip', s: 'WINDOWS 10 & 11', c: '#33b6ff' }, { k: 'chip', s: '64-BIT', c: '#b46ef0' }, { k: 'chip', s: 'ABOUT 720 MB', c: '#2fd29a' }, { k: 'brk' },
      { k: 'line', s: 'Runs on your PC, not in a web browser' }, { k: 'brk' },
      { k: 'line', s: 'Flashing lights and fast-changing colours!', c: '#ffb12b', icon: 'MARK_BOLT' }],
    [{ k: 'title', s: 'HOW TO INSTALL', mascot: 'SPARKLE_Y', small: 1 }, { k: 'brk' },
      { k: 'step', n: '1', s: 'Download the .zip' }, { k: 'brk' }, { k: 'step', n: '2', s: 'Right-click it: Extract All' }, { k: 'brk' },
      { k: 'step', n: '3', s: 'Double-click MiXVERSE.exe' }, { k: 'brk' }, { k: 'step', n: '4', s: 'Protected your PC? More info, Run anyway' }, { k: 'brk' },
      { k: 'chip', s: 'KEYBOARD', c: '#33b6ff', icon: 'STAR_S' }, { k: 'chip', s: 'HEADPHONES', c: '#ff4fa0', icon: 'HEART_S' }, { k: 'chip', s: 'ONLINE FOR WORLD', c: '#2fd29a', icon: 'SPARKLE' }],
    [{ k: 'title', s: 'JOIN THE DISCORD', mascot: 'BUBBLE', small: 1 }, { k: 'brk' },
      { k: 'line', s: 'Sign in with your MiXVERSE account' }, { k: 'brk' }, { k: 'line', s: 'to see the MiXVERSE server' }, { k: 'brk' },
      { k: 'btn', s: 'SIGN IN', act: 'link:verify.html', c: '#b46ef0', icon: 'CROWN', big: 1 }, { k: 'brk' },
      { k: 'kicker', s: 'MIXVERSE IS MADE BY MAYLEEVERSE  2026' }]],
  },
];

// the cast (CHARACTERS shows one at a time, beside them)
export const CHARS = {
  syaski: { name: 'SYASKI', world: 'PINK WORLD', c: ['#ff4fa0', '#ff8cc6', '#ffffff'], mascot: 'BUNNY', tag: 'Just a girl in a pink world', chips: [['KAWAII', '#ff4fa0', 'HEART_S'], ['HYPERPOP', '#3fb2ee', 'SPARKLE'], ['DIGICORE', '#b46ef0', 'PIXHEART']],
    lines: ['Height 152 cm', 'Likes pink, games, music, sweets'], plays: 'ALBUM  I WISH YOU WELL' },
  alki: { name: 'ALKI', world: 'TRAP METAL', c: ['#d1102e', '#3d3550', '#ffffff'], mascot: 'MARK_X', tag: 'Trap metal menace with shark teeth', chips: [['TRAP METAL', '#d1102e', 'MARK_BOLT'], ['EVIL', '#3d3550', 'MARK_X'], ['BADASS', '#a3123a', 'STAR_S']],
    lines: ["Syaski's big sister, and her rival", 'Pick her if you dare.'], plays: 'SINGLE  FLY AWAY' },
  r1nner: { name: 'R1NNER', world: 'HEAVY METAL', c: ['#ff7a1a', '#3d3550', '#ffffff'], mascot: 'MARK_BOLT', tag: 'Loud, fast and completely unhinged', chips: [['HEAVY METAL', '#ff7a1a', 'MARK_BOLT'], ['LOUD', '#3d3550', 'SPARKLE_Y'], ['UNHINGED', '#c2410c', 'MARK_X']],
    lines: ['Leather, chains and camo', 'Pick him and turn it up.'], plays: 'HIS SONGS ARE COMING' },
  neezoo: { name: 'NEEZOO', world: 'MUSIC FRIEND', c: ['#ff2f8e', '#d6a83c', '#ffffff'], mascot: 'MARK_DIAMOND', tag: "Syaski's music friend", chips: [['NEW', '#ff2f8e', 'MARK_DIAMOND'], ['FRIENDS WITH SYASKI', '#a46bff', 'HEART_S']],
    lines: ['New to the cast'], plays: '' },
  carson: { name: 'CARSON', world: 'WILD WEST', c: ['#c8322b', '#d9a05b', '#ffffff'], mascot: 'STAR', tag: 'The fastest hat-tip in the west', chips: [['COWBOY', '#c8322b', 'STAR_S'], ['WILD WEST', '#b8741f', 'SPARKLE_Y'], ['WORLD', '#3e8ec2', 'HEART_S']],
    lines: ['Howdy, partner.', 'No songs yet: take him out into WORLD'], plays: '' },
};
export const ORDER = ['syaski', 'alki', 'r1nner', 'neezoo', 'carson'];
export function charPage(id) {
  const C = CHARS[id], i = ORDER.indexOf(id);
  return [{ k: 'title', s: C.name, mascot: C.mascot, cols: C.c }, { k: 'brk' },
    { k: 'chip', s: C.world, c: C.c[0] }, { k: 'brk' }, { k: 'line', s: C.tag, c: C.c[0] }, { k: 'brk' },
    ...C.chips.map(([s, c, icon]) => ({ k: 'chip', s, c, icon })), { k: 'brk' },
    ...C.lines.flatMap(s => [{ k: 'line', s }, { k: 'brk' }]),
    ...(C.plays ? [{ k: 'kicker', s: C.plays }, { k: 'brk' }] : []),
    { k: 'arrow', dir: -1, act: 'char:' + ORDER[(i + 4) % 5], c: C.c[0] }, { k: 'dots', n: 5, i, c: C.c[0] }, { k: 'arrow', dir: 1, act: 'char:' + ORDER[(i + 1) % 5], c: C.c[0] }];
}
