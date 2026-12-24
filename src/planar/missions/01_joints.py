# Mission 1: move the three joints, one at a time and together.
arm.move(base=90, elbow=0, wrist=0, seconds=1)     # straight ahead
sleep(0.5)

print("Only the base turns: the whole arm swings.")
arm.move(base=130, seconds=1)
sleep(0.5)

print("Only the elbow: everything after it moves.")
arm.move(elbow=-60, seconds=1)
sleep(0.5)

print("Only the wrist: just the pen holder.")
arm.move(wrist=-45, seconds=1)
sleep(0.5)

print("All three at the same time!")
arm.move(base=45, elbow=60, wrist=45, seconds=2)
print("The pen is at", [round(v, 1) for v in fk(arm.read())], "cm.")
