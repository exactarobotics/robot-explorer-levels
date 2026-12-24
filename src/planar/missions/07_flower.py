# Mission 7: draw with maths. A flower from one formula.
import math

PETALS = 5
SIZE = 6                 # cm
SECONDS = 10
MIDDLE = (0, 20)


def path(t):
    """The joint angles at the time t."""
    a = 2 * math.pi * min(1, t / SECONDS)
    r = SIZE * (0.65 + 0.35 * math.cos(PETALS * a))
    return ik(MIDDLE[0] + r * math.cos(a), MIDDLE[1] + r * math.sin(a), "left")


arm.move(**path(0), seconds=1)
pen("rainbow")
arm.follow(path, SECONDS)
pen("up")
print(f"A flower with {PETALS} petals, {2 * SIZE} cm wide.")
