import { account, still } from '../common.ts';
import { arm3d } from '../scene/scene.ts';

account();
const scene = arm3d(document.getElementById('hero-arm')!, { close: 0.85 });
const nod = (t: number) => scene.send({ type: 'pose', role: 'follower', q: { shoulder_pan: 25 * Math.sin(t * 0.7), shoulder_lift: -20, elbow_flex: 5 + 8 * Math.sin(t), wrist_flex: 20 * Math.sin(t * 1.7), wrist_roll: 0, gripper: 40 + 30 * Math.sin(t * 2) } });
nod(0);
if (!still) setInterval(() => { if (!document.hidden) nod(performance.now() / 1000); }, 33);
