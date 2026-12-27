// script.mjs -- what test-ncurses runs (README.md here): ncurses's own test
// programs, from /usr/lib/ncurses/test on C4IX (nctest, under each one's name)
// and gcc's builds of the same sources on the host.
export const DIR = '/usr/lib/ncurses/test';

// The terminfo database: every entry C4IX has, read by demo_terminfo (all its
// capabilities, extended ones too) and written to a file, which must be gcc's
// byte for byte. test_arrays the same, for the library's own tables.
export const TERMS = ['c4ix', 'c4ix-256color', 'ansi', 'dumb', 'linux', 'putty', 'putty-256color', 'screen', 'screen-256color',
  'tmux', 'tmux-256color', 'vt100', 'vt102', 'vt220', 'xterm', 'xterm-256color', 'xterm-color'];
export const files = [
  { prog: 'demo_terminfo', args: ['-x', ...TERMS], out: 'nc-dt.txt', what: 'demo_terminfo -x reads all 17 entries' },
  { prog: 'test_arrays', args: [], out: 'nc-ta.txt', what: 'test_arrays prints the library\'s tables' },
];
// Two at once, as a pipeline (which neither reads): they share the code of
// /lib/libncurses.c4s, and each has its own copy of its data, cur_term and the
// rest. Entries in opposite orders, many times over, so that each is reading
// another than the other is. The whole line typed must stay under 255
// characters: the desktop's Terminal takes no more.
const SOME = ['c4ix', 'linux', 'tmux', 'xterm'];
export const pair = [
  { prog: 'demo_terminfo', args: ['-r', '9', '-x', ...SOME], out: 'nc-p1.txt' },
  { prog: 'demo_terminfo', args: ['-r', '9', '-x', ...SOME.slice().reverse()], out: 'nc-p2.txt' },
];

// Full-screen ones, with TERM=c4ix: the keys a step at a time, and at each step
// C4IX's screen must be gcc's. quit: the keys that end it (none: it ends by
// itself); after it the shell's screen must be as it was (the alternate screen).
const sp = n => Array.from({ length: n }, (_, i) => ({ keys: ' ', what: `key ${i + 1}` }));
export const screens = [
  // overlapping windows, then erase, clrtoeol and clrtobot, a key between each
  { prog: 'firstlast', args: [], steps: [
      { keys: ' ', what: 'the small window changed' },
      { keys: ' ', what: 'erase' },
      { keys: ' ', what: 'clrtoeol' },
      { keys: ' ', what: 'clrtobot' }], quit: ' ' },
  // three tiles moved by hand, in colour. The seventh solves it, and it ends by
  // itself 5 s later: that is its quit (c4pc-host's clock runs ahead while the
  // machine sleeps, so the 5 s of "Well Done" can go by between two looks)
  { prog: 'hanoi', args: ['-n', '3'], steps: ['13', '12', '32', '13', '21', '23'].map((m, i) =>
      ({ keys: m, what: `move ${i + 1}, ${m[0]} to ${m[1]}`, quiet: 1.5 })), quit: '13' },
  // the background character and colour pairs, a key after each of 11
  { prog: 'background', args: [], steps: sp(10), quit: ' ' },
  // addch with attributes, then a key
  { prog: 'testaddch', args: [], steps: [], quit: ' ' },
];
