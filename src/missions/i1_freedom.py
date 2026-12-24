# Intermediate 1: how many joints does it take to draw a line, a surface, a space?
import math

FREE = 2                 # how many joints may move, starting at the base
SECONDS = 12

JOINTS_IN_ORDER = ["base", "shoulder", "elbow", "wrist"]
MIDDLE = {"base": 0, "shoulder": -28, "elbow": 5, "wrist": 5}
SWING = {"base": 55, "shoulder": 24, "elbow": 24, "wrist": 32}     # degrees to each side
RHYTHM = {"base": 1, "shoulder": 7, "elbow": 11, "wrist": 17}      # swings during the run

free = JOINTS_IN_ORDER[:FREE]
print(f"Free: {', '.join(free)}. All other joints are frozen.")


def path(t):
    turn = 2 * math.pi * t / SECONDS
    return {j: MIDDLE[j] + (SWING[j] * math.sin(RHYTHM[j] * turn) if j in free else 0) for j in MIDDLE}


places = []


def noted(t):
    angles = path(t)
    places.append(fk(angles))
    return angles


arm.move(**path(0), twist=0, gripper=0, seconds=1.5)
pen("rainbow")
arm.follow(noted, SECONDS)
pen("off")

for name, values in zip(("x (forward)", "y (left)   ", "z (up)     "), zip(*places)):
    print(f"{name}: from {min(values):6.1f} to {max(values):6.1f} cm")
print({1: "1 joint: the tip stays on ONE CURVE.",
       2: "2 joints: the tip covers a SURFACE, like a curved sheet.",
       3: "3 joints: the tip fills a SPACE. It can reach any point inside.",
       4: "4 joints: still a space, but now it can also choose its TILT there."}[FREE])
