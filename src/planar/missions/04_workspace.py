# Mission 4: which points can the robot reach? Try lots of random poses.
import random

TRIES = 400

far, near = 0, 100
for n in range(TRIES):
    pose = {
        "base": random.uniform(0, 180),
        "elbow": random.uniform(-135, 135),
        "wrist": random.uniform(-90, 90),
    }
    x, y = fk(pose)                    # where would the pen be?
    dot(x, y, "blue")
    distance = math.hypot(x, y)
    if distance > far:
        far, farthest = distance, pose
    if distance < near:
        near, nearest = distance, pose

print(f"The closest of {TRIES} poses: {near:.1f} cm from the base.")
arm.move(**nearest, seconds=1.5)
sleep(0.8)
print(f"The furthest: {far:.1f} cm. The links together are {sum(LINKS)} cm.")
arm.move(**farthest, seconds=1.5)
