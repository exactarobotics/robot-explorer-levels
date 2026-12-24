# Intermediate 8: the idea of ROS 2 in plain Python. Three nodes talk through topics.
# (Real ROS 2 code uses the rclpy library, but the words are the same.)
import math

MOVE = "wave"            # wave, nod or look
RATE = 4                 # messages per second
SECONDS = 6

topics = {"/command": [], "/joint_goal": [], "/joint_states": []}      # the notice boards
sent = {name: 0 for name in topics}


def publish(topic, message):
    topics[topic].append(message)
    sent[topic] += 1


def take(topic):
    """The newest message on a topic, or None."""
    return topics[topic].pop() if topics[topic] else None


def brain_node(t):
    """Subscribes to /command and publishes to /joint_goal."""
    global move
    move = take("/command") or move
    swing = math.sin(2 * math.pi * t / 2)
    publish("/joint_goal", {"wave": {"base": 0, "wrist": -30 + 35 * swing},
                            "nod": {"base": 0, "wrist": 20 + 25 * swing},
                            "look": {"base": 45 * swing, "wrist": 0}}[move])


def arm_node():
    """Subscribes to /joint_goal, moves the robot, publishes to /joint_states."""
    goal = take("/joint_goal")
    if goal:
        arm.move(seconds=1 / RATE, smooth=False, **goal)
        publish("/joint_states", arm.read())


def screen_node(t):
    """Subscribes to /joint_states. It never needs to know who sent them."""
    state = take("/joint_states")
    if state:
        print(f"{t:4.1f} s  /joint_states  base {state['base']:+4.0f}°  wrist {state['wrist']:+4.0f}°")


arm.move(base=0, shoulder=-25, elbow=10, wrist=0, twist=0, gripper=20, seconds=1.5)
move = "wave"
publish("/command", MOVE)              # you are a node too!
for k in range(SECONDS * RATE):        # "spin": keep every node busy
    brain_node(k / RATE)
    arm_node()
    if k % RATE == 0:
        screen_node(k / RATE)
print("\nMessages on each topic:")
for name, n in sent.items():
    print(f"  {name:14} {n}")
