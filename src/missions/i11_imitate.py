# Intermediate 11: imitation learning. You move the leader and show the same action several times.
# Then the follower does it alone.
import math
import time

DEMOS = 10               # how often you show it
SECONDS = 15             # for each time
NEAREST = 8              # how many memories it mixes
CUBE_X = 20
CUBE_Y = 7

# 1. DATA: you move the leader, the follower copies it, and the program writes down what the follower does
demos = []
for n in range(DEMOS):
    leader.back()                               # both arms go back to the start
    cube_at(CUBE_X, CUBE_Y)                     # and so does the cube
    demos.append(arm.record(SECONDS, f"Demonstration {n + 1} of {DEMOS}"))

# what you saw (moment and angles) -> what you did next, about 100 moments from each demonstration
ahead = max(1, round(0.25 * len(demos[0]) / SECONDS))   # so many readings are about 0.25 seconds
look = demos[0][ahead][0] - demos[0][0][0]
memory = []
for demo in demos:
    pairs = list(zip(demo, demo[ahead:]))
    for (t, now), (_, later) in pairs[::math.ceil(len(pairs) / 100)]:
        memory.append((t / SECONDS, now, later))
print(f"The AI remembers {len(memory)} moments")

most = max(abs(later[j] - memory[0][1][j]) for _, _, later in memory for j in later)
if most < 5:
    print("I saw almost no movement. Run it again and move the leader while it records.")

# How different were your demonstrations? People never repeat exactly.
halfway = [demo[len(demo) // 2][1] for demo in demos]
spread = max(max(q[j] for q in halfway) - min(q[j] for q in halfway) for j in ("base", "shoulder", "elbow", "wrist"))
print(f"Halfway through, your demonstrations were up to {spread:.0f}° apart")


# 2. POLICY: find the most similar moments and mix what you did there
# It learns from the joint angles. Bigger AIs also learn from the two camera pictures.
def policy(moment, now):
    def difference(m):
        return (120 * (m[0] - moment)) ** 2 + sum((m[1][j] - now[j]) ** 2 for j in now)

    best = sorted(memory, key=difference)[:NEAREST]
    weights = [1 / (1 + math.sqrt(difference(m))) for m in best]
    return {j: sum(w * m[2][j] for w, m in zip(weights, best)) / sum(weights) for j in now}


# 3. ACT: it starts somewhere you never showed it
begin = dict(demos[0][0][1])
begin["base"] += 15 if begin["base"] < 60 else -15
arm.move_over(**begin)
cube_at(CUBE_X, CUBE_Y)
print("The AI is moving by itself, from a new starting point")

now = arm.read()
start = last = time.perf_counter()
while (t := time.perf_counter() - start) < SECONDS:
    goal = policy(t / SECONDS, now)
    part = min(1, (start + t - last) / look)    # how far towards it in this small step
    last = start + t
    now = {j: now[j] + (goal[j] - now[j]) * part for j in now}
    arm.track(**now)
    sleep(0.03)
print("It found its way back to your action. That is imitation learning.")
if cube_home():
    print("And the cube is on the target. It learned the whole job!")
