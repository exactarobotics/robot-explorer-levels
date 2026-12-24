# Intermediate 9: teleoperation through two cameras. One looks at the table, one rides on the wrist.
# Pick up the cube and put it on the target without looking at the robot itself.
import time

SECONDS = 90
CUBE_X = 20
CUBE_Y = 7
SCALE = 1.0              # 0.5: the follower moves half as far as the leader
DELAY = 0.0              # seconds of lag, like a slow video call


def target(angles):
    """What the follower should do for these leader angles."""
    return {j: v if j == "gripper" else v * SCALE for j, v in angles.items()}


cube_at(CUBE_X, CUBE_Y)
leader.relax()
arm.move(seconds=2, **target(leader.read()))    # start in the same pose, slowly
countdown("Get ready to move the leader")
print("Watch the two camera pictures. The wrist camera helps you to aim.")

waiting, gaps, report = [], [], 0
start = time.perf_counter()
while (t := time.perf_counter() - start) < SECONDS:
    waiting.append((t, target(leader.read())))
    while len(waiting) > 1 and waiting[1][0] <= t - DELAY:
        waiting.pop(0)                          # old enough: the next one is due
    goal = waiting[0][1]
    arm.track(**goal)

    now, wish = arm.read(), waiting[-1][1]      # where it is, where you want it
    gaps.append(max(abs(now[j] - wish[j]) for j in now if j != "gripper"))
    if cube_home():
        print(f"\nDelivered in {t:.0f} seconds!")
        break
    if t >= report:
        print(f"{t:4.0f} s   leader base {wish['base']:+4.0f}°   follower base {now['base']:+4.0f}°")
        report += 3
    sleep(0.02)

print(f"The follower was {sum(gaps) / len(gaps):.1f}° behind on average, {max(gaps):.0f}° at worst.")
