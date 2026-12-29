# c4.mk -- ncurses's part of c4's Makefile. c4 includes it from ports/ncurses/c4.mk,
# its submodule, and runs it from c4's root, with c4's tools and variables
# (ports/README.md in c4). Without it, c4 builds everything else, and
# test-ncurses says it was skipped.

# libncurses is upstream's units, as they are, narrow characters only (no
# ncursesw), compiled by c4lc against C4IX's libc. configure ran once, on the
# host, for 32 bits; what it made is in c4/include (the headers) and c4/ncurses
# (the units it generates), and c4/README.md says how. c4/units.txt lists the
# units, for this and for c4-images.sh's 64-bit build. The library is twice:
# - shared, /lib/libncurses.c4s, which programs use (c4rlink -l): the units
#   compiled -fpic (.ncurses/pic), so its code is loaded once for every
#   program. c4-images.sh links it, since it names libc's (c4rlink -l
#   libc.c4s), which the images' build makes. __C4IX_SHLIB: libc's stdin,
#   stdout and stderr by function, a -fpic library using no other's globals;
# - static, .ncurses/libncurses.c4l, every unit in one object, which a program
#   links whole: c4rlink keeps only the functions it reaches.
NC        := ports/ncurses
nc_units   = $(shell sed -n 's/^$(1): //p' $(NC)/c4/units.txt)
NC_BASE   := $(call nc_units,base)
NC_TTY    := $(call nc_units,tty)
NC_TINFO  := $(call nc_units,tinfo)
NC_TRACE  := $(call nc_units,trace)
NC_GEN    := $(call nc_units,gen)
NC_UNITS  := $(NC_BASE) $(NC_TTY) $(NC_TINFO) $(NC_TRACE) $(NC_GEN)
NC_HDRS   := $(wildcard $(NC)/c4/include/*.h $(NC)/c4/ncurses/*.h $(NC)/include/*.h $(NC)/ncurses/*.h) \
             $(wildcard src/c4ix/libc/include/*.h src/c4ix/libc/include/sys/*.h)
NC_DEFS   := -D HAVE_CONFIG_H -D NDEBUG
NC_INC    := -I $(NC)/c4/ncurses -I $(NC)/ncurses -I $(NC)/c4/include -I $(NC)/include
NC_CC     := $(call lc32,-c 400000) -O $(IMG_G) -conforming -fno-builtin -c $(NC_DEFS) -D BUILDING_NCURSES $(NC_INC) -I src/c4ix/libc/include

define NC_RULE
.ncurses/%.c4o: $(1)/%.c $$(NC_HDRS) $$(C4LC_LISP) .img_g | $$(LC32_BIN)
	@mkdir -p .ncurses
	$$(NC_CC) $$< $$@ > /dev/null
	@rm -f .ncurses/$$*.pp.c
endef
$(foreach d,$(NC)/ncurses/base $(NC)/ncurses/tty $(NC)/ncurses/tinfo $(NC)/ncurses/trace $(NC)/c4/ncurses,$(eval $(call NC_RULE,$(d))))

NC_PIC    := $(subst -fno-builtin -c,-fno-builtin -fpic -c -D __C4IX_SHLIB=1,$(NC_CC))
define NC_PICRULE
.ncurses/pic/%.c4o: $(1)/%.c $$(NC_HDRS) $$(C4LC_LISP) .img_g | $$(LC32_BIN)
	@mkdir -p .ncurses/pic
	$$(NC_PIC) $$< $$@ > /dev/null
	@rm -f .ncurses/pic/$$*.pp.c
endef
$(foreach d,$(NC)/ncurses/base $(NC)/ncurses/tty $(NC)/ncurses/tinfo $(NC)/ncurses/trace $(NC)/c4/ncurses,$(eval $(call NC_PICRULE,$(d))))

.ncurses/libncurses.c4l: $(NC_UNITS:%=.ncurses/%.c4o) | c4rlink32
	./c4rlink32 -r $(NC_UNITS:%=.ncurses/%.c4o) -o $@ > /dev/null

# A few of ncurses's own test programs (test/), test-ncurses's, in one program:
# each compiled with its main renamed NAME_main, and c4/tests/nctest.c runs the
# one it is named by. c4-images.sh links them with the library as
# /usr/lib/ncurses/test/nctest, and c4ix.vfs.txt names it as each of them there.
NC_TESTS  := $(call nc_units,tests)
NC_TCC    := $(call lc32,-c 400000) -O $(IMG_G) -conforming -fno-builtin -c $(NC_DEFS) -I $(NC)/test $(NC_INC) -I src/c4ix/libc/include
.ncurses/test/%.c4o: $(NC)/test/%.c $(NC_HDRS) $(wildcard $(NC)/test/*.h) $(C4LC_LISP) .img_g | $(LC32_BIN)
	@mkdir -p .ncurses/test
	$(NC_TCC) -D main=$*_main $< $@ > /dev/null
	@rm -f .ncurses/test/$*.pp.c
.ncurses/test/dump_window.c4o: $(NC)/test/dump_window.c $(NC_HDRS) $(wildcard $(NC)/test/*.h) $(C4LC_LISP) .img_g | $(LC32_BIN)
	@mkdir -p .ncurses/test
	$(NC_TCC) $< $@ > /dev/null
	@rm -f .ncurses/test/dump_window.pp.c
.ncurses/test/nctest.c4o: $(NC)/c4/tests/nctest.c $(C4LC_LISP) .img_g | $(LC32_BIN)
	@mkdir -p .ncurses/test
	$(NC_TCC) $< $@ > /dev/null
	@rm -f .ncurses/test/nctest.pp.c
NC_TOBJS  := $(NC_TESTS:%=.ncurses/test/%.c4o) .ncurses/test/dump_window.c4o .ncurses/test/nctest.c4o
ncurses-objs: .ncurses/libncurses.c4l $(NC_UNITS:%=.ncurses/pic/%.c4o) $(NC_TOBJS)
PORT_OBJS += ncurses-objs
PHONY += ncurses-objs

# ... and by gcc for the host, the reference test-ncurses holds C4IX's to: 32-bit,
# as c4 is, from the same configure-made files; each test a program of its own
NC_HOSTCC := gcc -m32 -O1 -w $(NC_DEFS) -D _DEFAULT_SOURCE -D _XOPEN_SOURCE=600 $(NC_INC)
NC_SRCS   := $(NC_BASE:%=$(NC)/ncurses/base/%.c) $(NC_TTY:%=$(NC)/ncurses/tty/%.c) \
             $(NC_TINFO:%=$(NC)/ncurses/tinfo/%.c) $(NC_TRACE:%=$(NC)/ncurses/trace/%.c) $(NC_GEN:%=$(NC)/c4/ncurses/%.c)
.ncurses/host/libncurses.a: $(NC_SRCS) $(NC_HDRS)
	@rm -rf .ncurses/host/o && mkdir -p .ncurses/host/o
	@for f in $(NC_SRCS); do $(NC_HOSTCC) -D BUILDING_NCURSES -c $$f -o .ncurses/host/o/$$(basename $$f .c).o || exit 1; done
	rm -f $@ && ar rcs $@ .ncurses/host/o/*.o
.ncurses/host/%: $(NC)/test/%.c .ncurses/host/libncurses.a $(wildcard $(NC)/test/*.h)
	$(NC_HOSTCC) -I $(NC)/test -o $@ $< $(if $(filter background,$*),$(NC)/test/dump_window.c) .ncurses/host/libncurses.a -lm
ncurses-host: $(NC_TESTS:%=.ncurses/host/%)
PHONY += ncurses-host

# The terminfo database, /usr/share/terminfo on the disk: compiled by the host's
# tic from C4IX's own entries (src/c4ix/terminfo/c4ix.ti, in c4: c4ix and
# c4ix-256color) and, from this
# ncurses's misc/terminfo.src, the entries a login is likely to bring in TERM
NC_TERMS  := ansi dumb linux putty putty-256color screen screen-256color tmux tmux-256color \
             vt100 vt102 vt220 xterm xterm-256color xterm-color
NC_COMMA  := ,
NC_SP     := $(NC_COMMA:,=) $(NC_COMMA:,=)
# A narrow libncurses reads 4096 bytes of an entry at most (tic.h's
# MAX_ENTRY_SIZE1; 32768 needs ncursesw's extended colours), and a wide host
# tic writes xterm's with its extended capabilities (-x) past that: one that
# comes out larger is compiled again without them, its standard ones only.
.ncurses/terminfo/c/c4ix: src/c4ix/terminfo/c4ix.ti $(NC)/misc/terminfo.src $(NC)/c4.mk
	rm -rf .ncurses/terminfo && mkdir -p .ncurses/terminfo
	tic -x -o .ncurses/terminfo -e $(subst $(NC_SP),$(NC_COMMA),$(strip $(NC_TERMS))) $(NC)/misc/terminfo.src
	tic -x -o .ncurses/terminfo src/c4ix/terminfo/c4ix.ti
	@for t in c4ix c4ix-256color $(NC_TERMS); do f=$$(ls .ncurses/terminfo/*/$$t); \
	    if [ $$(stat -c %s $$f) -gt 4096 ]; then \
	        echo "ncurses: $$t is $$(stat -c %s $$f) bytes with -x, more than libncurses reads: without its extended capabilities"; \
	        tic -o .ncurses/terminfo -e $$t $(NC)/misc/terminfo.src || exit 1; \
	        [ $$(stat -c %s $$f) -le 4096 ] || { echo "ncurses: $$t is still too large"; exit 1; }; fi; done
ncurses-terminfo: .ncurses/terminfo/c/c4ix
PORT_OBJS += ncurses-terminfo
PHONY += ncurses-terminfo
# c4pc's 64-bit disk (src/c4pc/disk64.sh) compiles the units again and takes
# the same terminfo: what it needs from here
.c4pc/disk64.tar: .ncurses/terminfo/c/c4ix $(NC)/c4/units.txt $(NC_SRCS) $(NC)/c4/tests/nctest.c $(NC)/c4-images.sh \
                  $(NC_TESTS:%=$(NC)/test/%.c) $(NC)/test/dump_window.c

# test-ncurses: c4/tests/test-ncurses.mjs (c4/tests/README.md)
test-ncurses: ncurses-host ncurses-terminfo c4bb-images c4pc-host c4pc-host64w .c4pc/disk64.tar
	node $(NC)/c4/tests/test-ncurses.mjs
PORT_TESTS += test-ncurses
PHONY += test-ncurses
