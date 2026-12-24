// Page side of the 3D arm: owns the canvas and talks to the drawing thread.
import type { Look, ToScene } from './worker.ts';

export type Scene = {
  send(msg: ToScene): void;
  /** The camera above the table: red, green and blue of every pixel, row by row (see PHOTO). Null if 3D doesn't work here. */
  photo(): Promise<Uint8Array | null>;
};
let photos = 0;

/**
 * Puts a 3D arm in `host`. It starts when the box first comes near the screen
 * and rests while it is out of sight. The picture already in `host` stays until
 * the 3D arm is really drawn, and for good if this computer can't show 3D.
 */
export function arm3d(host: HTMLElement, look: Partial<Look> = {}): Scene {
  const waiting: ToScene[] = [];
  let worker: Worker | null = null;
  let dead = false;
  const wanted = new Map<number, (rgb: Uint8Array | null) => void>();
  const send = (msg: ToScene, move: Transferable[] = []) => {
    if (dead) return;
    if (worker) worker.postMessage(msg, move);
    else {
      // before it starts only the latest pose of each arm matters
      const same = msg.type === 'pose' ? waiting.findIndex((w) => w.type === 'pose' && w.role === msg.role) : -1;
      if (same >= 0) waiting[same] = msg;
      else waiting.push(msg);
    }
  };
  function start() {
    const canvas = document.createElement('canvas');
    const fail = () => {
      dead = true;
      wanted.forEach((f) => f(null));
      worker?.terminate();
      canvas.remove();
      host.dataset.arm = 'failed';
    };
    if (!canvas.transferControlToOffscreen) return fail();
    canvas.className = 'arm-canvas';
    host.append(canvas);
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      if (e.data === 'drawn') host.dataset.arm = 'on';
      else if (e.data.photo) { wanted.get(e.data.photo)?.(e.data.rgb); wanted.delete(e.data.photo); }
      else fail();
    };
    worker.onerror = fail;
    const off = canvas.transferControlToOffscreen();
    send({ type: 'start', canvas: off, ratio: Math.min(2, devicePixelRatio), look: { arms: 'one', table: false, close: 1, ...look } }, [off]);
    new ResizeObserver(() => {
      if (host.clientWidth && host.clientHeight) send({ type: 'size', w: host.clientWidth, h: host.clientHeight });
    }).observe(host);
    waiting.splice(0).forEach((m) => send(m));
    canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) send({ type: 'turn', dx: e.movementX, dy: e.movementY });
    };
  }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !worker && !dead) start();
    if (worker) send({ type: 'run', on: e.isIntersecting });
  }, { rootMargin: '150px' }).observe(host);
  return {
    send,
    photo: () => new Promise((done) => {
      if (dead) return done(null);
      wanted.set(++photos, done);
      send({ type: 'photo', id: photos });
    }),
  };
}
