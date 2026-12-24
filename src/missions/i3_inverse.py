# Intermediate 3: inverse kinematics. You give the place, the maths gives the angles.
from math import sin, cos, acos, atan2, radians, degrees, hypot, dist

X = 22                   # cm forward
Y = 8                    # cm to the left
Z = 12                   # cm up
BETA = 45                # β: how far the hand points down (0 = level, 90 = straight down)

R0, Z0 = 3.04, 11.66
L1, L2, L3 = 11.60, 13.50, 15.94
A1, A2, A3 = 13.97, 87.79, 92.84

# 1. The top view gives the base
t1 = -degrees(atan2(Y, X))
r = hypot(X, Y)
print(f"1. r = √(x² + y²) = {r:.2f} cm     θ1 = -atan2(y, x) = {t1:.1f}°")

# 2. Take the hand away. What is left is a triangle: shoulder, elbow, wrist
hand = radians(BETA + A3)
u = r - R0 - L3 * sin(hand)
v = Z - Z0 - L3 * cos(hand)
d = hypot(u, v)
print(f"2. The wrist is {d:.2f} cm from the shoulder. The two parts are {L1} and {L2} cm long")

# 3. The law of cosines gives the angle between them
c = (d ** 2 - L1 ** 2 - L2 ** 2) / (2 * L1 * L2)
if not -1 <= c <= 1:
    raise RobotError(f"cos ε = {c:.2f}, but a cosine is never outside -1 to 1. There is no such triangle: this place can't be reached with β = {BETA}°.")
e = acos(c)
print(f"3. cos ε = (d² - L1² - L2²) / (2·L1·L2) = {c:.3f}     ε = {degrees(e):.1f}°")

# 4. From the triangle to the motors
a1 = atan2(u, v) - atan2(L2 * sin(e), L1 + L2 * cos(e))
t2 = degrees(a1) - A1
t3 = degrees(a1 + e) - A2 - t2
t4 = BETA - t2 - t3
print(f"4. θ2 = {t2:.1f}°     θ3 = {t3:.1f}°     θ4 = β - θ2 - θ3 = {t4:.1f}°")

for name, value, most in (("θ1", t1, 110), ("θ2", t2, 100), ("θ3", t3, 96), ("θ4", t4, 95)):
    if abs(value) > most:
        raise RobotError(f"The maths has an answer, but {name} = {value:.0f}° and that joint stops at {most}°. So this place can't be reached with β = {BETA}°.")

balls([(X, Y, Z)], ["next"])
arm.move(base=t1, shoulder=t2, elbow=t3, wrist=t4, twist=0, seconds=2.5)
place = fk(arm.read())
error = dist(place, (X, Y, Z))
balls([(X, Y, Z)], ["hit" if error < 1 else "miss"])
print(f"The tip is {error:.2f} cm from the place you asked for")
