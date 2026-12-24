# Intermediate 7: open loop or closed loop? The robot must turn its base to 60°.
# This program pretends that the motor is weak and that somebody bumps the arm.
import time

MODE = "closed"          # "open": never look. "closed": look and correct
GAIN = 3                 # K: how strongly it corrects a mistake
WEAK = 30                # % of every movement that gets lost
BUMP = 20                # degrees: how far somebody pushes it back
LATE = 0.15              # seconds: a measurement is always a little old
GOAL = 60

arm.move(base=0, shoulder=-20, elbow=10, wrist=10, twist=0, gripper=20, seconds=1.5)
print(f"{MODE} loop, goal {GOAL}°")
angle, bumped, report = 0.0, False, 0
measured = []
start = last = time.perf_counter()
while (t := time.perf_counter() - start) < 8:
    dt, last = t - (last - start), start + t

    if MODE == "open":
        speed = GOAL / 3 if t < 3 else 0       # "20°/s for 3 seconds must be 60°"
    else:
        measured.append((t, arm.read()["base"]))      # FEEDBACK: where am I really?
        while len(measured) > 1 and measured[1][0] <= t - LATE:
            measured.pop(0)
        error = GOAL - measured[0][1]
        speed = max(-60, min(60, GAIN * error))

    angle += speed * dt * (1 - WEAK / 100)
    if t > 5 and not bumped:
        bumped = True
        angle -= BUMP
        print(f"  {t:.1f} s   bump! Somebody pushed the arm {BUMP}° back")
    angle = max(-90, min(100, angle))
    arm.step(base=angle)
    if t >= report:
        print(f"  {t:.1f} s   {angle:5.1f}°   mistake {GOAL - angle:+5.1f}°")
        report += 1
    sleep(0.04)

left = abs(GOAL - angle)
print(f"\nAt the end it is {left:.1f}° away from the goal.")
print("It never looked, so it never knew." if MODE == "open" else "It kept looking and correcting." if left < 5 else "It looked, but this K doesn't settle. Try another one.")
