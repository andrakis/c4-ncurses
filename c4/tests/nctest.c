/*
 * nctest.c -- a few of ncurses's own test programs (test/), in one program for
 * C4IX: each was compiled with its main renamed NAME_main (c4.mk), and this
 * one runs the one it is named by. /usr/lib/ncurses/test/NAME is a link to it
 * for each (c4ix.vfs.txt), so "hanoi -X" there is test/hanoi.c's own main.
 * Run as nctest, its first argument names the program.
 *
 * One program and not nine: each would carry most of libncurses (c4rlink
 * keeps what initscr reaches, about 650 KB), and the disk would carry that
 * nine times.
 */
#include <stdio.h>
#include <string.h>

int demo_terminfo_main(int argc, char *argv[]);
int test_arrays_main(int argc, char *argv[]);
int hanoi_main(int argc, char *argv[]);
int knight_main(int argc, char *argv[]);
int testaddch_main(int argc, char *argv[]);
int background_main(int argc, char *argv[]);
int inserts_main(int argc, char *argv[]);
int lrtest_main(int argc, char *argv[]);
int firstlast_main(int argc, char *argv[]);

static struct prog {
    const char *name;
    int (*main)(int argc, char *argv[]);
} progs[] = {
    { "demo_terminfo", demo_terminfo_main },
    { "test_arrays", test_arrays_main },
    { "hanoi", hanoi_main },
    { "knight", knight_main },
    { "testaddch", testaddch_main },
    { "background", background_main },
    { "inserts", inserts_main },
    { "lrtest", lrtest_main },
    { "firstlast", firstlast_main },
};
#define NPROGS (int) (sizeof(progs) / sizeof(progs[0]))

static struct prog *named(const char *path)
{
    const char *base = strrchr(path, '/');
    int i;
    base = base ? base + 1 : path;
    for (i = 0; i < NPROGS; i++)
        if (strcmp(base, progs[i].name) == 0)
            return &progs[i];
    return 0;
}

int main(int argc, char *argv[])
{
    struct prog *p = named(argv[0]);
    int i;
    if (p)
        return p->main(argc, argv);
    if (argc > 1 && (p = named(argv[1])) != 0)
        return p->main(argc - 1, argv + 1);
    fprintf(stderr, "usage: nctest PROGRAM [ARG...], or run it as PROGRAM; the programs:\n");
    for (i = 0; i < NPROGS; i++)
        fprintf(stderr, "  %s\n", progs[i].name);
    return 2;
}
