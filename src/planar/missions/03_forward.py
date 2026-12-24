# Mission 3: write forward kinematics yourself and compare it with the robot.
import math

L1, L2, L3 = LINKS       # the three link lengths, in cm


def my_fk(base, elbow, wrist):
    a1 = math.radians(base)
    a2 = a1 + math.radians(elbow)      # the turns add up
    a3 = a2 + math.radians(wrist)
    x = L1 * math.cos(a1) + L2 * math.cos(a2) + L3 * math.cos(a3)
    y = L1 * math.sin(a1) + L2 * math.sin(a2) + L3 * math.sin(a3)
    return x, y


for pose in [(90, 0, 0), (60, 45, 20), (120, -70, -30), (45, 90, 0)]:
    x, y = my_fk(*pose)
    dot(x, y, "green")                 # my prediction first...
    arm.move(base=pose[0], elbow=pose[1], wrist=pose[2], seconds=1.2)
    rx, ry = fk(arm.read())            # ...then the robot goes there
    away = math.dist((x, y), (rx, ry))
    print(f"{pose}: my answer ({x:.1f}, {y:.1f}), {away:.2f} cm away", "✅" if away < 1 else "❌")
    sleep(0.4)
