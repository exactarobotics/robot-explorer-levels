# Mission 5: inverse kinematics with your own triangle maths.
import math

L1 = LINKS[0]
L2 = LINKS[1] + LINKS[2]       # the wrist stays straight, so this is one long link


def my_ik(x, y):
    d2 = x * x + y * y                                     # Pythagoras
    c = (d2 - L1 * L1 - L2 * L2) / (2 * L1 * L2)           # law of cosines
    if abs(c) > 1:
        return None                                        # the triangle can't close
    elbow = math.acos(c)
    base = math.atan2(y, x) - math.atan2(L2 * math.sin(elbow), L1 + L2 * math.cos(elbow))
    return math.degrees(base), math.degrees(elbow)


for x, y in [(0, 25), (-15, 15), (10, 22), (25, 25)]:
    dot(x, y, "orange")
    answer = my_ik(x, y)
    if answer is None:
        print(f"({x}, {y}): out of reach ✋")
        continue
    base, elbow = answer
    arm.move(base=base, elbow=elbow, wrist=0, seconds=1.2)
    print(f"({x}, {y}): base {base:.0f}°, elbow {elbow:.0f}°")
    sleep(0.5)
