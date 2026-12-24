# Mission 2: a map of stars. You have distances and angles, the mat wants x and y.
import math

STARS = [            # (distance in cm, angle in degrees)
    (24, 60), (24, 75), (20, 90), (24, 105), (24, 120),
    (17, 110), (14, 90), (17, 70),
]


def to_xy(r, angle):
    a = math.radians(angle)
    return r * math.cos(a), r * math.sin(a)


for r, angle in STARS:
    x, y = to_xy(r, angle)
    print(f"{r} cm at {angle:3}°  →  x = {x:5.1f}, y = {y:4.1f}")
    arm.go_to(x, y, seconds=0.6)
    dot(x, y, "orange")
    sleep(0.1)

print("Which shape do you see?")
