# Mission 6: the same square twice. Which one has straight sides?
CORNERS = [(6, 16), (6, 26), (-6, 26), (-6, 16), (6, 16)]

arm.go_to(*CORNERS[0], seconds=1, elbow="left")

print("Red: only the corners are given. The joints turn, so the pen makes curves.")
pen("red")
for x, y in CORNERS[1:]:
    arm.go_to(x, y, seconds=1, elbow="left")
pen("up")

print("Green: line_to uses many small steps, with inverse kinematics for each.")
pen("green")
for x, y in CORNERS[1:]:
    arm.line_to(x, y, seconds=1, elbow="left")
pen("up")
