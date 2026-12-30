// The buttons and number boxes of every mission. Each one sets a variable at
// the top of the mission's Python program, so students see what it changes.
export type Param =
  | { v: string; label: string; options: [string, string | number][] }
  | { v: string; label: string; min: number; max: number; step: number; unit: string };
const num = (v: string, label: string, min: number, max: number, unit = '', step = 1): Param => ({ v, label, min, max, step, unit });
const pick = (v: string, label: string, ...options: [string, string | number][]): Param => ({ v, label, options });

export const PARAMS: Record<string, Param[]> = {
  b1: [pick('JOINT', 'Joint', ['🙆 Base', 'base'], ['💪 Shoulder', 'shoulder'], ['🦾 Elbow', 'elbow'], ['✋ Wrist bend', 'wrist'], ['🔄 Wrist twist', 'twist'], ['🤏 Fingertip', 'gripper']), num('ANGLE', 'How far', 10, 45, '°', 5), num('TIMES', 'How often', 1, 5)],
  b2: [pick('SHAPE', 'Shape', ['❤️ Heart', 'heart'], ['⭐ Star', 'star'], ['⚪ Circle', 'circle'], ['⬜ Square', 'square'], ['🔺 Triangle', 'triangle'], ['♾️ Infinity', 'infinity']), num('SIZE', 'Size', 3, 7, 'cm'), num('SECONDS', 'Time', 5, 20, 's')],
  b3: [num('COUNT', 'How many waypoints?', 2, 10), num('SECONDS', 'Time between them', 0.5, 5, 's', 0.5), num('ROUNDS', 'Rounds', 1, 5)],
  b4: [pick('PATH', 'Path', ['📏 Straight line', 'line'], ['🌈 Curved', 'curve'], ['🌊 Sinusoidal', 'wave']), num('COUNT', 'How many waypoints?', 2, 8), pick('POINTS', 'Who chooses them?', ['🤖 Ready-made', 'ready'], ['✋ I teach them', 'mine']), num('SPEED', 'Speed', 3, 15, 'cm/s')],
  b5: [num('CUBE_X', 'Cube forward (x)', 14, 24, 'cm'), num('CUBE_Y', 'Cube left (y)', 0, 14, 'cm')],
  b6: [num('SECONDS', 'How long', 10, 120, 's', 5), num('SCALE', 'Follower moves', 0.2, 1, '×', 0.1), num('DELAY', 'Delay', 0, 2, 's', 0.1)],
  i1: [pick('FREE', 'Joints that may move', ['1 · base', 1], ['2 · + shoulder', 2], ['3 · + elbow', 3], ['4 · + wrist', 4]), num('SECONDS', 'Time', 8, 30, 's')],
  i2: [num('T1', 'θ1 base', -90, 90, '°'), num('T2', 'θ2 shoulder', -70, 45, '°'), num('T3', 'θ3 elbow', -80, 80, '°'), num('T4', 'θ4 wrist bend', -80, 80, '°'), num('T5', 'θ5 wrist twist', -90, 90, '°')],
  i3: [num('X', 'x forward', 10, 38, 'cm'), num('Y', 'y left', -30, 30, 'cm'), num('Z', 'z up', 2, 35, 'cm'), num('BETA', 'β tilt', -30, 90, '°', 5)],
  i4: [num('OBJECT_X', 'Object x', 14, 24, 'cm'), num('OBJECT_Y', 'Object y', -14, 14, 'cm'), num('TARGET_X', 'Target x', 14, 24, 'cm'), num('TARGET_Y', 'Target y', -14, 14, 'cm')],
  i5: [num('SPEED', 'Velocity v', 2, 20, 'cm/s'), num('ACCEL', 'Acceleration a', 2, 60, 'cm/s²')],
  i6: [pick('PROFILE', 'Speed profile', ['▭ Constant', 'constant'], ['⏢ Ramp', 'ramp'], ['🌊 Smooth', 'smooth']), num('SECONDS', 'Time', 2, 6, 's', 0.5), num('ANGLE', 'Turn', 20, 80, '°', 5)],
  i7: [pick('MODE', 'Control', ['🙈 Open loop', 'open'], ['👀 Closed loop', 'closed']), num('GAIN', 'Gain K', 0.5, 40, '', 0.5), num('WEAK', 'Lost movement', 0, 60, '%', 5), num('BUMP', 'Bump', 0, 40, '°', 5)],
  i8: [pick('MOVE', '/command says', ['👋 wave', 'wave'], ['🙂 nod', 'nod'], ['👀 look', 'look']), num('RATE', 'Messages per second', 1, 10)],
  i9: [num('CUBE_X', 'Cube x', 15, 24, 'cm'), num('CUBE_Y', 'Cube y', 0, 12, 'cm'), num('SECONDS', 'How long', 30, 180, 's', 10), num('DELAY', 'Delay', 0, 1, 's', 0.1)],
  i10: [pick('PLACE', 'Where is the cube?', ['⬅️ Left', 'left'], ['⬆️ Middle', 'middle'], ['➡️ Right', 'right'], ['🎲 Surprise', 'surprise']), num('HOW_BLUE', 'How blue counts?', 10, 200, '', 10), num('STOP', 'Stop above it', 4, 10, 'cm')],
  i11: [num('DEMOS', 'How many times you show it', 1, 10), num('SECONDS', 'Recording time, each', 3, 40, 's')],
};

const line = (v: string) => new RegExp(`^(${v}[ \\t]*=[ \\t]*)("[^"\\n]*"|-?[\\d.]+)(.*)$`, 'm');
/** The value of a variable in a program, or null if the student wrote something else there. */
export function getParam(code: string, v: string): string | null {
  return line(v).exec(code)?.[2].replace(/"/g, '') ?? null;
}
export function setParam(code: string, v: string, value: string | number) {
  return code.replace(line(v), (_, a: string, old: string, rest: string) => {
    const now = typeof value === 'number' ? String(value) : `"${value}"`;
    // keep the comments in line
    return a + now + rest.replace(/^ +(?=#)/, (gap) => ' '.repeat(Math.max(2, gap.length + old.length - now.length)));
  });
}
