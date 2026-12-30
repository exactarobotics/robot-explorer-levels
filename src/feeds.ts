// Two camera pictures over a robot view: the table camera and the wrist camera.
// On screen both are drawn by the 3D scene. With a real arm, each can be a USB camera.
import { ask, toast } from './common.ts';
import type { Scene } from './scene/scene.ts';

export function feeds(host: HTMLElement, scene: Scene, own = false) {
  const box = document.createElement('div');
  box.className = 'feeds';
  box.hidden = true;
  box.innerHTML = ['🌍 Table camera', '✋ Wrist camera'].map((n) => `<div><video muted playsinline hidden></video><span>${n}</span>${own ? '<button class="chipbtn">📷 Use a real camera</button>' : ''}</div>`).join('');
  host.append(box);
  const streams: (MediaStream | null)[] = [null, null], sides = [...box.children];
  const close = (i: number) => {
    streams[i]?.getTracks().forEach((t) => t.stop());
    streams[i] = null;
    const v = sides[i].querySelector('video')!, b = sides[i].querySelector('button');
    v.srcObject = null;
    v.hidden = true;
    if (b) b.textContent = '📷 Use a real camera';
  };
  async function choose(i: number) {
    if (streams[i]) return close(i);
    try {
      if (!navigator.mediaDevices) throw new Error('This browser can’t use cameras here.');
      let s = await navigator.mediaDevices.getUserMedia({ video: true }); // the browser asks the person first
      const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      if (list.length > 1) {
        let id = s.getVideoTracks()[0].getSettings().deviceId ?? '';
        const picked = (e: Event) => { const t = e.target as HTMLSelectElement; if (t.id === 'cam-pick') id = t.value; };
        const options = list.map((d, k) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || `Camera ${k + 1}`; if (d.deviceId === id) o.setAttribute('selected', ''); return o.outerHTML; }).join('');
        addEventListener('change', picked);
        const yes = await ask('Which camera?', `<p><select id="cam-pick">${options}</select></p><p>The picture stays on this computer.</p>`, 'Use it', 'Cancel');
        removeEventListener('change', picked);
        s.getTracks().forEach((t) => t.stop());
        if (!yes) return;
        s = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id } } });
      }
      streams[i] = s;
      const v = sides[i].querySelector('video')!;
      v.srcObject = s;
      v.hidden = false;
      await v.play();
      sides[i].querySelector('button')!.textContent = '✕ On-screen camera';
    } catch (e) {
      const no = (e as Error).name;
      toast(no === 'NotAllowedError' ? '📷 The browser was not allowed to use the camera.' : no === 'NotFoundError' ? '📷 No camera found.' : `⚠️ ${(e as Error).message}`, 5000);
    }
  }
  if (own) sides.forEach((d, i) => (d.querySelector('button')!.onclick = () => choose(i)));
  return (on: boolean, below = false) => {
    box.hidden = !on;
    box.classList.toggle('below', below);
    scene.send({ type: 'cams', on, below });
    if (!on) [0, 1].forEach(close);
  };
}
