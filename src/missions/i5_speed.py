# Intermediate 5: how fast, and how quickly faster? The tip drives along a straight line.
from math import sqrt

SPEED = 8                # v: the top speed of the tip, in cm/s
ACCEL = 8                # a: how quickly it gets there, in cm/s²

START, LENGTH = 12, 24   # from y = 12 cm to y = -12 cm
X, Z = 22, 15

# 1. The plan: speed up, drive, slow down
t_up = SPEED / ACCEL                       # v = a·t   ->   t = v / a
s_up = ACCEL * t_up ** 2 / 2               # s = a·t² / 2
v_top = SPEED
if 2 * s_up > LENGTH:                      # the line is too short to get that fast
    v_top = sqrt(ACCEL * LENGTH)
    t_up, s_up = v_top / ACCEL, LENGTH / 2
    print(f"The line is too short for {SPEED} cm/s. The tip only gets to √(a·s) = {v_top:.1f} cm/s")
t_drive = (LENGTH - 2 * s_up) / v_top
total = 2 * t_up + t_drive
print(f"Speeding up:  t = v / a = {t_up:.2f} s, and s = a·t² / 2 = {s_up:.1f} cm")
print(f"Driving:      {t_drive:.2f} s at {v_top:.1f} cm/s.   Total: {total:.2f} s\n")


def way(t):
    """How far along the line (cm) at time t."""
    t = max(0, min(total, t))
    if t < t_up:
        return ACCEL * t ** 2 / 2
    if t < t_up + t_drive:
        return s_up + v_top * (t - t_up)
    return LENGTH - ACCEL * (total - t) ** 2 / 2


def angles(t):
    return ik(X, START - way(t), Z)


# 2. How fast must each joint turn? Look a moment earlier and a moment later.
D = 0.05
print("time   way    speed   joints turn at (degrees per second)")
print("  s     cm    cm/s     base  shoulder  elbow  wrist")
for k in range(9):
    t = total * k / 8
    v = (way(t + D) - way(t - D)) / (2 * D)
    a, b = angles(t - D), angles(t + D)
    w = [(b[j] - a[j]) / (2 * D) for j in ("base", "shoulder", "elbow", "wrist")]
    print(f"{t:4.1f}  {way(t):5.1f}  {v:5.1f}   {w[0]:+6.1f}   {w[1]:+6.1f} {w[2]:+6.1f} {w[3]:+6.1f}")

# 3. Drive it
balls([(X, START, Z), (X, START - LENGTH, Z)], names="AB")
arm.move(**angles(0), seconds=2)
pen("on")
arm.follow(angles, total)
pen("off")
print("\nThe tip had one speed. The joints all had different ones, and they kept changing.")
