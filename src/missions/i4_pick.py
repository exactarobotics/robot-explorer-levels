# Intermediate 4: pick and place, calculated. Change the place and every angle changes.
from math import sin, cos, acos, atan2, radians, degrees, hypot

OBJECT_X = 20            # cm forward
OBJECT_Y = 8             # cm to the left
TARGET_X = 18
TARGET_Y = -9

R0, Z0 = 3.04, 11.66
L1, L2, L3 = 11.60, 13.50, 15.94
A1, A2, A3 = 13.97, 87.79, 92.84
FINGER = 1.6             # the fixed finger stands this far in front of the cube's middle


def solve(x, y, z):
    """Inverse kinematics from mission 3, with the hand as steep as it can be."""
    for beta in range(90, 0, -2):
        hand = radians(beta + A3)
        u, v = hypot(x, y) - R0 - L3 * sin(hand), z - Z0 - L3 * cos(hand)
        c = (u * u + v * v - L1 * L1 - L2 * L2) / (2 * L1 * L2)
        if -1 <= c <= 1:
            e = acos(c)
            a1 = atan2(u, v) - atan2(L2 * sin(e), L1 + L2 * cos(e))
            t2, t3 = degrees(a1) - A1, degrees(e) + A1 - A2
            t4 = beta - t2 - t3
            if abs(t2) < 98 and abs(t3) < 94 and abs(t4) < 93:
                return beta, dict(base=-degrees(atan2(y, x)), shoulder=t2, elbow=t3, wrist=t4)
    raise RobotError(f"({x:.0f}, {y:.0f}, {z:.0f}) can't be reached")


def show(name, x, y, z):
    beta, q = solve(x, y, z)
    print(f"{name:13} r = {hypot(x, y):4.1f}  β = {beta:2}°   " + "  ".join(f"θ{i} = {v:6.1f}°" for i, v in enumerate(q.values(), 1)))
    return q


cube_at(OBJECT_X, OBJECT_Y)
target_at(TARGET_X, TARGET_Y)
if hypot(OBJECT_X - TARGET_X, OBJECT_Y - TARGET_Y) < 5:
    raise RobotError("The object is already on the target. Put them at least 5 cm apart.")


def beside(x, y):
    k = 1 - FINGER / hypot(x, y)
    return x * k, y * k


obj, target = beside(OBJECT_X, OBJECT_Y), beside(TARGET_X, TARGET_Y)
above = show("above object", *obj, 9)
down = show("at object", *obj, 1.4)
over = show("above target", *target, 9)
place = show("at target", *target, 1.6)

arm.move(**above, twist=0, gripper=70, seconds=1.8)
arm.move(**down, seconds=1.2)
arm.move(gripper=18, seconds=0.7)
arm.move(**above, seconds=1.0)
arm.move(**over, seconds=1.8)
arm.move(**place, seconds=1.2)
arm.move(gripper=70, seconds=0.5)
arm.move(**over, seconds=1.0)
print("Every angle came from your four numbers.")
