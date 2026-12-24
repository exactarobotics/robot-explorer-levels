# Intermediate 11: imitation learning. Show the same action several times, then the robot does it alone.
import math

DEMOS = 10               # how often you show it
SECONDS = 4              # for each time
NEAREST = 8              # how many memories it mixes

# 1. DATA: what you saw (moment and angles) -> what you did next
memory = []
for n in range(DEMOS):
    demo = arm.record(SECONDS, f"Demonstration {n + 1} of {DEMOS}: same movement!")
    for (t, now), (_, later) in zip(demo, demo[6:]):
        memory.append((t / SECONDS, now, later))
print(f"The AI remembers {len(memory)} moments")

most = max(abs(later[j] - memory[0][1][j]) for _, _, later in memory for j in later)
if most < 5:
    print("I saw almost no movement. Run it again and move the arm while it records.")


# How different were your demonstrations? People never repeat exactly.
rows = len(memory) // DEMOS
spread = max(max(memory[d * rows + rows // 2][1][j] for d in range(DEMOS)) - min(memory[d * rows + rows // 2][1][j] for d in range(DEMOS)) for j in ("base", "shoulder", "elbow", "wrist"))
print(f"Halfway through, your demonstrations were up to {spread:.0f}° apart")


# 2. POLICY: find the most similar moments and mix what you did there
def policy(moment, now):
    def difference(m):
        return (120 * (m[0] - moment)) ** 2 + sum((m[1][j] - now[j]) ** 2 for j in now)

    best = sorted(memory, key=difference)[:NEAREST]
    weights = [1 / (1 + math.sqrt(difference(m))) for m in best]
    return {j: sum(w * m[2][j] for w, m in zip(weights, best)) / sum(weights) for j in now}


# 3. ACT: it starts somewhere you never showed it
start = {j: v for j, v in memory[0][1].items()}
start["base"] += 15 if start["base"] < 60 else -15
arm.move(**start, seconds=1.5)
print("The AI is moving by itself, from a new starting point")

now = arm.read()
for i in range(SECONDS * 20):
    goal = policy(i / (SECONDS * 20), now)
    now = {j: now[j] + (goal[j] - now[j]) * 0.25 for j in now}
    arm.step(**now)
    sleep(0.04)
print("It found its way back to your action. That is imitation learning.")
