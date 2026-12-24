# Intermediate 2: forward kinematics. You give the angles, the maths gives the place.
from math import sin, cos, radians, dist

T1 = 30                  # θ1 base       (degrees)
T2 = -20                 # θ2 shoulder
T3 = 25                  # θ3 elbow
T4 = 30                  # θ4 wrist bend
T5 = 0                   # θ5 wrist twist

# The robot's body: lengths in cm, and each part's direction from "straight up" at 0°
R0, Z0 = 3.04, 11.66                    # where the shoulder is
L1, L2, L3 = 11.60, 13.50, 15.94        # upper arm, forearm, hand
A1, A2, A3 = 13.97, 87.79, 92.84

# 1. Orientation: angles in a plane simply add up
alpha = T5                              # roll:  the twist
beta = T2 + T3 + T4                     # pitch: how far the hand points down
gamma = -T1                             # yaw:   the base motor counts clockwise, maths doesn't
print(f"α = θ5 = {alpha}°     β = θ2 + θ3 + θ4 = {beta}°     γ = -θ1 = {gamma}°")

# 2. The side view: three arrows, one after the other
a1, a2, a3 = radians(T2 + A1), radians(T2 + T3 + A2), radians(beta + A3)
r = R0 + L1 * sin(a1) + L2 * sin(a2) + L3 * sin(a3)     # how far out
z = Z0 + L1 * cos(a1) + L2 * cos(a2) + L3 * cos(a3)     # how high
print(f"r = {R0} + {L1 * sin(a1):.2f} + {L2 * sin(a2):.2f} + {L3 * sin(a3):.2f} = {r:.2f} cm")
print(f"z = {Z0} + {L1 * cos(a1):.2f} + {L2 * cos(a2):.2f} + {L3 * cos(a3):.2f} = {z:.2f} cm")

# 3. The top view: turn r by γ
x, y = r * cos(radians(gamma)), r * sin(radians(gamma))
print(f"x = r·cos γ = {x:.2f} cm     y = r·sin γ = {y:.2f} cm")

if z < 1.5:
    raise RobotError(f"Your maths says z = {z:.1f} cm. That is in the table! Make θ2, θ3 or θ4 smaller.")
balls([(x, y, z)], ["next"])
print("The yellow ball is your answer. Does the robot agree?")
arm.move(base=T1, shoulder=T2, elbow=T3, wrist=T4, twist=T5, seconds=2.5)
place = fk(arm.read())
error = dist(place, (x, y, z))
balls([(x, y, z)], ["hit" if error < 1 else "miss"])
print(f"The robot is at ({place[0]:.2f}, {place[1]:.2f}, {place[2]:.2f}): {error:.2f} cm from your answer")
