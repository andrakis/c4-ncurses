# c4-images.sh c4ix|c4ix64 -- ncurses's part of c4's build-images.sh (c4ix) and
# of c4pc's src/c4pc/disk64.sh (c4ix64), which source it from c4's root
# (ports/README.md in c4). Only C4IX has it.
#  - The terminfo database, compiled by the host's tic (c4.mk's ncurses-terminfo),
#    each entry a file of the disk, c4ix-ncurses-ti-NAME, which c4ix.vfs.txt
#    puts at /usr/share/terminfo/N/NAME.
#  - libncurses, shared, linked here against libc: /lib/libncurses.c4s
#    (c4ix-ncurses-libncurses.c4s), kept beside libc ($PB/lib, and the 64-bit
#    disk's $T/lib) under its own name, which c4rlink records in what links
#    with it (-l $PB/lib/libncurses.c4s -l $PB/lib/libc.c4s). The static
#    libncurses.c4l is beside it.
#  - ncurses's test programs in one, nctest (c4/tests/nctest.c), as
#    c4ix-ncurses-nctest.c4r, which c4ix.vfs.txt names in /usr/lib/ncurses/test.
#  - At 64 bits, libncurses twice (plan-lp64 L8a), as libc is (c4's
#    src/c4ix/libc/README.md, "Two copies"): ILP64, as above, and LP64 (c4lc
#    -mlp64, a 4-byte int), $T/lib/lp64/libncurses.c4s and .c4l, against
#    /lib/lp64/libc.c4s. The shared one is c4ix-lp64-libncurses.c4s, which
#    disk64.sh puts at /lib/lp64/libncurses.c4s, what an LP64 program linked
#    with it loads. PORTS_LP64=1 builds nctest LP64, against the LP64 copies.
NC_TERMINFO () {
    rm -f "$1"/c4ix-ncurses-ti-*
    # the entries c4ix.vfs.txt names: not tic's links for their aliases
    # (vt100-am, nxterm), which nothing names
    for f in .ncurses/terminfo/*/*; do
        n=$(basename "$f")
        if grep -q ": c4ix-ncurses-ti-$n\$" ports/ncurses/c4ix.vfs.txt; then cp "$f" "$1/c4ix-ncurses-ti-$n"; fi
    done
}
case "$1" in
c4ix)
    # make's objects (c4.mk), and the libc kept from the last time C4IX was built
    rm -f $DISK/c4ix-ncurses-*.c4r $DISK/c4ix-ncurses-*.c4s
    if [ -f .ncurses/terminfo/c/c4ix ]; then
        say "ncurses's terminfo for C4IX"
        NC_TERMINFO $DISK
    fi
    if [ -f .ncurses/pic/lib_initscr.c4o ] && [ -f .ncurses/test/nctest.c4o ] && [ -f $PB/lib/libc.c4s ]; then
        say "linking libncurses (shared) and ncurses's tests (nctest) for C4IX"
        keep .ncurses/libncurses.c4l lib/libncurses.c4l
        ./c4rlink32 -r .ncurses/pic/*.c4o -l $PB/lib/libc.c4s -o $PB/lib/libncurses.c4s > /dev/null
        cp $PB/lib/libncurses.c4s $DISK/c4ix-ncurses-libncurses.c4s
        ./c4rlink32 .ncurses/test/*.c4o -l $PB/lib/libncurses.c4s -l $PB/lib/libc.c4s -o $DISK/c4ix-ncurses-nctest.c4r > /dev/null
    fi ;;
c4ix64)
    # the 64-bit disk compiles everything again, with lc64 ($LC), JOBS at once
    # (disk64.sh's par): the library's units, the tests' (each main renamed)
    say "ncurses, at 64 bits"
    NC=ports/ncurses
    NCF="-conforming -fno-builtin -c -D HAVE_CONFIG_H -D NDEBUG -I $NC/c4/ncurses -I $NC/ncurses -I $NC/c4/include -I $NC/include -I src/c4ix/libc/include"
    ncu () { sed -n "s/^$1: //p" $NC/c4/units.txt; }
    par "$NCF -D BUILDING_NCURSES" ncb_ $NC/ncurses/base $(ncu base)
    par "$NCF -D BUILDING_NCURSES" nct_ $NC/ncurses/tty $(ncu tty)
    par "$NCF -D BUILDING_NCURSES" nci_ $NC/ncurses/tinfo $(ncu tinfo)
    par "$NCF -D BUILDING_NCURSES" ncr_ $NC/ncurses/trace $(ncu trace)
    par "$NCF -D BUILDING_NCURSES" ncg_ $NC/c4/ncurses $(ncu gen)
    $LINK -r $T/ncb_*.c4o $T/nct_*.c4o $T/nci_*.c4o $T/ncr_*.c4o $T/ncg_*.c4o -o $T/lib/libncurses.c4l > /dev/null
    # ... and shared, as above
    NCP="$NCF -fpic -D __C4IX_SHLIB=1 -D BUILDING_NCURSES"
    par "$NCP" ncsb_ $NC/ncurses/base $(ncu base)
    par "$NCP" ncst_ $NC/ncurses/tty $(ncu tty)
    par "$NCP" ncsi_ $NC/ncurses/tinfo $(ncu tinfo)
    par "$NCP" ncsr_ $NC/ncurses/trace $(ncu trace)
    par "$NCP" ncsg_ $NC/c4/ncurses $(ncu gen)
    $LINK -r $T/ncsb_*.c4o $T/ncst_*.c4o $T/ncsi_*.c4o $T/ncsr_*.c4o $T/ncsg_*.c4o -l $T/lib/libc.c4s -o $T/lib/libncurses.c4s > /dev/null
    cp $T/lib/libncurses.c4s "$OUT/c4ix-ncurses-libncurses.c4s"
    # ... and LP64 (plan-lp64 L8a): the same compiles -mlp64, in $T/lp64,
    # the libraries in $T/lib/lp64 beside libc's LP64 copy
    say "ncurses, at 64 bits: the LP64 copy (-mlp64)"
    mkdir -p $T/lp64 $T/lib/lp64
    par "-mlp64 $NCF -D BUILDING_NCURSES" lp64/ncb_ $NC/ncurses/base $(ncu base)
    par "-mlp64 $NCF -D BUILDING_NCURSES" lp64/nct_ $NC/ncurses/tty $(ncu tty)
    par "-mlp64 $NCF -D BUILDING_NCURSES" lp64/nci_ $NC/ncurses/tinfo $(ncu tinfo)
    par "-mlp64 $NCF -D BUILDING_NCURSES" lp64/ncr_ $NC/ncurses/trace $(ncu trace)
    par "-mlp64 $NCF -D BUILDING_NCURSES" lp64/ncg_ $NC/c4/ncurses $(ncu gen)
    $LINK -r $T/lp64/ncb_*.c4o $T/lp64/nct_*.c4o $T/lp64/nci_*.c4o $T/lp64/ncr_*.c4o $T/lp64/ncg_*.c4o -o $T/lib/lp64/libncurses.c4l > /dev/null
    par "-mlp64 $NCP" lp64/ncsb_ $NC/ncurses/base $(ncu base)
    par "-mlp64 $NCP" lp64/ncst_ $NC/ncurses/tty $(ncu tty)
    par "-mlp64 $NCP" lp64/ncsi_ $NC/ncurses/tinfo $(ncu tinfo)
    par "-mlp64 $NCP" lp64/ncsr_ $NC/ncurses/trace $(ncu trace)
    par "-mlp64 $NCP" lp64/ncsg_ $NC/c4/ncurses $(ncu gen)
    $LINK -r $T/lp64/ncsb_*.c4o $T/lp64/ncst_*.c4o $T/lp64/ncsi_*.c4o $T/lp64/ncsr_*.c4o $T/lp64/ncsg_*.c4o -l $T/lib/lp64/libc.c4s -o $T/lib/lp64/libncurses.c4s > /dev/null
    cp $T/lib/lp64/libncurses.c4s "$OUT/c4ix-lp64-libncurses.c4s"
    # the tests, ILP64, or with PORTS_LP64=1 LP64 against the LP64 copies
    NTM= NTP=nctest_ NTL=$T/lib
    [ "${PORTS_LP64:-}" = 1 ] && { NTM=-mlp64 NTP=lp64/nctest_ NTL=$T/lib/lp64; say "ncurses's tests (nctest) LP64"; }
    for t in $(ncu tests); do
        par "$NTM $NCF -I $NC/test -D main=${t}_main" $NTP $NC/test $t
    done
    par "$NTM $NCF -I $NC/test" $NTP $NC/test dump_window
    par "$NTM $NCF" $NTP $NC/c4/tests nctest
    $LINK $T/${NTP}*.c4o -l $NTL/libncurses.c4s -l $NTL/libc.c4s -o "$OUT/c4ix-ncurses-nctest.c4r" > /dev/null
    NC_TERMINFO "$OUT" ;;
esac
