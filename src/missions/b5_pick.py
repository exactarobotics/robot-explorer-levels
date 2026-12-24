# Basic 5: a real robot job. Pick up the cube and put it on the blue target.
# With a real arm: put a small cube (about 2.5 cm) at the same place.
import math

CUBE_X = 18              # cm in front of the base motor
CUBE_Y = 9               # cm to the arm's left
TARGET = (18, -9)
SAFE = 10                # cm: fly this high
FINGER = 1.6             # cm: the tip is the finger that doesn't move


def beside(x, y):
    """The place for that finger: next to the cube, on the side of the base."""
    k = 1 - FINGER / math.hypot(x, y)
    return x * k, y * k


cube_at(CUBE_X, CUBE_Y)
cube, target = beside(CUBE_X, CUBE_Y), beside(*TARGET)
print("1. above the cube, fingertips open")
arm.go_to(*cube, SAFE, tilt=90, gripper=70, twist=0, seconds=1.6)
print("2. down")
arm.go_to(*cube, 1.4, tilt=90, seconds=1.2)
print("3. close")
arm.move(gripper=18, seconds=0.7)      # lower squeezes harder
print("4. up")
arm.go_to(*cube, SAFE, seconds=1.0)
print("5. across")
arm.go_to(*target, SAFE, seconds=1.6)
print("6. down and let go")
arm.go_to(*target, 1.6, tilt=90, seconds=1.2)
arm.move(gripper=70, seconds=0.5)
print("7. away")
arm.go_to(*target, SAFE, seconds=1.0)
