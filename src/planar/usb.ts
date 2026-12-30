// The "Connect my planar robot" button and the connection behind it.
import { $, ask, choosePort, toast } from '../common.ts';
import { chip, explain, reopen } from '../robot.ts';
import { Bus, serialTransport } from '../usb/bus.ts';
import { Fail } from '../usb/robot.ts';
import { JOINTS, type Angles } from './kin.ts';
import { find, identify, loadSetup, RealPlanar } from './real.ts';

/** What a board that has no motors to offer says by itself, if anything. */
async function listen(port: SerialPort) {
  const t = await serialTransport(port, 115200);
  let text = '';
  t.onData((b) => { text += new TextDecoder().decode(b); });
  await new Promise((r) => setTimeout(r, 1500));
  await t.close();
  const clean = text.replace(/[^\x20-\x7e]+/g, ' ').trim();
  return clean.length > 3 && clean.length > text.length * 0.7 ? clean.slice(0, 80) : '';
}
/** Opens the port and finds the three motors, at the usual speeds. */
export async function openMotors(port: SerialPort): Promise<{ bus: Bus; ids: number[] }> {
  for (const [baud, last] of [[1_000_000, 20], [500_000, 8], [115_200, 8]]) {
    const bus = new Bus(await serialTransport(port, baud));
    try {
      const ids = await find(bus, last);
      if (ids.length) {
        await identify(bus, ids);
        return { bus, ids };
      }
    } catch (e) {
      await bus.close().catch(() => undefined);
      throw e;
    }
    await bus.close().catch(() => undefined);
  }
  const says = await listen(port);
  throw new Fail(says ? `No motors answered, but the board on this port says “${says}”. It seems to run its own program, which this page doesn’t know yet. Please send this message to Exacta Robotics.`
    : 'No motors answered on this port. Is the robot’s power supply on, and did you choose the right port? If both are right, the robot may use another kind of motor or board: please send a photo of the board to Exacta Robotics.');
}

type Link = { state: 'off' | 'connecting' | 'ready' | 'error'; error?: string };
/** The robot this tab has used, so that the next page connects it without asking. */
const SEEN = 'robot-explorer-levels.planar-usb';
const seen = (usb: string | null) => { try { if (usb) sessionStorage.setItem(SEEN, usb); else sessionStorage.removeItem(SEEN); } catch { /* it asks again */ } };
class PlanarUsb extends EventTarget {
  link: Link = { state: 'off' };
  robot: RealPlanar | null = null;
  readonly supported = !!navigator.serial && window.isSecureContext;
  private set(link: Link, robot: RealPlanar | null) {
    this.link = link;
    this.robot = robot;
    this.dispatchEvent(new Event('change'));
  }
  async connect() {
    const port = await choosePort('robot');
    if (port) await this.open(port);
  }
  /** Connects the robot of the page before. Quiet if it is gone. */
  async resume() {
    let usb: string | null = null;
    try { usb = sessionStorage.getItem(SEEN); } catch { /* ask as usual */ }
    if (!usb || !this.supported) return;
    for (const port of await navigator.serial!.getPorts().catch(() => [])) if (!this.robot && chip(port) === usb) await this.open(port, true);
  }
  private async open(port: SerialPort, quiet = false) {
    const setup = loadSetup();
    if (!this.supported || !setup || this.robot || this.link.state === 'connecting') return;
    this.set({ state: 'connecting' }, null);
    let bus: Bus | null = null;
    try {
      if (quiet) await (await reopen(port)).close(); // the page before may still be letting go of it
      const found = await openMotors(port);
      bus = found.bus;
      if (JOINTS.some((j) => !found.ids.includes(setup.id[j]))) throw new Fail(`This robot has motors ${found.ids.join(', ')}, but the setup in this browser is for motors ${JOINTS.map((j) => setup.id[j]).join(', ')}. Do the setup for this robot.`);
      const robot = await RealPlanar.open(bus, setup);
      bus.closedBy(() => this.set({ state: 'error', error: 'The USB cable came out or the board lost power. Connect again.' }, null));
      seen(chip(port));
      this.set({ state: 'ready' }, robot);
    } catch (e) {
      await bus?.close().catch(() => undefined);
      this.set(quiet ? { state: 'off' } : { state: 'error', error: explain(e) }, null);
    }
  }
  /** Leaves the motors as they are. */
  async disconnect() {
    const { robot } = this;
    seen(null);
    this.set({ state: 'off' }, null);
    await robot?.bus.close().catch(() => undefined);
  }
}
export const planarUsb = new PlanarUsb();

export const noSerial = () => ask('Use Chrome or Edge on a computer', '<p>Only these browsers can talk to the robot over USB. Everything else here works with the on-screen robot.</p>', 'OK', 'Close');

export function planarButton() {
  const b = $<HTMLButtonElement>('usb');
  const show = () => {
    const { state } = planarUsb.link, text = { off: 'Connect my planar robot', connecting: 'Connecting…', ready: 'Robot connected', error: 'Try again' }[state];
    b.dataset.state = state;
    b.innerHTML = `<i></i><span aria-hidden="true">🔌</span><span class="word">${text}</span>`;
    b.setAttribute('aria-label', text);
  };
  planarUsb.addEventListener('change', async () => {
    show();
    const { state, error } = planarUsb.link;
    if (state === 'ready') toast('🔌 Your planar robot is connected!');
    if (state !== 'error') return;
    const p = document.createElement('p');
    p.className = 'bad';
    p.textContent = error ?? '';
    const setup = /setup/i.test(p.textContent);
    if (!(await ask('The planar robot did not connect', p.outerHTML, setup ? '📐 Do the setup' : 'Choose the port again', 'Close'))) return;
    if (setup) location.href = 'planar-setup.html';
    else await planarUsb.connect();
  });
  b.onclick = async () => {
    if (planarUsb.link.state === 'connecting') return;
    if (planarUsb.robot) {
      if (await ask('Disconnect the robot?', '<p>The motors stay as they are.</p>', 'Disconnect', 'Keep it connected')) await planarUsb.disconnect();
    } else if (!planarUsb.supported) await noSerial();
    else if (!loadSetup()) {
      if (await ask('📐 First, a short setup', '<p>This browser doesn’t know your robot yet. You show it once which motor is which and how far each joint turns. It takes about 3 minutes, and the motors stay off.</p>', 'Start the setup')) location.href = 'planar-setup.html';
    } else if (await ask('🦺 Before you connect the real robot', '<ul><li>🧹 Is the mat clear?</li><li>✋ Keep fingers away from the joints. They close like scissors.</li><li>⏹️ Stop is the red button or the <b>Esc</b> key.</li><li>🧑‍🏫 Is a teacher or another adult with you?</li></ul><p>Connecting doesn’t move the robot. Another robot, or a problem with the angles? <a href="planar-setup.html">Do the setup again</a>.</p>', 'Next')) await planarUsb.connect();
  };
  show();
  planarUsb.resume();
}

/** Watches the real robot for the picture, between the movements' own messages. */
export function followPlanar(onPose: (q: Angles) => void) {
  (async () => {
    for (;;) {
      const q = await planarUsb.robot?.look().catch(() => null);
      if (q && planarUsb.robot) onPose(q);
      await new Promise((r) => setTimeout(r, q ? 15 : 500));
    }
  })();
}
