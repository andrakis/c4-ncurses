#!/usr/bin/env python3
# hostnc.py PROG DIR ROWS COLS STEPS.json OUT.json [ARG...] -- gcc's build of one of
# ncurses's test programs under a pty, the reference test-ncurses holds C4IX's to
# (README.md here). PROG runs in DIR with TERM=c4ix and TERMINFO from the
# environment (c4's .ncurses/terminfo, the database C4IX has), on a ROWS by COLS
# pty. STEPS.json is a list of steps, each {"keys": TEXT (latin-1), "quiet": S}.
# Before the first, and after each, its output is read until it has been quiet
# for S seconds (0.5 by default: a program that naps, as hanoi's moves do, wants
# more). OUT.json: {"out": everything it wrote (latin-1), "marks": how much of it
# there was after each step, "start": and before the first, "status": its exit
# status}. ARGs are its arguments.
import fcntl, json, os, pty, select, struct, sys, termios, time

prog, d, rows, cols, steps_f, out_f = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6]
args = sys.argv[7:]
steps = json.load(open(steps_f))
size = lambda r, c: struct.pack('HHHH', r, c, 0, 0)

pid, fd = pty.fork()
if pid == 0:
    fcntl.ioctl(0, termios.TIOCSWINSZ, size(rows, cols))
    os.chdir(d)
    env = {k: v for k, v in os.environ.items() if k not in ('LINES', 'COLUMNS', 'NCURSES_NO_PADDING', 'ESCDELAY')}
    env.update(TERM='c4ix', HOME=d)
    os.execve(prog, [os.path.basename(prog)] + args, env)

out = bytearray()
def read(quiet=0.5, most=30.0):
    # until nothing has come for `quiet` seconds (or `most` have passed)
    end = time.time() + most
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], quiet)
        if not r:
            return True
        try:
            b = os.read(fd, 65536)
        except OSError:
            return False
        if not b:
            return False
        out.extend(b)
    return True

marks = []
read()
start = len(out)
for s in steps:
    b = s['keys'].encode('latin-1')
    for i in range(0, len(b), 8):
        os.write(fd, b[i:i + 8])
        time.sleep(0.01)
    read(s.get('quiet', 0.5))
    marks.append(len(out))
status = None
for _ in range(200):
    p, st = os.waitpid(pid, os.WNOHANG)
    if p:
        status = os.waitstatus_to_exitcode(st)
        break
    read(0.05, 0.2)
if status is None:
    os.kill(pid, 9)
    os.waitpid(pid, 0)
json.dump({'out': out.decode('latin-1'), 'marks': marks, 'start': start, 'status': status}, open(out_f, 'w'))
