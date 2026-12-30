import type { Question } from '../quizzes.ts';

/** The third question of each stage is for higher secondary. The planar robot's own link lengths are not used here. */
export const QUIZ: Question[][] = [
  [
    { q: 'How many joints does this planar robot have?', o: ['1', '2', '3', '6'], a: 2, why: 'Base, elbow and wrist: three joints, each with its own motor.' },
    { q: 'What does “planar” mean?', o: ['It can fly above the mat', 'It moves in one flat surface', 'It is made of flat plastic', 'It works without any motors'], a: 1, why: 'Every joint turns flat on the mat, so the pen never leaves the plane.' },
    { q: 'A pose in a plane is x, y and the direction the pen holder points. How many joints do you need, at least, to choose all three?', o: ['1', '2', '3', '6'], a: 2, why: 'Three numbers to choose need three degrees of freedom.' },
  ],
  [
    { q: 'Where is the point x = −5, y = 10?', o: ['5 cm right, 10 cm forward', '5 cm left, 10 cm forward', '10 cm left, 5 cm forward', '5 cm behind the base'], a: 1, why: 'Negative x is to the left of the base, and y counts forward.' },
    { q: 'You follow the red line marked 90 away from the base. Which way do you go?', o: ['To the right', 'To the left', 'Straight ahead', 'Round in a circle'], a: 2, why: '0° is right, 90° is straight ahead and 180° is left.' },
    { q: 'A point is r = 20 cm away at 30°. What are x and y, about?', o: ['x = 17.3, y = 10', 'x = 10, y = 17.3', 'x = 20, y = 30', 'x = 15, y = 5'], a: 0, why: 'x = 20·cos 30° ≈ 17.3 and y = 20·sin 30° = 10.' },
  ],
  [
    { q: 'You know the joint angles and work out where the pen is. What is that called?', o: ['Forward kinematics', 'Inverse kinematics', 'Calibration', 'Teleoperation'], a: 0, why: 'From angles forward to the position: forward kinematics, or FK.' },
    { q: 'Base 90°, elbow 90°, wrist 0°. Which way does the pen holder point?', o: ['Right', 'Straight ahead', 'Left', 'Back to the base'], a: 2, why: 'The turns add up: 90° + 90° + 0° = 180°, which is left.' },
    { q: 'Links of 10, 6 and 4 cm. Base 0°, elbow 90°, wrist 0°. Where is the pen?', o: ['(20, 0)', '(10, 10)', '(10, 6)', '(0, 20)'], a: 1, why: 'The first link gives (10, 0). The other two point forward and add (0, 6) and (0, 4).' },
  ],
  [
    { q: 'What do we call all the points a robot can reach?', o: ['Its workspace', 'Its battery range', 'Its checksum', 'Its home position'], a: 0, why: 'The workspace is every point the pen can get to.' },
    { q: 'When does the pen reach furthest from the base?', o: ['When the arm is folded', 'When the arm is straight', 'When the elbow is at 90°', 'When it moves fast'], a: 1, why: 'Straight, the link lengths simply add up.' },
    { q: 'An arm has two links, 10 cm and 6 cm, and its elbow can fold completely. How close to the base can its pen get?', o: ['0 cm', '4 cm', '6 cm', '16 cm'], a: 1, why: 'Folded back it reaches 10 − 6 = 4 cm. Inside that circle is a hole.' },
  ],
  [
    { q: 'An arm with two links wants to reach a point well inside its workspace. How many ways are there, usually?', o: ['None, it is too close', 'One, there is one triangle', 'Two: elbow left or elbow right', 'Ten, one for every centimetre'], a: 2, why: 'The two solutions are mirror images across the line from the base to the point.' },
    { q: 'What should a robot do when a point is too far away?', o: ['Pull harder until it gets there', 'Say that there is no solution', 'Go to a random place instead', 'Turn the mat around'], a: 1, why: 'No angles put the pen there. Good programs check that before they move.' },
    { q: 'Two links of 10 cm each. The point is 14.1 cm (10·√2) away. How far does the elbow bend?', o: ['0°', '45°', '90°', '120°'], a: 2, why: 'cos θ₂ = (200 − 100 − 100) / 200 = 0, so θ₂ = 90°.' },
  ],
  [
    { q: 'Every joint turns evenly from A to B. What does the pen usually draw?', o: ['A straight line', 'A curve', 'A square', 'Nothing'], a: 1, why: 'Turning joints move the pen on arcs, and arcs add up to a curve.' },
    { q: 'How does a robot draw a straight line?', o: ['With a ruler on the pen holder', 'With many close points, and IK for each', 'By moving only the base, very slowly', 'By going as fast as it can'], a: 1, why: 'It cuts the line into small steps and finds the angles for each of them.' },
    { q: 'You draw a 20 cm line with a new point every 0.5 cm, 40 points a second. How long does it take?', o: ['0.5 s', '1 s', '2 s', '20 s'], a: 1, why: '20 / 0.5 = 40 steps, and 40 steps at 40 a second take 1 s.' },
  ],
];

export const WORDS: [string, string, string][] = [
  ['🗺️', 'Planar', 'Moving only in one flat surface, like a hand sliding on a table'],
  ['🦴', 'Link', 'A stiff part of the arm between two joints'],
  ['⚙️', 'Joint', 'A place where the arm turns. Each one has its own motor'],
  ['🔢', 'Degree of freedom', 'One way a robot can move by itself. This robot has three (DOF)'],
  ['📍', 'Coordinates', 'Two numbers that name one place: x and y, or distance and angle'],
  ['➡️', 'Forward kinematics', 'From the joint angles to the place of the pen (FK)'],
  ['⬅️', 'Inverse kinematics', 'From the place of the pen back to the joint angles (IK)'],
  ['🟦', 'Workspace', 'Every point the robot can reach'],
  ['📏', 'Path', 'The line the pen follows from one place to the next'],
  ['🚩', 'Waypoint', 'A place the robot passes on its way'],
];
