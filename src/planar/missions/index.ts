// The planar robot's eight missions, at three levels, and their programs.
export interface Mission { n: number; title: string; short: string; emoji: string; color: string; stage: string; moves: boolean; file: string; code: string; text: [string, string, string]; hint: string }
const files = import.meta.glob<string>('./*.py', { query: '?raw', import: 'default', eager: true });
const mission = (n: number, file: string, emoji: string, color: string, stage: string, title: string, short: string, text: Mission['text'], hint: string): Mission =>
  ({ n, file, emoji, color, stage, moves: true, title, short, text, hint, code: files[`./${file}`] });

export const MISSIONS: Mission[] = [
  mission(1, '01_joints.py', '🦾', '#3b82f6', 's1', 'Move the joints', 'Joints', [
    'Turn one joint at a time and watch which parts move with it.',
    'Turning a joint moves every link after it. The base swings the whole arm, the wrist only the pen holder.',
    'Angles add up along the chain. <code>elbow</code> and <code>wrist</code> are measured from the link before them, <code>base</code> from the 0° line on the mat.',
  ], 'Make the robot nod three times using only the wrist. Can you write it with a <b>for</b> loop?'),
  mission(2, '02_map.py', '🗺️', '#0e8ba5', 's2', 'Map the stars', 'Coordinates', [
    'Every star has a distance and an angle. The program finds its place on the mat.',
    '<b>Polar coordinates</b> (distance and angle) become x and y with cosine and sine.',
    'x = r·cos φ and y = r·sin φ. Python’s <code>math.cos</code> wants radians, so convert first.',
  ], 'Change the list so that the stars make your own constellation, or the first letter of your name.'),
  mission(3, '03_forward.py', '🎯', '#0c9468', 's3', 'Predict the pen', 'Forward kinematics', [
    'Your program says where the pen will be. Then the robot moves there. Was it right?',
    'Forward kinematics adds one arrow for each link. The green dot is your prediction.',
    'The heading of link k is the sum of the first k angles. Each link adds (L·cos, L·sin) of its heading.',
  ], 'Break it on purpose: leave out <b>a1 +</b> in the line for a2. Which poses are still right, and why?'),
  mission(4, '04_workspace.py', '🟦', '#b87503', 's4', 'Find the workspace', 'Workspace', [
    'Try hundreds of random poses and put a dot wherever the pen would be.',
    'All the dots together show the <b>workspace</b>. Look for the outer edge and for places with few dots.',
    'This is a Monte Carlo method: random samples instead of a formula. Even spacing in the angles doesn’t mean even spacing on the mat.',
  ], 'Keep the wrist at 0 and run it again. Which part of the mat is lost?'),
  mission(5, '05_inverse.py', '📐', '#e11d48', 's5', 'Solve the triangle', 'Inverse kinematics', [
    'You give the point, and the program works out the angles.',
    'The first link, the rest of the arm and the line to the point make a triangle. The <b>law of cosines</b> gives its angles.',
    'With c = cos θ₂, the point is reachable only if |c| ≤ 1. acos gives the positive elbow. The negative one is the mirror solution.',
  ], 'Return the other solution, with a negative elbow. Careful: the sign changes in two places.'),
  mission(6, '06_square.py', '🟩', '#7c3aed', 's6', 'Two squares', 'Paths', [
    'The robot draws the same square twice. Only one has straight sides!',
    '<code>go_to</code> turns the joints from corner to corner. <code>line_to</code> makes a new point 40 times a second.',
    'Joint-space and Cartesian paths share their end points, but not the way between them. More corners bring the red shape closer to the green one.',
  ], 'Add a point in the middle of each side for the red square. How many points do you need until it looks straight?'),
  mission(7, '07_flower.py', '🌸', '#db2777', 's6', 'Draw a flower', 'Curves', [
    'One formula, one flower. Change the numbers and it changes.',
    'The distance from the middle grows and shrinks while the angle goes round. Each wave is a petal.',
    'A polar curve, r(φ) = S·(0.65 + 0.35·cos kφ), followed with inverse kinematics 50 times a second.',
  ], 'Set PETALS to 3, then 12. Now write your own <b>path</b>: a circle, a spiral or a heart.'),
  mission(8, '08_waypoints.py', '🚩', '#1f2638', 's6', 'Waypoints', 'Teach and repeat', [
    'Say how many waypoints you want. Show the robot each one, and it drives through them all.',
    'Drag the pen on the mat or use the sliders, then save. Factories teach robots this way too.',
    'The program stores joint angles, not points, so every pose comes back exactly, elbow side included.',
  ], 'Make the robot return to waypoint 1 at the end, and go round twice.'),
];
