// ⭐ YOUR VIDEOS GO HERE.
//
// Put the link between the quotes and push. Until then the page shows a
// "video is coming" box in that place. Two kinds of link work:
//   YouTube:       'https://www.youtube.com/watch?v=XXXXXXXXXXX'  (or https://youtu.be/…)
//   your own file: 'videos/meet-the-robot.mp4'  → put the file in the folder public/videos/
//                  (GitHub takes files up to 100 MB; for longer videos use YouTube)
export const VIDEOS: Record<string, string> = {
  // Basic
  'basic-intro': 'videos/what-is-a-robot.mp4', //  What is a robot?
  'basic-1': 'videos/meet-the-robot.mp4', //      Meet the Robot: what each motor turns
  'basic-2': 'videos/reach-any-point.mp4', //      Reach Any Point
  'basic-3': 'videos/teach-a-robot.mp4', //      Teach a Robot
  'basic-4': 'videos/path-of-a-robot.mp4', //      Path of a Robot
  'basic-5': 'videos/robotic-operation.mp4', //      Let's Do a Robotic Operation (pick and place)
  'basic-6': 'videos/teleoperation.mp4', //      Teleoperation

  // Intermediate
  'middle-intro': '', // What is a robot? (with more detail)
  'middle-1': '', //     Degrees of freedom
  'middle-2': '', //     Forward kinematics
  'middle-3': '', //     Inverse kinematics
  'middle-4': '', //     Pick and place, calculated
  'middle-5': '', //     Velocity and acceleration
  'middle-6': '', //     Smooth motion
  'middle-7': '', //     Open loop and closed loop
  'middle-8': '', //     ROS 2
  'middle-9': '', //     Teleoperation with cameras
  'middle-10': '', //    Computer vision
  'middle-11': '', //    Imitation learning
  'middle-12': '', //    Gazebo, RViz and other advanced topics
};

/** What to show for a link: a YouTube video, a file, or nothing yet. */
export function source(link: string): { kind: 'youtube' | 'file'; src: string } | null {
  const url = link.trim();
  if (!url) return null;
  const id = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/.exec(url)?.[1];
  return id ? { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1` } : { kind: 'file', src: url };
}
/** The box for one video. YouTube is only loaded when the student presses play. */
export function videoBox(key: string, title: string, about: string) {
  const v = source(VIDEOS[key] ?? '');
  const words = `<div><b>${title}</b><p>${about}</p></div>`;
  if (!v) return `<div class="video soon" data-video="${key}"><span class="play" aria-hidden="true">🎬</span>${words}<span class="tagsoon">Video coming soon</span></div>`;
  if (v.kind === 'file') return `<figure class="video file" data-video="${key}"><video controls preload="metadata" playsinline src="${v.src}"></video><figcaption>${words}</figcaption></figure>`;
  return `<button class="video" data-video="${key}" data-src="${v.src}" aria-label="Play the video: ${title}"><span class="play" aria-hidden="true">▶</span>${words}</button>`;
}
export function playVideos() {
  document.querySelectorAll<HTMLElement>('button.video').forEach((b) => (b.onclick = () => {
    const box = document.createElement('div');
    box.className = 'video on';
    box.innerHTML = `<iframe title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    box.querySelector('iframe')!.src = b.dataset.src!;
    b.replaceWith(box);
  }));
}
