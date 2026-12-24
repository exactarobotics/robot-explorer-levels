# Mission 8: teach the robot a way. You choose how many waypoints, show each one,
# and the robot drives through all of them.
COUNT = ask_number("How many waypoints?", 2, 8)
SECONDS = 1.2            # from one waypoint to the next

arm.relax()
way = []
for n in range(1, COUNT + 1):
    pose = arm.teach(f"Save waypoint {n} of {COUNT}")
    x, y = fk(pose)
    dot(x, y, "purple", str(n))
    way.append(pose)
    print(f"Waypoint {n}: x = {x:.1f}, y = {y:.1f}")

arm.hold()
countdown("Hands out!")
arm.move(**way[0], seconds=1.5)
pen("rainbow")
for pose in way[1:]:
    arm.move(**pose, seconds=SECONDS)
pen("up")
print(f"All {COUNT} waypoints done!")
