// The missions of the Basic and Intermediate levels: what each one is about, and its program.
import type { Track } from '../progress.ts';
import { PARAMS, type Param } from './params.ts';
const files = import.meta.glob<string>('./*.py', { query: '?raw', import: 'default', eager: true });

export interface Mission { n: number; track: Exclude<Track, 'planar'>; key: string; title: string; short: string; emoji: string; color: string; moves: boolean; file: string; code: string; text: string; hint: string; params: Param[] }
const make = (track: Mission['track'], letter: string) => (n: number, file: string, emoji: string, color: string, title: string, short: string, text: string, hint: string): Mission =>
  ({ n, track, key: `${letter}${n}`, file, emoji, color, moves: true, title, short, text, hint, code: files[`./${file}`], params: PARAMS[`${letter}${n}`] });
const b = make('basic', 'b'), i = make('middle', 'i');

export const BASIC: Mission[] = [
  b(1, 'b1_joints.py', '🦾', '#3b82f6', 'Wake up the joints', 'Joints', 'Choose one joint and press Run. Only that motor turns. Which parts of the arm move with it?', 'Before you press Run, point with your finger to where the fingertip will go.'),
  b(2, 'b2_draw.py', '❤️', '#b87503', 'Draw in the air', 'Reach any point', 'Choose a <b>shape</b>. The robot draws it on an invisible wall, 25 cm in front of it. It finds the joint angles for every point by itself.', 'Draw the biggest star you can. Then make the robot draw it in 5 seconds.'),
  b(3, 'b3_waypoints.py', '📍', '#f43f5e', 'Teach me the way', 'Teach a robot', 'Choose <b>how many waypoints</b> you want. Then press Run, move the arm to each place and save it. The robot goes from point to point and draws its path.', 'Teach it to draw the first letter of your name with 5 waypoints.'),
  b(4, 'b4_paths.py', '🌊', '#0e8ba5', 'Three ways to get there', 'Paths', 'Choose the <b>path</b> and <b>how many waypoints</b>. Use ready-made points, or teach your own. The dashed line shows the plan and the blue line what the robot does.', 'Compare the distances. How much longer is the sinusoidal path than the straight one?'),
  b(5, 'b5_pick.py', '📦', '#0c9468', 'Pick and place', 'Robot job', 'Put the cube where you like. The robot picks it up and carries it to the blue target. This is what robots do all day in factories.', 'Find the furthest place where the robot can still pick up the cube.'),
  b(6, 'b6_teleop.py', '🎮', '#8b5cf6', 'You are the robot’s brain', 'Teleoperation', 'You move the <b>leader</b> arm and the <b>follower</b> copies it. Use the sliders, the arrow buttons or a real leader arm.', 'Set the delay to 1.3 seconds. That is how it feels to drive a robot on the Moon!'),
];
export const MIDDLE: Mission[] = [
  i(1, 'i1_freedom.py', '🔓', '#3b82f6', 'Unlock the joints', 'Degrees of freedom', 'Choose how many joints may move. The tip draws everything it can reach: a curve, a surface or a whole space.', 'Look from the top and from the side (🎥 View). From which side does the 2-joint surface look like a line?'),
  i(2, 'i2_forward.py', '🎯', '#0e8ba5', 'Angles in, place out', 'Forward kinematics', 'Enter the five angles θ₁ to θ₅. The program calculates <b>x, y, z</b> and <b>α, β, γ</b> step by step and puts a yellow ball there. Then the robot moves: do they agree?', 'Find angles that put the tip exactly 20 cm up (z = 20) with a level hand (β = 0).'),
  i(3, 'i3_inverse.py', '📐', '#b87503', 'Place in, angles out', 'Inverse kinematics', 'Enter a place <b>x, y, z</b> and the tilt <b>β</b>. The program solves the triangle and gets the angles. Not every place has an answer!', 'Keep x, y and z, and change only β. How many different ways can the robot reach the same point?'),
  i(4, 'i4_pick.py', '📦', '#0c9468', 'Calculated pick and place', 'Pick and place', 'Enter where the object is and where it should go. The program calculates all angles for four poses, then does the job.', 'Move the object 1 cm at a time. Which angle changes most: θ₁, θ₂ or θ₃?'),
  i(5, 'i5_speed.py', '🏎️', '#e11d48', 'Need for speed', 'Velocity and acceleration', 'Enter a velocity and an acceleration. The tip drives along a straight line, and the table shows how fast <b>each joint</b> must turn at every moment.', 'Choose v = 20 and a = 5. Why doesn’t the tip get to 20 cm/s?'),
  i(6, 'i6_smooth.py', '🥛', '#0891b2', 'Don’t spill the milk', 'Smooth motion', 'The same trip with three speed profiles. Watch the arm, then compare the Base graph.', 'The ramp and the smooth trip have almost the same top acceleration. So what is different? Compare how each one starts.'),
  i(7, 'i7_feedback.py', '👀', '#7c3aed', 'Look before you trust', 'Feedback', 'The motor is weak and somebody bumps the arm. Try it without looking (open loop) and with feedback (closed loop).', 'Raise K in steps. When does the arm start to shake? Engineers call that unstable.'),
  i(8, 'i8_ros.py', '📡', '#0d9488', 'Nodes that talk', 'ROS 2', 'Three small programs (nodes) run the robot together. They only talk through topics.', 'Add a move of your own, such as a “dance”, to <code>brain_node</code>.'),
  i(9, 'i9_cameras.py', '🎥', '#4f46e5', 'Remote pilot', 'Teleoperation with cameras', 'Bring the cube to the blue target while you see only two camera pictures: one of the table and one from the wrist.', 'Do it with 0.5 s delay. Which camera do you trust when you are close to the cube?'),
  i(10, 'i10_vision.py', '🔎', '#1d4ed8', 'Seek the cube', 'Computer vision', 'Hide the cube. The program takes a photo, finds the blue pixels, turns them into centimetres and goes near the cube. It doesn’t pick it up.', 'Set “How blue counts?” to 10, then to 200. What goes wrong each time?'),
  i(11, 'i11_imitate.py', '🧠', '#be185d', 'Show it ten times', 'Imitation learning', 'Move the <b>leader</b> and show the same action 10 times, for example: bring the cube to the blue target. The follower copies you and the program records it. Then the follower does it alone, from a place where it has never started.', 'Teach it once with 1 demonstration and once with 10. Which robot copes better with the new start?'),
];
export const MISSIONS = [...BASIC, ...MIDDLE];
