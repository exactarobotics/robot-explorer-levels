# Basic 4: the same points, three different paths between them.
import math

PATH = "wave"            # line, curve or wave
COUNT = 3                # how many waypoints
POINTS = "ready"         # "ready": points we prepared. "mine": you teach them
SPEED = 8                # cm per second

NAMES = "ABCDEFGHIJ"
BUMP = {"line": 0, "curve": 6, "wave": 3}[PATH]      # cm up (and down)


def ready(n):
    """Points on an arc in front of the robot."""
    a = math.radians(50 - 100 * n / (COUNT - 1))
    return 24 * math.cos(a), 24 * math.sin(a), 14 + 4 * (n % 2)


def between(p, q, s):
    """The place at part s (0 to 1) of the way from p to q."""
    x, y, z = [a + (b - a) * s for a, b in zip(p, q)]           # the straight line
    if PATH == "curve":
        z += BUMP * math.sin(math.pi * s)                       # one arch
    if PATH == "wave":
        z += BUMP * math.sin(4 * math.pi * s)                   # two full waves (sinusoidal)
    return x, y, z


places = []
if POINTS == "mine":
    arm.relax()
    for n in range(COUNT):
        places.append(fk(arm.teach(f"Save point {NAMES[n]} ({n + 1} of {COUNT})")))
        balls(places, names=NAMES[:n + 1])
    arm.hold()
    countdown("Hands off! The robot moves next")
else:
    places = [ready(n) for n in range(COUNT)]
balls(places, names=NAMES[:COUNT])

plan([between(p, q, k / 30) for p, q in zip(places, places[1:]) for k in range(31)])
arm.go_to(*places[0], seconds=2)
pen("on")
for n, (p, q) in enumerate(zip(places, places[1:])):
    steps = 60
    length = sum(math.dist(between(p, q, k / steps), between(p, q, (k + 1) / steps)) for k in range(steps))
    seconds = max(0.5, length / SPEED)

    def path(t):
        return ik(*between(p, q, min(1, t / seconds)))

    arm.follow(path, seconds)
    print(f"{NAMES[n]} to {NAMES[n + 1]}: {math.dist(p, q):4.1f} cm apart, {length:4.1f} cm travelled as a {PATH}")
pen("off")
print("The straight line is the shortest. When would you choose another one?")
