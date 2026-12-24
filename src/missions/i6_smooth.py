# Intermediate 6: the same trip with three speed profiles. Which one would you trust with a full cup?
PROFILE = "smooth"       # constant, ramp or smooth
SECONDS = 2.0            # for one trip
ANGLE = 60               # degrees the base turns


def way(s):
    """The part of the way that is done when part s (0 to 1) of the time is over."""
    if PROFILE == "constant":
        return s
    if PROFILE == "ramp":                  # speed up for a quarter, drive, slow down for a quarter
        if s < 0.25:
            return s * s * 8 / 3
        if s > 0.75:
            return 1 - (1 - s) ** 2 * 8 / 3
        return 1 / 6 + (s - 0.25) * 4 / 3
    return 10 * s ** 3 - 15 * s ** 4 + 6 * s ** 5      # the "minimum jerk" curve


# Speed and acceleration, by comparing neighbours (that is what d/dt means)
N = 200
h = SECONDS / N
place = [ANGLE * way(max(0, min(1, k / N))) for k in range(-1, N + 2)]
speed = [(b - a) / h for a, b in zip(place, place[1:])]
accel = [(b - a) / h for a, b in zip(speed, speed[1:])]
print(f"{PROFILE}: {ANGLE}° in {SECONDS} s")
print(f"  top speed          {max(speed):6.0f} °/s")
if PROFILE == "constant":
    print("  top acceleration   endless! The speed jumps from 0 at once: a jolt")
else:
    print(f"  top acceleration   {max(accel):6.0f} °/s²")

raised = dict(shoulder=-20, elbow=10, wrist=10, twist=0, gripper=20)
arm.move(base=-ANGLE / 2, **raised, seconds=1.5)
sleep(0.5)
for start, sign in ((-ANGLE / 2, 1), (ANGLE / 2, -1)):
    def path(t):
        return {"base": start + sign * ANGLE * way(min(1, t / SECONDS))}

    arm.follow(path, SECONDS)
    sleep(0.5)
print("Look at the Base graph on the left: can you see the corners?")
