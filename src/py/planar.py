"""The planar robot's side of the missions: the same ideas as so101.py, but flat on the mat."""
import math

import so101
from so101 import RobotError, _call, _input, _value, ask_number, countdown, sleep

JOINTS = ("base", "elbow", "wrist")
so101._WAITS.update({"line_to", "dot", "clear"})


class Planar(so101.Arm):
    """Angles are in degrees. base: 0 is right, 90 is straight ahead, 180 is left.
    elbow and wrist: 0 is straight on, positive bends left, negative bends right."""

    async def go_to(self, x, y, seconds=1.0, elbow=None):
        """Put the pen at a point (cm). Each joint takes its own short way, so the pen makes a curve."""
        await self.move(seconds, **await ik(x, y, elbow))

    async def line_to(self, x, y, seconds=1.0, elbow=None):
        """Move the pen in a straight line: many small steps, with inverse kinematics for each."""
        x0, y0 = await fk(await self.read())
        steps = max(1, round(max(seconds, math.dist((x0, y0), (x, y)) / 40) * 40))
        way = [await ik(x0 + (x - x0) * i / steps, y0 + (y - y0) * i / steps, elbow) for i in range(steps + 1)]
        top = await _call("top_speed") or 80
        for before, angles in zip(way, way[1:]):
            await self.step(**angles)
            # where the joints must turn a lot, take more time: a real motor can't keep up otherwise
            await sleep(max(1 / 40, max(abs(angles[j] - before[j]) for j in JOINTS) / (0.9 * top)))
        await self.move(0.1, **way[-1])

    async def record(self, seconds, message=""):
        raise RobotError("The planar robot can’t record. Use arm.teach() to save one pose at a time.")

    @staticmethod
    def _check(joints):
        for name in joints:
            if name not in JOINTS:
                raise RobotError(f"There is no joint called '{name}'. Use one of: {', '.join(JOINTS)}.")


arm = Planar()


async def ik(x, y, elbow=None):
    """The angles that put the pen at a point, as a dictionary. elbow="left" or "right" chooses how it bends."""
    if elbow not in (None, "left", "right"):
        raise RobotError('elbow can be "left" or "right".')
    return await _call("ik", float(x), float(y), elbow or "")


async def fk(angles):
    """The point (x, y) where the pen is for some angles."""
    return tuple(await _call("fk", angles))


async def pen(mode="down"):
    """"down" draws a line where the pen goes, "rainbow" changes colour, "up" stops drawing."""
    await _call("pen", {"on": "down", "off": "up"}.get(mode, mode))


async def dot(x, y, color="blue", text=""):
    """Put a dot on the mat."""
    await _call("dot", float(x), float(y), str(color), str(text))


async def clear():
    """Wipe the mat."""
    await _call("clear")


async def run(source):
    links = tuple(await _call("links"))
    return await so101.run(source, {
        "arm": arm, "ik": ik, "fk": fk, "pen": pen, "dot": dot, "clear": clear, "sleep": sleep,
        "countdown": countdown, "ask_number": ask_number, "RobotError": RobotError, "JOINTS": JOINTS, "LINKS": links,
        "_value": _value, "math": math,
    })
