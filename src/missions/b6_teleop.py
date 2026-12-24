# Basic 6: teleoperation. You move the leader, the follower copies it.
import time

SECONDS = 30
SCALE = 1.0              # 0.5: the follower moves half as far as the leader
DELAY = 0.0              # seconds. Try 1.3: a radio signal's trip to the Moon


def target(angles):
    """What the follower should do for these leader angles."""
    return {j: v if j == "gripper" else v * SCALE for j, v in angles.items()}


leader.relax()
arm.move(seconds=2, **target(leader.read()))    # start in the same pose, slowly
countdown("Get ready to move the leader")
print("Move the leader. The follower copies it.")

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
    if t >= report:
        print(f"{t:4.0f} s   leader base {wish['base']:+4.0f}°   follower base {now['base']:+4.0f}°")
        report += 3
    sleep(0.02)

print(f"\n{len(gaps) / SECONDS:.0f} copies per second")
print(f"The follower was {sum(gaps) / len(gaps):.1f}° behind on average, {max(gaps):.0f}° at worst.")
