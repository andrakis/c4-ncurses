// test-ncurses.mjs -- make test-ncurses (README.md here): a few of ncurses's own
// test programs (script.mjs), C4IX's against gcc's builds of the same sources,
// in each of C4IX's terminals:
//   page      the page's console: C4IX on libjs, its output through
//             src/c4bb/web/panels.js's Terminal
//   desktop   the desktop's Terminal (textgrid.c), the one the desktop opens
//   c4pc      the c4pc console: c4pc-host's vterm.h (--vt-live), with the MMU
//   c4pc64    the 64-bit system, the files only: their text goes to no screen
// In each: demo_terminfo and test_arrays write files that must be gcc's byte for
// byte (crc32), the whole terminfo database read; then the full-screen ones,
// whose screens must be gcc's at each step, drawn by panels.js's Terminal at the
// size the terminal has, and which must leave the shell's screen as it was.
//
//   node ports/ncurses/c4/tests/test-ncurses.mjs [page] [desktop] [c4pc] [c4pc64]   (from c4's root)

import { readFileSync, writeFileSync, mkdirSync, rmSync, openSync, closeSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMachine, boot } from '../../../../libjs/boot.js';
import { STOP } from '../../../../libjs/c4m.js';
import { GuiDevice, CMD } from '../../../../libjs/gui-device.js';
import { typeBytes } from '../../../../libjs/keys.js';
import { requireSlot } from '../../../../libjs/hostlock.mjs';
import { Terminal } from '../../../../src/c4bb/web/panels.js';
import { DIR, files, pair, screens } from './script.mjs';

requireSlot('test-ncurses');
const C4 = fileURLToPath(new URL('../../../../', import.meta.url));
const HERE = fileURLToPath(new URL('.', import.meta.url));
const IMAGES = join(C4, 'src/c4bb/images');
const HOST = join(C4, '.ncurses/host');
const TERMINFO = join(C4, '.ncurses/terminfo');
const T = join(C4, '.ncurses/t');
rmSync(T, { recursive: true, force: true });
mkdirSync(T, { recursive: true });
const only = process.argv.slice(2);
const want = name => !only.length || only.includes(name);
const PROMPT = /c4ix(@c4ix)?:\/\$ ?$/;

let fails = 0;
const check = (cond, what, extra = '') => {
  console.log(`test-ncurses: ${what} ${cond ? 'OK' : 'FAILED'}${!cond && extra ? '\n  ' + String(extra).slice(-1500).replace(/\n/g, '\n  ') : ''}`);
  if (!cond) fails++;
  return cond;
};
const nap = new Int32Array(new SharedArrayBuffer(4));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const crc32 = b => {
  let c = -1;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
  return ((c ^ -1) >>> 0).toString(16).padStart(8, '0');
};
const cmdline = (prog, args) => [`${DIR}/${prog}`, ...args].join(' ');
// C4IX's run of a file's program: its output to the file, and its stderr away
// from the terminal, as gcc's is (a pipe, fileRef): with stdout no terminal,
// setupterm takes the size from stderr (lib_setup.c, "Allow output
// redirection"), and the terminal's 25 rows would be in the file, not the
// database's 24 -- as on Linux, since C4IX's isatty says no to a file
const toFile = f => `${cmdline(f.prog, f.args)} > ${f.out} 2> /dev/null`;

// ---- gcc's builds, the reference ----
// The files: each program run with C4IX's database (TERMINFO), its output kept
const fileRef = f => {
  const b = execFileSync(join(HOST, f.prog), f.args, { cwd: T, env: { ...process.env, TERM: 'c4ix', TERMINFO }, timeout: 60000 });
  writeFileSync(join(T, `host-${f.out}`), b);
  return { ...f, crc: `${crc32(b)} ${b.length}` };
};
const fileRefs = files.map(fileRef), pairRefs = pair.map(fileRef);
fileRefs.forEach(f => check(f.crc.split(' ')[1] > 0, `gcc's ${f.prog}: ${f.crc.split(' ')[1]} bytes, crc32 ${f.crc.split(' ')[0]}`));

// A full-screen one under a pty (hostnc.py), its screen after each step as
// panels.js's Terminal draws it at ROWS by COLS
const refCache = new Map();
function reference(s, rows, cols) {
  const key = `${s.prog}-${rows}x${cols}`;
  if (refCache.has(key)) return refCache.get(key);
  const dir = join(T, `host-${key}`);
  mkdirSync(dir, { recursive: true });
  const list = [...s.steps, ...(s.quit ? [{ keys: s.quit }] : [])];
  writeFileSync(join(T, `${key}.steps.json`), JSON.stringify(list));
  execFileSync('python3', ['-I', join(HERE, 'hostnc.py'), join(HOST, s.prog), dir, String(rows), String(cols),
    join(T, `${key}.steps.json`), join(T, `${key}.host.json`), ...s.args],
    { stdio: 'inherit', timeout: 600000, env: { ...process.env, TERMINFO } });
  const run = JSON.parse(readFileSync(join(T, `${key}.host.json`), 'utf8'));
  const term = new Terminal(null, rows, cols);
  let fed = 0;
  const upTo = n => { for (; fed < n; fed++) term.write(run.out.charCodeAt(fed)); term.flush(); return term.screenText().split('\n').slice(0, rows); };
  const ref = { start: upTo(run.start), screens: s.steps.map((_, i) => upTo(run.marks[i])), run };
  check(run.status === 0, `gcc's ${s.prog} at ${rows}x${cols}: ${ref.screens.length + 1} screens, exit status ${run.status}`);
  refCache.set(key, ref);
  return ref;
}

const show = (rows, title) => `${title}:\n` + rows.map((l, i) => `${String(i).padStart(2)}|${l}`).join('\n');
const sameRows = (a, b) => a && b && a.length === b.length && a.every((l, i) => l === b[i]);
// A row as gcc's (w) is, but where w has a character past ASCII -- the line
// drawing (ACS) panels.js draws as Unicode -- anything: the desktop draws those
// as lines, not text, and c4pc's console in its own glyphs
const looseRow = (w, g) => {
  const n = Math.max(w.length, g.length);
  for (let i = 0; i < n; i++) {
    const a = w[i] || ' ';
    if (a.charCodeAt(0) > 126) continue;
    if (a !== (g[i] || ' ')) return false;
  }
  return true;
};
const sameScreen = (io, a, b) => io.loose ? a && b && a.length === b.length && a.every((l, i) => looseRow(l, b[i])) : sameRows(a, b);
const diff = (w, g) => {
  if (!g) return 'no screen';
  const out = [];
  for (let i = 0; i < Math.max(w.length, g.length); i++) if (w[i] !== g[i]) out.push(`row ${i}\n    want ${JSON.stringify(w[i])}\n    got  ${JSON.stringify(g[i])}`);
  return out.slice(0, 8).join('\n');
};

// The shell's screen before the program and after: the line it was typed on and
// those above it as they were, a prompt after it. A console that does not echo
// what is typed (the page's, which the page echoes) has the prompt alone there,
// or (c4pc's) the whole screen as it was, the prompt drawn again in place.
function restored(before, after, cmd) {
  if (sameRows(before, after) && PROMPT.test(after.filter(l => l).pop() || '')) return '';
  let p = before.length - 1;
  while (p > 0 && !PROMPT.test(before[p])) p--;
  const line = before[p] + ' ' + cmd;
  let k = after.length - 2;
  while (k >= 0 && !(after[k] === line || (after[k] === before[p] && PROMPT.test(after[k + 1] || '')))) k--;
  if (k < 0) return `no line ${JSON.stringify(line)}`;
  for (let j = 1; j <= Math.min(k, p); j++) if (after[k - j] !== before[p - j]) return `row ${k - j}: ${JSON.stringify(after[k - j])}, was ${JSON.stringify(before[p - j])}`;
  if (!PROMPT.test(after[k + 1] || '')) return `no prompt after it: ${JSON.stringify(after[k + 1])}`;
  return '';
}
const atPrompt = io => { const s = io.screen(); return s && PROMPT.test(s.filter(l => l).pop() || ''); };

// ---- one terminal's run. io: { type(keys), screen() -> rows, wait(cond, ms) -> bool (async), rows, cols }
async function run(name, io) {
  // the files: crc32 of what C4IX's program wrote, gcc's
  for (const f of fileRefs) {
    // at the start of a line, or after the prompt where a console does not echo (c4pc's)
    const re = new RegExp(`(?:^|\\$ )([0-9a-f]{8}) (\\d+) ${f.out.replace('.', '\\.')}$`);
    let m = null;
    io.type(`${toFile(f)}; crc32 ${f.out}\n`);
    await io.wait(() => (m = (io.screen() || []).map(l => re.exec(l)).filter(Boolean).pop()), 600000);
    check(m && `${m[1]} ${m[2]}` === f.crc, `${name}: ${f.what}, its file gcc's (crc32 ${f.crc})`, m ? m[0] : (io.screen() || []).join('\n'));
    await io.wait(() => atPrompt(io), 60000);
  }
  // two at once, each writing its own file
  const crcOf = out => {
    const re = new RegExp(`(?:^|\\$ )([0-9a-f]{8}) (\\d+) ${out.replace('.', '\\.')}$`);
    const m = (io.screen() || []).map(l => re.exec(l)).filter(Boolean).pop();
    return m && `${m[1]} ${m[2]}`;
  };
  io.type(`${pairRefs.map(toFile).join(' | ')}; ${pairRefs.map(f => `crc32 ${f.out}`).join('; ')}\n`);
  await io.wait(() => pairRefs.every(f => crcOf(f.out)), 600000);
  check(pairRefs.every(f => crcOf(f.out) === f.crc), `${name}: two demo_terminfos at once, each file gcc's (${pairRefs.map(f => f.crc).join(', ')})`,
        (io.screen() || []).join('\n'));
  await io.wait(() => atPrompt(io), 60000);
  // the full-screen ones
  for (const s of screens) {
    const ref = reference(s, io.rows, io.cols);
    const cmd = cmdline(s.prog, s.args);
    const before = io.screen();
    io.type(cmd + '\n');
    // a run that fails: keys until it ends (background wants a key for each of
    // its screens), so that the next program starts at a prompt
    const giveUp = async () => {
      for (let k = 0; k < 20 && !(await io.wait(() => atPrompt(io), 5000)); k++) io.type(k % 2 ? 'q' : ' ');
    };
    if (!check(await io.wait(() => sameScreen(io, ref.start, io.screen()), 180000), `${name}: ${s.prog} starts, its first screen gcc's`,
               diff(ref.start, io.screen()))) { await giveUp(); continue; }
    let ok = true;
    for (let i = 0; ok && i < s.steps.length; i++) {
      io.type(s.steps[i].keys);
      ok = await io.wait(() => sameScreen(io, ref.screens[i], io.screen()), 120000);
      writeFileSync(join(T, `${name}-${s.prog}-${i}.got`), (io.screen() || []).join('\n') + '\n');
      writeFileSync(join(T, `${name}-${s.prog}-${i}.want`), ref.screens[i].join('\n') + '\n');
      check(ok, `${name}: ${s.prog}: ${s.steps[i].what}, the screen is gcc's`, diff(ref.screens[i], io.screen()));
    }
    if (!ok) { await giveUp(); continue; }
    if (s.quit) io.type(s.quit);
    const done = await io.wait(() => atPrompt(io), 120000);
    const why = !done ? 'no prompt came back' : restored(before, io.screen(), cmd);
    check(!why, `${name}: ${s.prog} ends and leaves the shell's screen as it was`, why + '\n' + show(io.screen() || [], 'the screen'));
  }
}

// ---- the disk as the page serves it: lazily
const index = JSON.parse(readFileSync(join(IMAGES, 'disk/index.json'), 'utf8'));
class LazyDisk extends Map {
  constructor(idx) { super(); this.sizes = new Map(idx.map(e => [e[0], e[1]])); }
  has(n) { return super.has(n) || this.sizes.has(n); }
  get(n) {
    if (super.has(n)) return super.get(n);
    if (!this.sizes.has(n)) return undefined;
    const b = new Uint8Array(readFileSync(join(IMAGES, 'disk', n)));
    super.set(n, b);
    return b;
  }
}
const drives = () => {
  const store = new Map();
  return [{ files: new LazyDisk(index), writable: false, sink: null },
          { files: store, writable: true, sink: (n, b) => store.set(n, b), remove: n => store.delete(n) }];
};
// a machine on libjs, run until cond() or ms of real time
function libjs(opts) {
  const out = [];
  const vm = createMachine({ arenaMb: 64, drives: drives(), onByte: b => { out.push(b); opts.onByte && opts.onByte(b); }, ...opts.machine });
  boot(vm, new Uint8Array(readFileSync(join(IMAGES, 'c4ix32.c4r'))), ['c4ix32.c4r']);
  const m = { vm, halted: false, text: () => Buffer.from(out).toString('latin1') };
  m.run = () => {
    const r = vm.run(2e6);
    if (r === STOP.HALT || vm.dev.halted) m.halted = true;
    if (r === STOP.SLEEP) Atomics.wait(nap, 0, 0, 2);
    opts.pump && opts.pump();
  };
  m.until = (cond, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end && !m.halted) { if (cond()) return true; m.run(); }
    return !!cond();
  };
  return m;
}
// the console's boot: the prompt, and the root archive unpacked
function booted(name, m, type) {
  if (!check(m.until(() => /c4ix(@c4ix)?:\/\$/.test(m.text()), 600000), `${name}: C4IX boots`, m.text().slice(-400))) return false;
  const unpack = (/unpacking c4ix-root\.tgz in the background as task (\d+)/.exec(m.text()) || [])[1];
  if (unpack) {
    const n = m.text().length;
    type(`wait ${unpack}\n`);
    m.until(() => /c4ix(@c4ix)?:\/\$ ?$/.test(m.text().slice(n).trimEnd() + ' '), 600000);
  }
  return true;
}

// ---- the page's console
if (want('page')) {
  const term = new Terminal(null, 25, 80);
  const m = libjs({ onByte: b => term.write(b) });
  const io = {
    rows: 25, cols: 80,
    type: s => typeBytes(m.vm, new TextEncoder().encode(s)),
    screen: () => { term.flush(); return term.screenText().split('\n').slice(0, 25); },
    wait: async (cond, ms) => m.until(cond, ms),
  };
  if (booted('page', m, io.type)) {
    await run('page', io);
  }
}

// ---- the c4pc console: c4pc-host, its screen read back as it changes
if (want('c4pc')) {
  const vt = join(T, 'c4pc.vt');
  const log = openSync(join(T, 'c4pc.log'), 'w');
  const p = spawn(join(C4, 'c4pc-host'), ['-i', '--mmu', '-hz', '200', '-m', '64', '--vt-live', vt, '-d', join(IMAGES, 'disk'), join(IMAGES, 'c4ix32.c4r')],
    { cwd: C4, stdio: ['pipe', log, log] });
  let exited = false;
  p.on('exit', () => { exited = true; });
  const read = () => { try { return readFileSync(vt, 'utf8').split('\n'); } catch { return null; } };
  const io = {
    rows: 25, cols: 80, loose: true,
    type: s => p.stdin.write(Buffer.from(s, 'latin1')),
    screen: () => { const l = read(); return l && l.length > 25 ? l.slice(0, 25) : null; },
    wait: async (cond, ms) => {
      const end = Date.now() + ms;
      while (Date.now() < end && !exited) { if (cond()) return true; await sleep(100); }
      return !!cond();
    },
  };
  const ok = await io.wait(() => (io.screen() || []).some(l => PROMPT.test(l)), 600000);
  if (check(ok, 'c4pc: C4IX boots on c4pc-host', readFileSync(join(T, 'c4pc.log'), 'latin1').slice(-400))) {
    const log0 = () => readFileSync(join(T, 'c4pc.log'), 'latin1');
    const unpack = (/unpacking c4ix-root\.tgz in the background as task (\d+)/.exec(log0()) || [])[1];
    if (unpack) {
      io.type(`wait ${unpack}\n`);
      const done = new RegExp(`^\\[${unpack}\\] done`);
      await io.wait(() => { const l = (io.screen() || []).filter(l => l); return l.some(x => done.test(x)) && PROMPT.test(l.pop() || ''); }, 600000);
    }
    await run('c4pc', io);
  }
  io.type('shutdown\n');
  await io.wait(() => exited, 60000);
  if (!exited) p.kill('SIGKILL');
  closeSync(log);
}

// ---- the 64-bit system (c4pc's 64-bit disk, c4pc-host64w), where an int is 64
// bits and the units are compiled again: the files, on one processor and on four
if (want('c4pc64')) {
  const disk = join(C4, '.c4pc/disk64');
  const all = [...fileRefs, ...pairRefs];
  const input = [...fileRefs.map(toFile), pairRefs.map(toFile).join(' | '),
    ...all.map(f => `crc32 ${f.out}`), 'shutdown', ''].join('\n');
  for (const cpus of [1, 4]) {
    let out = '';
    try {
      out = execFileSync(join(C4, 'c4pc-host64w'), ['-s', '--mmu', '--cpus', String(cpus), '-hz', '200', '-m', '128', '-d', disk, join(disk, 'c4ix.c4r')],
        { cwd: C4, input, timeout: 600000, maxBuffer: 1 << 26, stdio: ['pipe', 'pipe', 'ignore'] }).toString('latin1');
    } catch (e) { out = (e.stdout || '').toString('latin1') + `\n${e.message}`; }
    writeFileSync(join(T, `c4pc64-${cpus}.log`), out);
    for (const f of all) {
      const m = new RegExp(`([0-9a-f]{8}) (\\d+) ${f.out.replace('.', '\\.')}`).exec(out);
      check(m && `${m[1]} ${m[2]}` === f.crc, `c4pc64: ${cpus} CPU${cpus > 1 ? 's' : ''}: ${f.what || 'one of two demo_terminfos at once'}, its file gcc's (crc32 ${f.crc})`,
            m ? m[0] : out.slice(-600));
    }
  }
}

// ---- the desktop's Terminal: the one the desktop opens, its grid read back
// from the text the desktop draws
if (want('desktop')) {
  let SW = 800, SH = 600;
  const gui = new GuiDevice({ w: 640, h: 480 });
  // the last frame presented, as test-desktop reads it, but a rectangle drawn
  // over a string covers it within a frame too (one window over another)
  let frame = [], cur = [], rects = [], curRects = [], clip = null;
  const within = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  const cut = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; };
  const pump = () => {
    const words = gui.drain();
    let sized = null;
    for (let i = 0; words && i < words.length; i += words[i]) {
      const t = words[i + 1];
      if (t === CMD.CLEAR) { cur = []; curRects = []; }
      if (t === CMD.CLIP) clip = { x: words[i + 2], y: words[i + 3], w: words[i + 4], h: words[i + 5] };
      if (t === CMD.NOCLIP) clip = null;
      if (t === CMD.RECT) {
        const r = { x: words[i + 2], y: words[i + 3], w: words[i + 4], h: words[i + 5], rgb: words[i + 6] };
        const v = clip ? cut(r, clip) : r;
        if (v.w > 0 && v.h > 0) {
          cur = cur.filter(s => !within(v, s.x, s.y));
          curRects = curRects.filter(q => !(within(v, q.x, q.y) && within(v, q.x + q.w - 1, q.y + q.h - 1)));
        }
        curRects.push(r);
      }
      if (t === CMD.TEXT2) {
        const n = words[i + 8];
        let s = '';
        for (let k = 0; k < n; k++) s += String.fromCharCode((words[i + 9 + (k >> 2)] >>> ((k & 3) * 8)) & 0xff);
        if (!clip || within(clip, words[i + 2], words[i + 3])) cur.push({ x: words[i + 2], y: words[i + 3], s, adv: words[i + 7] });
      }
      if (t === CMD.PRESENT) { frame = cur.slice(); rects = curRects.slice(); }
      if (t === CMD.SIZE) sized = { w: words[i + 2], h: words[i + 3] };
    }
    if (sized && (sized.w !== gui.w || sized.h !== gui.h)) { gui.event({ kind: 'resize', ...sized }); SW = sized.w; SH = sized.h; }
  };
  const m = libjs({ machine: { gui }, pump });
  const ev = e => { gui.event(e); m.run(); };
  // a byte as the key that types it
  const key = ch => {
    const named = { '\n': 13, '\x1b': 27, '\t': 9 };
    const code = named[ch] ?? ch.toUpperCase().charCodeAt(0);
    ev({ kind: 'keydown', code, char: ch === '\n' ? 10 : ch === '\x1b' ? 0 : ch.charCodeAt(0), mods: 0 });
  };
  // the Terminal's grid: its scroll bar (16 wide, as tall as its rows), and its
  // text's left edge x0, where its prompt starts
  const bars = () => rects.filter(r => r.w === 16 && r.rgb === 0xe0e0e0 && (r.h - 4) % 16 === 0);
  let tb = null, x0 = null;
  const grid = () => {
    if (!tb || x0 === null) return null;
    const rows = (tb.h - 4) / 16, cols = (tb.x - 2 - x0) / 8, y0 = tb.y + 2;
    const g = Array.from({ length: rows }, () => new Array(cols).fill(' '));
    for (const t of frame) {
      if (t.adv !== 8 || t.x < x0 || t.y <= y0 || t.y >= y0 + rows * 16) continue;
      const r = (t.y - 1 - y0) / 16, c = (t.x - x0) / 8;
      if (r !== Math.floor(r) || c !== Math.floor(c)) continue;
      for (let k = 0; k < t.s.length && c + k < cols; k++) g[r][c + k] = t.s[k];
    }
    return g.map(r => r.join('').trimEnd());
  };
  const io = {
    loose: true,
    type: s => { for (const ch of s) key(ch); },
    screen: grid,
    wait: async (cond, ms) => m.until(cond, ms),
  };
  if (booted('desktop', m, s => typeBytes(m.vm, new TextEncoder().encode(s)))) {
    typeBytes(m.vm, new TextEncoder().encode('mkdir /etc\n'));
    typeBytes(m.vm, new TextEncoder().encode('echo scheme 0 bg -1 wall 1 saver 0 wait 5 > /etc/desktop.cfg\n'));
    typeBytes(m.vm, new TextEncoder().encode('desktop\n'));
    check(m.until(() => /desktop: running on the display/.test(m.text()), 600000), 'desktop: the desktop starts', m.text().slice(-400));
    const first = m.until(() => frame.some(t => /c4ix(@c4ix)?:\/\$/.test(t.s)) && bars().length > 0, 600000);
    if (check(first, 'desktop: its Terminal opens, at a prompt', frame.map(t => t.s).join(' | ').slice(0, 800))) {
      tb = bars()[0];
      const p = frame.filter(t => t.adv === 8 && /c4ix(@c4ix)?:\/\$/.test(t.s) && t.y > tb.y && t.y < tb.y + tb.h).sort((a, b) => a.x - b.x)[0];
      x0 = p ? p.x : null;
      io.rows = (tb.h - 4) / 16;
      io.cols = x0 === null ? 0 : (tb.x - 2 - x0) / 8;
      process.on('exit', () => writeFileSync(join(T, 'desktop-frame.json'), JSON.stringify({ x0, bar: tb, frame }, null, 0)));
      if (check(x0 !== null && io.rows >= 24 && io.cols >= 80, `desktop: the Terminal is ${io.rows} by ${io.cols}`, JSON.stringify(tb))) {
        await run('desktop', io);
      }
    }
  }
}

console.log(fails ? `test-ncurses: ${fails} FAILED (the screens are in .ncurses/t)` : 'test-ncurses: OK');
process.exit(fails ? 1 : 0);
