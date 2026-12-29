# test-ncurses

`make test-ncurses`, from c4's root (c4 includes this repository's `c4.mk` from
`ports/ncurses`), holds C4IX's ncurses to gcc's build of the same source.

| file | what it is |
|---|---|
| `script.mjs` | what runs: the programs, their arguments and their keys, a step a checkpoint |
| `hostnc.py` | a program of gcc's build (`.ncurses/host/NAME`) under a pty with `TERM=c4ix` and C4IX's terminfo database, the keys typed a step at a time, its output and where each step's ended |
| `test-ncurses.mjs` | the runner |
| `nctest.c` | not a test: the test programs in one, for C4IX (c4.mk) |

In each of C4IX's terminals:

- **page**: the page's console. C4IX on libjs in node; what it writes goes
  through panels.js's `Terminal`, 25 by 80.
- **desktop**: the desktop's Terminal (`src/winkit/textgrid.c`), the one the
  desktop opens, whose grid is read back from the text the desktop draws.
- **c4pc**: the c4pc console. C4IX on c4pc-host, `-i` for the keys, with
  `--vt-live` writing its `vterm.h` screen as it changes.
- **c4pc64**: no terminal, the files only. The 64-bit system on c4pc-host64w,
  with one processor and with four: there an `int` is 64 bits, and the library
  and the programs are compiled again (`c4-images.sh`). When c4 made the disk
  with `PORTS_LP64=1`, nctest is LP64 (`-mlp64`, a 4-byte `int`), linked with
  `/lib/lp64/libncurses.c4s` (plan-lp64 L8a).

the runner checks:

- **The database.** `demo_terminfo -x` prints every capability of each of
  the 17 entries C4IX has (`/usr/share/terminfo`), and `test_arrays` the
  library's own tables, into files; `crc32` must give gcc's CRC and size.
- **Two at once.** Two `demo_terminfo`s in a pipeline read the entries in
  opposite orders: they run the same copy of `/lib/libncurses.c4s`'s code, each
  with its own copy of its data, and each must write gcc's file.
- **The screen.** firstlast (overlapping windows, erase, clrtoeol,
  clrtobot), hanoi (three tiles moved by hand, in colour), background (the
  background character and colour pairs) and testaddch (attributes) run with
  `TERM=c4ix`. At each step C4IX's screen must be what gcc's build drew, as
  panels.js's `Terminal` draws it at the terminal's size. When the program
  ends the shell's screen must be as it was (curses runs on the alternate
  screen). On the desktop and c4pc a cell where panels.js has line drawing
  (background's ACS box, a character past ASCII) is not compared: the
  Terminal draws those as lines, not text, and c4pc's console in its own
  glyphs. hanoi's seventh move, which solves it, is what ends it: c4pc-host's
  clock runs ahead while the machine sleeps, so its 5 s "Well Done" screen
  can go by between two looks.

A failing step leaves both screens in `.ncurses/t` (`NAME-PROG-STEP.want`,
`NAME-PROG-STEP.got`), with gcc's runs (`*.host.json`). `node
ports/ncurses/c4/tests/test-ncurses.mjs page` runs one terminal.

Not here yet: the programs over ssh with `TERM=xterm` (c4's test-ssh would
start them).
