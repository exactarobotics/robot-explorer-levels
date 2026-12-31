# Mission 4: which points can the robot reach? Try lots of random poses.
import random

TRIES = 400

found = []
for n in range(TRIES):
    pose = {
        "base": random.uniform(0, 180),
        "elbow": random.uniform(-135, 135),
        "wrist": random.uniform(-90, 90),
    }
    x, y = fk(pose)                    # where would the pen be?
    dot(x, y, "blue")
    found.append((math.hypot(x, y), pose))
found.sort(key=lambda f: f[0])         # the closest first


def visit(poses):
    """Go to the first pose that works. In some, the arm would hit itself or leave the mat."""
    for distance, pose in poses:
        try:
            arm.move(**pose, seconds=1.5)
            return distance
        except RobotError:
            pass                       # not this one: try the next
    raise RobotError("The arm can't go to any of these poses. Run the program again.")


near = visit(found)
print(f"The closest of {TRIES} poses: {near:.1f} cm from the base.")
sleep(0.8)
far = visit(reversed(found))
print(f"The furthest: {far:.1f} cm. The links together are {sum(LINKS)} cm.")
