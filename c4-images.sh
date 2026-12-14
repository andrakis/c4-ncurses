# c4-images.sh c4ix|c4ix64 -- ncurses's part of c4's build-images.sh (c4ix) and
# of c4pc's src/c4pc/disk64.sh (c4ix64), which source it from c4's root
# (ports/README.md in c4). Only C4IX has it.
#  - The terminfo database, compiled by the host's tic (c4.mk's ncurses-terminfo),
#    each entry a file of the disk, c4ix-ncurses-ti-NAME, which c4ix.vfs.txt
#    puts at /usr/share/terminfo/N/NAME.
#  - libncurses, kept beside libc ($PB/lib/libncurses.c4l, and the 64-bit disk's
#    $T/lib) for the ports that link with it.
#  - ncurses's test programs in one, nctest (c4/tests/nctest.c), as
#    c4ix-ncurses-nctest.c4r, which c4ix.vfs.txt names in /usr/lib/ncurses/test.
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
    rm -f $DISK/c4ix-ncurses-*.c4r
    if [ -f .ncurses/terminfo/c/c4ix ]; then
        say "ncurses's terminfo for C4IX"
        NC_TERMINFO $DISK
    fi
    if [ -f .ncurses/libncurses.c4l ] && [ -f .ncurses/test/nctest.c4o ] && [ -f $PB/lib/libc.c4s ]; then
        say "linking ncurses's tests (nctest) for C4IX"
        keep .ncurses/libncurses.c4l lib/libncurses.c4l
        ./c4rlink32 .ncurses/test/*.c4o .ncurses/libncurses.c4l -l $PB/lib/libc.c4s -o $DISK/c4ix-ncurses-nctest.c4r > /dev/null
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
    for t in $(ncu tests); do
        par "$NCF -I $NC/test -D main=${t}_main" nctest_ $NC/test $t
    done
    par "$NCF -I $NC/test" nctest_ $NC/test dump_window
    par "$NCF" nctest_ $NC/c4/tests nctest
    $LINK $T/nctest_*.c4o $T/lib/libncurses.c4l -l $T/lib/libc.c4s -o "$OUT/c4ix-ncurses-nctest.c4r" > /dev/null
    NC_TERMINFO "$OUT" ;;
esac
