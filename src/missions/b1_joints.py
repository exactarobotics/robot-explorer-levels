# Basic 1: wake up the joints, one motor at a time.
JOINT = "base"           # base, shoulder, elbow, wrist, twist or gripper (the fingertip)
ANGLE = 40               # degrees to each side (the fingertip: how far it opens)
TIMES = 2

READY = {"base": 0, "shoulder": -30, "elbow": 0, "wrist": 0, "twist": 0, "gripper": 20}

arm.move(**READY, seconds=1.5)
print(f"Now only the {'fingertip' if JOINT == 'gripper' else JOINT} moves.")
for n in range(TIMES):
    if JOINT == "gripper":
        arm.move(gripper=min(100, 20 + ANGLE), seconds=0.8)
        arm.move(gripper=5, seconds=0.8)
    else:
        middle = READY[JOINT]
        arm.move(**{JOINT: middle + ANGLE}, seconds=1)
        arm.move(**{JOINT: middle - ANGLE}, seconds=1.5)
arm.move(**READY, seconds=1)
print("One joint, one motor. Now try another one!")
