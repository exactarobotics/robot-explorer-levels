// The six motors of the SO-101 and the words the site uses for them.
export const MOTORS = ['shoulder_pan', 'shoulder_lift', 'elbow_flex', 'wrist_flex', 'wrist_roll', 'gripper'] as const;
export type Motor = (typeof MOTORS)[number];
/** Degrees from the middle of each joint's range; the gripper is % open. */
export type Pose = Record<Motor, number>;

/** `key` is the name used in the Python missions. `range` is what the on-screen arm can do. */
export const MOTOR_INFO: Record<Motor, { n: number; name: string; key: string; emoji: string; range: [number, number] }> = {
  shoulder_pan: { n: 1, name: 'Base', key: 'base', emoji: '🙆', range: [-110, 110] },
  shoulder_lift: { n: 2, name: 'Shoulder', key: 'shoulder', emoji: '💪', range: [-100, 100] },
  elbow_flex: { n: 3, name: 'Elbow', key: 'elbow', emoji: '🦾', range: [-96, 96] },
  wrist_flex: { n: 4, name: 'Wrist bend', key: 'wrist', emoji: '✋', range: [-95, 95] },
  wrist_roll: { n: 5, name: 'Wrist twist', key: 'twist', emoji: '🔄', range: [-157, 157] },
  gripper: { n: 6, name: 'Gripper', key: 'gripper', emoji: '🤏', range: [0, 100] },
};

/** What a level calls a joint: beginners say “fingertip”, engineers say “gripper”. */
export const jointName = (m: Motor, basic: boolean) => (basic && m === 'gripper' ? 'Fingertip' : MOTOR_INFO[m].name);

export const HOME: Pose = { shoulder_pan: 0, shoulder_lift: 0, elbow_flex: 0, wrist_flex: 0, wrist_roll: 0, gripper: 20 };

export const unit = (m: Motor) => (m === 'gripper' ? '%' : '°');

export function fmt(v: number, m?: Motor) {
  if (m === 'gripper') return `${Math.round(v)}%`;
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(Math.abs(v) < 100 ? 1 : 0)}°`;
}

export const poseOf = (f: (m: Motor) => number) => Object.fromEntries(MOTORS.map((m) => [m, f(m)])) as Pose;
