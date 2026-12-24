# Intermediate 10: find the blue cube with a camera and go to it. Nobody tells the program where it is.
# With a real arm the picture still comes from the on-screen camera, so put a real cube at the same place.
from math import dist
import random

PLACE = "surprise"       # left, middle, right or surprise
HOW_BLUE = 60            # a pixel counts if its blue is this much more than its red
STOP = 5                 # cm: how far above the cube to stop

spots = {"left": (20, 11), "middle": (23, 0), "right": (19, -11)}
spot = spots.get(PLACE) or (random.uniform(17, 26), random.uniform(-12, 12))
cube_at(*spot)

print("1. LOOK: move out of the picture, then take a photo")
arm.move(base=100, shoulder=-50, elbow=40, wrist=20, twist=0, gripper=60, seconds=2)
sleep(0.5)
picture = photo()

print("2. FIND: which pixels are blue?")
hits = [(column, row) for row, line in enumerate(picture) for column, (red, green, blue) in enumerate(line)
        if blue - red > HOW_BLUE]
for row in range(0, 60, 4):
    print("   " + "".join("■" if any((c, row + d) in hits for d in range(4) for c in (column, column + 1)) else "·" for column in range(0, 80, 2)))
if not hits:
    raise RobotError("No blue pixels. Choose a smaller HOW_BLUE.")
if len(hits) > 400:
    raise RobotError(f"{len(hits)} blue pixels? That can't be a small cube. Choose a bigger HOW_BLUE.")

column = sum(c for c, _ in hits) / len(hits) + 0.5     # the middle of the blue pixels
row = sum(r for _, r in hits) / len(hits) + 0.5
print(f"   {len(hits)} blue pixels, their middle is column {column:.1f}, row {row:.1f}")

print("3. CONVERT: from pixels to centimetres")
x = 35 - row / 2                                       # 2 pixels per cm, the top edge is at x = 35 cm
y = 20 - column / 2                                    # the left edge is at y = 20 cm
print(f"   x = 35 - {row:.1f} / 2 = {x:.1f} cm     y = 20 - {column:.1f} / 2 = {y:.1f} cm")
balls([(x, y, STOP)], ["next"])

print("4. APPROACH: go near it, don't touch it")
arm.go_to(x, y, STOP + 6, tilt=80, seconds=2)
arm.go_to(x, y, STOP, tilt=80, seconds=1.5)
balls([(x, y, STOP)], ["hit"])
print(f"\nThe cube was really at ({spot[0]:.1f}, {spot[1]:.1f}). The camera was {dist(spot, (x, y)):.1f} cm off.")
