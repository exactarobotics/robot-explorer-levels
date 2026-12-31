# Robot Explorer: Basic, Intermediate and Advanced

A website for students of 14 to 18 who learn robotics with an SO-101 robot arm (or a planar robot), together with a teacher. Everything runs in the browser. A real arm is optional.

- **🌱 Basic**: Meet the Robot · Reach Any Point · Teach a Robot · Path of a Robot · Let's Do a Robotic Operation · Teleoperation. Six stages, six missions.
- **🌿 Intermediate**: degrees of freedom · forward kinematics · inverse kinematics · pick and place by numbers · velocity and acceleration · smooth motion · open and closed loop · ROS 2 intro · teleoperation with cameras · computer vision · imitation learning · words for advanced topics. Twelve stages, eleven missions.
- **🌳 Advanced**: coming soon.
- **📐 Planar robot**: the flat three-joint robot, with its own guide and missions.

Every stage has its own page (`?stage=3`) with four steps: 🎬 Watch (video) → 📖 Learn (with a simulation) → ✏️ Quick check (quiz) → 🚀 Do it (mission). **Nothing is locked**: students can open any stage, step or mission. What they finish counts as progress.

- *Watch* is done when the whole video was played. Skipped parts have to be played too, and the page offers them at the end. Students can stop and go on later on the same computer. If the video can't be loaded, the student can go on.
- *Learn* is done when the student presses the button under the lesson.
- *Quick check* has five questions, and the first answer counts. It is done with 50 % (`PASS`), so three right. With fewer, a "Try again" button appears. Students can try as often as they like.
- *Do it* is done when the mission has run. It starts with connecting the follower, and the leader where a mission uses one. In *Show it ten times* the student moves the leader, with the table and wrist cameras in view, and each recording lasts 3 to 40 seconds. The on-screen arm does every mission too. An arm that is already connected stays connected from page to page: the browser remembers the port, and the calibration in the motors tells the follower from the leader (`resume()` in `src/robot.ts`). It asks again in a new tab, after Disconnect, or when the arm is gone.
- Every stage has a progress bar. The first page of a level shows all stages, missions and levels with their progress.
- The certificate can always be printed: a certificate of progress first, and the certificate of completion when every step of a level is done.

The names of the steps are in `STEP` in the same file. These rules are in [`src/path.ts`](src/path.ts).

## Add your videos

Open [`src/videos.ts`](src/videos.ts). Every video has one line. Put the link between the quotes:

```ts
'basic-1': 'https://www.youtube.com/watch?v=XXXXXXXXXXX',
```

The lines that start with `mission-` are the tutorials beside the missions (`mission-b1` is Basic mission 1, `mission-i1` Intermediate, `mission-p1` planar). Students hide or show them with one button.

For a file of your own, put it in `public/videos/` and write `'videos/my-file.mp4'` (GitHub takes files up to 100 MB). Until a line has a link, the page shows a "Video coming soon" box there. You can edit the file on github.com: the site updates by itself a few minutes after you save.

## The company logo and the certificate

Students print an A4 certificate (`certificate.html`). It shows every stage, and says "of completion" when all of them are finished. The logo is `public/logo.svg` (a sharp vector version of the company logo). It is on the certificate and in the top bar of every page. `public/icon.svg` is the small picture in the browser tab.

## Change the lessons

| What | Where |
|---|---|
| Texts and quizzes of the stages | `src/levels/basic.ts`, `src/levels/middle.ts` |
| Names of the stages | `src/levels/names.ts` |
| Simulations | `src/levels/basic-page.ts`, `src/levels/middle-page.ts` |
| Missions: titles and texts | `src/missions/index.ts` |
| Missions: Python programs | `src/missions/*.py` |
| Missions: buttons, number boxes and their limits | `src/missions/params.ts` |

A mission's control changes the line `NAME = value` at the top of its Python program.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 24.

```bash
npm install
npm run dev
```

`npm test` runs every mission with the lowest and highest value of each control on a simulated arm. `npm run build` makes the website in `dist/`.

## Publish

Every push to `main` tests, builds and publishes the site. Once, on GitHub: **Settings → Pages → Source: GitHub Actions**.

## Real robots

Chrome or Edge on a computer talks to the SO-101 over USB. Calibrate each new arm once (`calibrate.html`); the file stays on that computer. Nothing moves a real robot faster than 30° a second (`src/speed.ts`), and it starts and stops gently. The sliders move the real arm too. On the screen, `src/safe.ts` stops a joint before the arm hits the table or itself. Missions keep the arm above the table and have a red Stop button (or the Esc key). Two missions need care:

- *Teleoperation with cameras* can show two USB cameras in place of the on-screen ones.
- *Seek the cube* always uses the on-screen camera's picture, so put a real cube at the same place.

## Accounts

Students need an account to study: stages, missions and the planar robot's pages send them to sign in and back again (`studyNeedsAccount()` in `src/account.ts`). The first page of each level, calibration and set-up stay open. With `live` set to `null` in `src/firebase.ts` there are no accounts and everything is open. This guides students; the files of a website on GitHub Pages can't be hidden from someone who knows their address. Accounts keep the progress (Firebase, project settings in `src/firebase.ts`, access rules in `firestore.rules`). The account is the same as on the first Robot Explorer site, but this site keeps its own progress.

Sign-up asks for the student's full name. Certificates print that name, and students can't change it on this site (`fullName()` in `src/common.ts`). To correct a spelling mistake for a student, edit the name in their document in the Firebase console: Firestore Database → `students`, both in `name` and inside `code.levels`.

To try accounts without the real project, run `npx firebase-tools emulators:start --project demo-robot-explorer` and, in a second terminal, `VITE_EMULATOR=1 npm run dev`.

## Credits

Look and structure adapted from [WebRobot](https://github.com/ailab-kr/webrobot) by ailab-kr (MIT). Robot arm model: [SO-ARM100](https://github.com/TheRobotStudio/SO-ARM100) by TheRobotStudio (Apache-2.0). See `LICENSE` and `public/licenses.txt`.
