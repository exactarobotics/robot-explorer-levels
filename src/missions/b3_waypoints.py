# Basic 3: teach the robot. You show it the places, it remembers and repeats.
COUNT = 3                # how many waypoints
SECONDS = 1.5            # from one waypoint to the next
ROUNDS = 1

NAMES = "ABCDEFGHIJ"

# 1. TEACH: move the arm, press the button, and so on
arm.relax()
waypoints, places = [], []
for n in range(COUNT):
    angles = arm.teach(f"Save point {NAMES[n]} ({n + 1} of {COUNT})")
    waypoints.append(angles)
    places.append(fk(angles))
    balls(places, names=NAMES[:n + 1])
    x, y, z = places[-1]
    print(f"Point {NAMES[n]}: {x:5.1f} forward {y:+6.1f} left {z:5.1f} up (cm)")
arm.hold()
countdown("Hands off! The robot moves next")

# 2. REPEAT: the robot goes from point to point and draws its path
for r in range(ROUNDS):
    print("Back to point A, the way we came")
    for angles in reversed(waypoints[:-1]):
        arm.move(seconds=SECONDS, **angles)

    pen("on")
    for n, angles in enumerate(waypoints):
        balls(places, ["hit" if k < n else "next" if k == n else "idle" for k in range(COUNT)], NAMES[:COUNT])
        arm.move(seconds=SECONDS, **angles)
        print(f"  reached point {NAMES[n]}")
        sleep(0.3)
    balls(places, ["hit"] * COUNT, NAMES[:COUNT])
    pen("off")
print("The robot learned your route!")
