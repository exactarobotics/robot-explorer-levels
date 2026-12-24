# Basic 2: draw in the air. You choose the shape, ik() finds the angles.
import math

SHAPE = "heart"          # heart, star, circle, square, triangle or infinity
SIZE = 6                 # cm from the middle to the edge
SECONDS = 8
X, HEIGHT = 25, 19       # the drawing is on an invisible wall 25 cm in front


def corners(count, turn=1):
    """The corners of a figure with straight sides."""
    a = [2 * math.pi * (k * turn % count) / count for k in range(count + 1)]
    return [(math.sin(v), math.cos(v)) for v in a]


CORNERS = {
    "star": corners(5, turn=2),
    "triangle": corners(3),
    "square": [(-0.8, 0.8), (0.8, 0.8), (0.8, -0.8), (-0.8, -0.8), (-0.8, 0.8)],
}


def shape(s):
    """The point (left, up) for s from 0 to 1, about 1 unit in size."""
    a = 2 * math.pi * s
    if SHAPE in CORNERS:
        points = CORNERS[SHAPE]
        k = min(int(s * (len(points) - 1)), len(points) - 2)
        part = s * (len(points) - 1) - k
        (x0, y0), (x1, y1) = points[k], points[k + 1]
        return x0 + (x1 - x0) * part, y0 + (y1 - y0) * part
    if SHAPE == "heart":
        return (math.sin(a) ** 3,
                (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16)
    if SHAPE == "infinity":
        return math.sin(a), math.sin(2 * a) / 2
    return math.sin(a), math.cos(a)


def path(t):
    left, up = shape(min(1, t / SECONDS))
    return ik(X, SIZE * left, HEIGHT + SIZE * up)


arm.move(**path(0), gripper=0, seconds=1.5)
pen("rainbow")
arm.follow(path, SECONDS)
pen("off")
print(f"A {SHAPE}, {2 * SIZE} cm wide, and nobody chose a single joint angle.")
