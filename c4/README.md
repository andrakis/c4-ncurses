# ncurses for C4IX

This branch, `c4`, is ncurses at upstream's tag `v6_6_20261205`
(ThomasDickey/ncurses-snapshots, the maintainer's own repository) with C4IX's
port on top. c4 (andrakis/c4) has it as the submodule `ports/ncurses` and
includes `c4.mk` from it (c4's `ports/README.md`).

Upstream's files are as they are but one: `ncurses/tinfo/read_entry.c` took an
`int` to have 32 bits where it reads an entry's 32-bit numbers (those of the
256-colour terminals, whose `pairs` is 65536), so at C4IX's 64 bits an absent
number was 32767, not -1. The port is:

| path | what it is |
|---|---|
| `c4.mk` | c4's rules: libncurses's units by c4lc, twice (`.ncurses/pic`, shared; `.ncurses/libncurses.c4l`, static), the test programs (`.ncurses/test`), gcc's 32-bit build of the same (`ncurses-host`), the terminfo database (`ncurses-terminfo`), `test-ncurses` |
| `c4-images.sh` | its part of c4's image builds: terminfo onto the disk, the library kept beside libc, the tests linked as one program; at 64 bits, all of it compiled again by lc64 |
| `c4ix.vfs.txt` | its block of C4IX's manifest: `/lib/libncurses.c4s`, `/usr/share/terminfo`, `/usr/lib/ncurses/test` |
| `c4/units.txt` | the units: libncurses's, a list per directory, and the tests' |
| `c4/headers.txt` | the headers C4IX's `/usr/include/libc` has, for a program built there with `c99 ... -lncurses`: `curses.h` (and `ncurses.h`, the same), `ncurses_dll.h`, `term.h`, `termcap.h`, `unctrl.h` |
| `c4/disk-sources.txt` | which of these files C4IX's disk has in `/usr/ports/ncurses`: what is compiled, and the headers |
| `c4/include`, `c4/ncurses` | what configure made (below) |
| `c4/tests` | `test-ncurses` (its README.md), and `nctest.c`, the tests in one program |

## What it is

- **libncurses**, narrow characters only: no ncursesw (wide characters and UTF-8
  come later), no termcap file, no tic or infocmp. 144 units, compiled by c4lc
  against C4IX's libc. It is a shared library, `/lib/libncurses.c4s`: compiled
  `-fpic`, its code is loaded once, and each program has its own copy of its
  data. A `-fpic` library may use another's functions but not its globals, so
  with `-D __C4IX_SHLIB` c4's `libc.h` gives it libc's `stdin`, `stdout` and
  `stderr` by function. A program links it as it links libc:
  `c4rlink32 prog.c4o -l $PB/lib/libncurses.c4s -l $PB/lib/libc.c4s`.
  It is also there as a static library, `libncurses.c4l`, every unit in one
  object, which a program links whole: c4rlink keeps only what it reaches,
  about 650 KB of it for a program that calls `initscr`.
- **Two copies at 64 bits.** C4IX's 64-bit disk (c4's `src/c4pc/disk64.sh`,
  this repository's `c4-images.sh c4ix64`) has libncurses twice, as it has
  libc (c4's `src/c4ix/libc/README.md`, "Two copies"): ILP64, where an `int`
  is the 8-byte word, `/lib/libncurses.c4s`; and LP64 (c4lc `-mlp64`, a
  4-byte `int`, plan-lp64 L8a), `/lib/lp64/libncurses.c4s`, against
  `/lib/lp64/libc.c4s`, what an LP64 program linked with it loads (c4rlink
  writes `/lib/lp64/`; C4IX's `cc -mlp64 ... -lncurses` finds it, as it
  looks in the `lp64/` directories first). The static one is there twice too, in the build's
  `.c4pc/d64/lib` and `lib/lp64`. The same sources and headers serve both:
  configure's 32-bit `curses.h` has chtype and mmask_t `unsigned` (4 bytes
  under `-mlp64`, as gcc -m64's) and `NCURSES_TPARM_ARG` an `intptr_t`, and
  nothing in the port took an `int` for a word but `read_entry.c`'s 32-bit
  numbers (above), whose sign is right in either model. With c4's `PORTS_LP64=1` the
  disk's tests (nctest) are built LP64, against the LP64 copies, so
  test-ncurses's `c4pc64` runs them.
- **The terminfo database**, `/usr/share/terminfo`: compiled by the build host's
  own `tic`, from C4IX's `c4ix` entry (c4's `src/c4ix/terminfo/c4ix.ti`) and,
  from this ncurses's `misc/terminfo.src`, the terminals a login over ssh is
  likely to bring: ansi, dumb, linux, putty, putty-256color, screen,
  screen-256color, tmux, tmux-256color, vt100, vt102, vt220, xterm,
  xterm-256color and xterm-color. A narrow libncurses reads 4096 bytes of an
  entry at most (`MAX_ENTRY_SIZE1` in `include/tic.h`; 32768 comes with
  ncursesw's extended colours), and the host's tic, a wide build, writes
  xterm and xterm-256color with their extended capabilities (`-x`: the
  modified keys, `kLFT5` and the rest) past that. c4.mk compiles those two
  again without them, so they have their standard capabilities only; this
  ncurses's own narrow tic could not write them with `-x` either ("entry is
  larger than 4096 bytes").
- **The tests**: demo_terminfo, test_arrays, hanoi, knight, testaddch,
  background, inserts, lrtest and firstlast from `test/`, each compiled with its
  `main` renamed, and `c4/tests/nctest.c` running the one it is named by:
  `/usr/lib/ncurses/test/hanoi` and the rest are links to `nctest`.

## configure

C4IX cannot run configure, so it ran once, on an x86-64 Linux host (Ubuntu,
gcc 15), for 32 bits, in a build directory beside the source:

```
CC="gcc -m32" ../c4-ncurses/configure --without-cxx --without-cxx-binding \
  --without-ada --without-tests --without-manpages --without-progs \
  --without-shared --without-debug --disable-widec --enable-termcap=no \
  --with-fallbacks= --disable-db-install --without-gpm --without-pthread \
  --without-dlsym
make -C include
make -C ncurses sources
```

- `c4/include` is `include/`'s `curses.h`, `ncurses_cfg.h`, `ncurses_def.h`,
  `ncurses_dll.h`, `term.h`, `termcap.h`, `unctrl.h`, `parametrized.h` and
  `hashsize.h`.
- `c4/ncurses` is the units `make sources` generates: `codes.c`,
  `comp_captab.c`, `comp_userdefs.c`, `expanded.c`, `fallback.c`, `lib_gen.c`,
  `lib_keyname.c`, `names.c`, `unctrl.c`, and `init_keytry.h`.
- The build directory's path is taken out of their comments.
- The 64-bit configure makes the same `ncurses_cfg.h`, and the same headers, so
  these serve C4IX's 64-bit disk too.

C4IX's libc has what this configuration asks for. What it lacked, c4 added
(c4's `src/c4ix/libc`): `TIOCGWINSZ` as a macro, so that `#ifdef TIOCGWINSZ`
finds the terminal's size (lib_setup.c).

gcc builds the same files for the host (`make ncurses-host`), with the same
`ncurses_cfg.h`, so the reference takes the same paths through the code.
