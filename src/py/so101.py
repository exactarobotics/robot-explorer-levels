"""The robot's side of the missions. A mission writes plain Python such as

    arm.move(base=30, seconds=1)
    sleep(0.5)

and `run` below adds the waiting ("await") for it, so the page never freezes.
Works the same with the arm on the screen and with the real SO-101.
"""
import ast
import inspect
import math
import time

import bridge  # provided by worker.ts: sends a request to the page and waits for the answer

JOINTS = ("base", "shoulder", "elbow", "wrist", "twist", "gripper")


class RobotError(Exception):
    """The robot can't do that. The message says why."""


async def _call(name, *args):
    ok, value = await bridge.call(name, bridge.to_js(list(args)))
    if not ok:
        raise RobotError(value)
    return value


async def _value(x):
    return await x if inspect.isawaitable(x) else x


class Arm:
    """Angles are in degrees from the middle of each joint. The gripper is 0 (closed) to 100 (open)."""

    async def move(self, seconds=1.0, smooth=True, **joints):
        """Go to some angles. smooth=False moves at constant speed."""
        self._check(joints)
        await _call("move", joints, float(seconds), bool(smooth))

    async def step(self, **joints):
        """One small step of a movement you calculate yourself, many times a second."""
        self._check(joints)
        await _call("step", joints)

    async def track(self, **joints):
        """Like step, for copying a leader: near the table the arm waits instead of ending the program.
        Returns False while it waits."""
        self._check(joints)
        return await _call("track", joints)

    async def teach(self, text="Save this pose"):
        """Show a button and wait. You move the relaxed arm and press it. Returns the angles."""
        while not (angles := await _call("teach", str(text))):
            pass  # the page said why this pose can't be used: try another
        return angles

    async def follow(self, path, seconds):
        """Move along path(t), which gives a dictionary of angles for the time t.
        A real robot may only turn slowly. Where path is too fast for it, the whole trip takes longer."""
        slow = await self._slower(path, seconds)
        await self.move(1.2, **await _value(path(0.0)))
        start = time.perf_counter()
        while (t := (time.perf_counter() - start) / slow) < seconds:
            await self.step(**await _value(path(t)))
            await sleep(0.02)
        await self.move(0.2, **await _value(path(seconds)))

    async def _slower(self, path, seconds):
        """How many times longer a trip must take, so that no joint of a real robot turns too fast."""
        top = await _call("top_speed")
        if not top:
            return 1  # the robot on the screen
        way = [await _value(path(seconds * k / 60)) for k in range(61)]
        far = max(abs(b[j] - a[j]) for a, b in zip(way, way[1:]) for j in a if j in b)
        slow = max(1, 1.1 * far * 60 / seconds / top)
        if slow > 1.2:
            print(f"The real robot moves slowly, so this takes {slow:.1f} times as long.")
        return slow

    async def go_to(self, x, y, z, seconds=1.0, tilt=None, **joints):
        """Put the gripper tip at a point (cm): x forward, y left, z up. tilt=90 points the
        gripper straight down, or as near to it as the arm can."""
        await self.move(seconds, **{**await ik(x, y, z, tilt), **joints})

    async def move_over(self, seconds=1.5, **joints):
        """Like move, but the arm goes up first when it is low, so it doesn't sweep over the table."""
        x, y, z = await _call("fk", await self.read())
        for height in (14, 11, 8):
            if z >= height - 2:
                break
            try:
                await self.move(1.0, **await _call("ik", x, y, float(height), None))
                break
            except RobotError as e:
                if str(e) == "Stopped":
                    raise
        await self.move(seconds, **joints)

    async def read(self):
        """Where every joint is now."""
        return await _call("read")

    async def relax(self):
        """Motors off, so you can move the arm by hand."""
        await _call("relax")

    async def hold(self):
        """Motors on: stay exactly here."""
        await _call("hold")

    async def record(self, seconds, message=""):
        """Write down the arm's angles many times a second while you move it: a list of (time, angles).
        In a mission with a leader you move the leader and the arm copies it. Otherwise you move the relaxed arm."""
        if await _call("has_leader"):
            return await self._record_copy(seconds, message)
        await self.relax()
        await countdown(message or "Move the arm!")
        rows, start = [], time.perf_counter()
        while (t := time.perf_counter() - start) < seconds:
            rows.append((t, await self.read()))
            await _call("banner", f"● Recording {seconds - t:.0f} s", "", "rec")
            await sleep(0.04)
        await _call("banner", "", "", "")
        await self.hold()
        return rows

    async def _record_copy(self, seconds, message):
        if leader.start is None:
            await leader.back()
        for n in (3, 2, 1):
            await _call("banner", str(n), message or "Get ready to move the leader", "")
            await leader._copy(0.8)
        rows, start = [], time.perf_counter()
        while (t := time.perf_counter() - start) < seconds:
            if await self.track(**await leader.read()):
                await _call("banner", f"● Recording {math.ceil(seconds - t)} s", message, "rec")
            rows.append((t, await self.read()))
            await sleep(0.03)
        await _call("banner", "", "", "")
        return rows

    @staticmethod
    def _check(joints):
        for name in joints:
            if name not in JOINTS:
                raise RobotError(f"There is no joint called '{name}'. Use one of: {', '.join(JOINTS)}.")


class Leader:
    """The arm you move by hand: your real leader arm, or the sliders."""

    async def read(self):
        """Its angles, kept inside what the follower can do."""
        return await _call("leader")

    async def relax(self):
        """Motors off, so you can move it."""
        await _call("leader_relax")

    start = None  # where it was when the program first used it

    async def back(self):
        """Back to where it started, with the follower. The on-screen leader goes there by itself; you bring back a real one."""
        if self.start is None:
            await self.relax()
            self.start = await self.read()
            await arm.move_over(2, **self.start)
        elif await _call("leader_rides", True):
            await arm.move_over(**self.start)
            await _call("leader_rides", False)
        else:
            for n in (5, 4, 3, 2, 1):
                await _call("banner", str(n), "Bring the leader back to the start", "")
                await self._copy(1)
            await _call("banner", "", "", "")

    async def _copy(self, seconds):
        end = time.perf_counter() + seconds
        while time.perf_counter() < end:
            await arm.track(**await self.read())
            await sleep(0.02)


arm = Arm()
leader = Leader()


async def ask_number(text, low, high):
    """Ask for a whole number on screen."""
    return int(await _call("number", str(text), int(low), int(high)))


async def sleep(seconds):
    await bridge.sleep(max(0, float(seconds)))


async def countdown(message):
    for n in (3, 2, 1):
        await _call("banner", str(n), message, "")
        await sleep(0.8)
    await _call("banner", "", "", "")


async def ik(x, y, z, tilt=None):
    """The angles that put the tip at a point, as a dictionary."""
    return await _call("ik", float(x), float(y), float(z), tilt)


async def fk(angles):
    """The point (x, y, z) where the tip is for some angles."""
    return tuple(await _call("fk", angles))


async def send(data):
    """Send bytes to the motors. Returns the bytes they answer, or an empty list."""
    return await _call("send", [int(b) for b in data])


async def pen(mode="on"):
    """Draw the path of the tip: "on", "rainbow", "off" or "clear"."""
    await _call("pen", mode)


async def cube_at(x, y):
    """Put the on-screen cube on the table (cm): x forward, y left."""
    await _call("cube", float(x), float(y))


async def target_at(x, y):
    """Move the target disc."""
    await _call("target", float(x), float(y))


async def cube_home():
    """Is the on-screen cube on its target?"""
    return await _call("cube_home")


async def photo():
    """A picture from the camera above the table: 60 rows of 80 pixels, each (red, green, blue) from 0 to 255."""
    raw = await _call("photo")
    return [[tuple(raw[(r * 80 + c) * 3:(r * 80 + c) * 3 + 3]) for c in range(80)] for r in range(60)]


async def plan(points):
    """Show a planned path as a dashed line."""
    await _call("plan", [list(p) for p in points])


async def balls(points, states=None, names=None):
    """Show balls on screen. states: "next" (yellow), "hit" (green), "miss" (red), "idle". names: a letter or number for each."""
    await _call("balls", [list(p) for p in points], list(states or ["idle"] * len(points)), [str(n) for n in names or []])


async def _input(prompt=""):
    return await _call("input", str(prompt))


# ---------------------------------------------------------------------------
_WAITS = {"move", "step", "track", "teach", "ask_number", "follow", "go_to", "read", "relax", "hold", "record", "move_over", "back", "sleep", "countdown", "ik", "fk", "send", "pen", "cube_at", "target_at", "cube_home", "photo", "plan", "balls", "input"}


def _called(node):
    f = node.func
    return f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else None


class _Await(ast.NodeTransformer):
    def __init__(self, names):
        self.names = names

    def visit_FunctionDef(self, node):
        self.generic_visit(node)
        if node.name not in self.names:
            return node
        return ast.copy_location(ast.AsyncFunctionDef(**{f: getattr(node, f, None) for f in node._fields}), node)

    def visit_Lambda(self, node):
        return node  # a lambda can't wait; its result is awaited by whoever calls it

    def visit_Call(self, node):
        self.generic_visit(node)
        if _called(node) not in self.names:
            return node
        wrapped = ast.Call(ast.Name("_value", ast.Load()), [node], [])
        return ast.fix_missing_locations(ast.copy_location(ast.Await(ast.copy_location(wrapped, node)), node))


def _with_waiting(tree):
    """Mark every function that (directly or not) waits for the robot, then wait at each call to one."""
    names, functions = set(_WAITS), [n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)]
    # A student's own function may share a name with ours, for example `step`.
    grew = True
    while grew:
        grew = False
        for f in functions:
            if f.name not in names and any(isinstance(n, ast.Call) and _called(n) in names for n in ast.walk(f)):
                names.add(f.name)
                grew = True
    return ast.fix_missing_locations(_Await(names).visit(tree))


async def run(source, tools=None):
    """Run a mission. `tools` is what it can use. Returns None, or (line, message) of the error."""
    time.sleep = sleep
    leader.start = None
    space = dict(tools) if tools else {k: v for k, v in globals().items() if k in {"arm", "leader", "ask_number", "sleep", "countdown", "ik", "fk", "send", "pen", "cube_at", "target_at", "cube_home", "photo", "plan", "balls", "RobotError", "JOINTS", "_value", "math"}}
    space |= {"input": _input, "__name__": "__main__"}
    try:
        code = compile(_with_waiting(ast.parse(source, "mission.py")), "mission.py", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)
        done = eval(code, space)
        if inspect.isawaitable(done):
            await done
    except SyntaxError as e:
        return [e.lineno or 0, f"Python doesn’t understand this line: {e.msg}"]
    except BaseException as e:
        line, tb = 0, e.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == "mission.py":
                line = tb.tb_lineno
            tb = tb.tb_next
        return [line, str(e) if isinstance(e, RobotError) else f"{type(e).__name__}: {e}"]
    return None
