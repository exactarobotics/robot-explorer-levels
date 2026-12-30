// The quizzes and word cards of both guides.
import { $, progress, still } from './common.ts';
import { needed, PASS } from './path.ts';

export type Question = { q: string; o: string[]; a: number; why: string };

/** The same list in a new order. */
const mixed = <T>(list: T[]) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** The planar guide: fills every quiz on the page. `earn(stage)` is called when a stage's questions are all right. */
export function quizzes(all: Question[][], earn: (stage: number) => void) {
  document.querySelectorAll<HTMLElement>('.quiz').forEach((box) => {
    const stage = Number(box.dataset.stage), right = new Set<number>();
    const check = () => { if (right.has(0) && right.has(1) && (progress.level < 3 || right.has(2))) earn(stage); };
    all[stage - 1].forEach((item, n) => {
      const div = document.createElement('div');
      div.className = n === 2 ? 'q deep' : 'q';
      div.innerHTML = `<b>Q${n + 1}. ${item.q}</b><div class="opts">${mixed(item.o.map((o, i) => ({ o, i }))).map(({ o, i }, k) => `<button data-i="${i}">${'ABCD'[k]}. ${o}</button>`).join('')}</div><div class="why" aria-live="polite"></div>`;
      div.querySelectorAll('button').forEach((b) => (b.onclick = () => {
        const ok = Number(b.dataset.i) === item.a;
        b.classList.remove('wrong');
        void b.offsetWidth; // restart the shake
        if (ok) div.querySelectorAll('.wrong').forEach((x) => x.classList.remove('wrong'));
        b.classList.add(ok ? 'right' : 'wrong');
        div.querySelector('.why')!.textContent = ok ? `✅ Correct. ${item.why}` : '❌ Not quite. There is a hint in the theory above.';
        if (ok) { right.add(n); check(); }
      }));
      box.append(div);
    });
  });
}
/** Basic and Intermediate: one answer for each question, in a new order each time. `passed(stage)` is called when enough were right. */
export function scoredQuizzes(all: Question[][], passed: (stage: number) => void) {
  document.querySelectorAll<HTMLElement>('.quiz').forEach((box) => {
    const stage = Number(box.dataset.stage), items = all[stage - 1], enough = needed(items.length), list = document.createElement('div'), end = document.createElement('div');
    end.className = 'quiz-end';
    end.innerHTML = '<span aria-live="polite"></span><button class="pill" hidden>↺ Try again</button>';
    box.append(list, end);
    const score = end.querySelector('span')!, again = end.querySelector('button')!;
    function start() {
      let answered = 0, right = 0;
      const reveal: (() => void)[] = [];
      const show = () => {
        const over = answered === items.length, ok = right >= enough;
        again.hidden = !over;
        end.classList.toggle('fail', over && !ok);
        score.innerHTML = !over ? `${answered} of ${items.length} answered` : `${right === items.length ? '🌟 <b>Perfect!</b>' : ok ? '🎉 <b>Passed!</b>' : '💪 <b>Not yet.</b>'} ${right} of ${items.length} right, that is <b>${Math.round((right / items.length) * 100)} %</b>.${ok ? '' : ` You need ${PASS * 100} %. Look at the lesson again, or try right away.`}`;
        again.className = over && !ok ? 'go sun' : 'pill';
      };
      list.replaceChildren(...items.map((item, n) => {
        const div = document.createElement('div');
        div.className = 'q';
        div.innerHTML = `<b>Q${n + 1}. ${item.q}</b><div class="opts">${mixed(item.o.map((text, i) => ({ text, i }))).map(({ text, i }, k) => `<button data-i="${i}">${'ABCD'[k]}. ${text}</button>`).join('')}</div><div class="why" aria-live="polite"></div>`;
        const buttons = [...div.querySelectorAll('button')], why = div.querySelector('.why')!, answer = buttons.find((b) => Number(b.dataset.i) === item.a)!;
        buttons.forEach((b) => (b.onclick = () => {
          const ok = b === answer;
          b.classList.add(ok ? 'right' : 'wrong');
          buttons.forEach((x) => { if (x !== b) x.disabled = true; x.onclick = null; });
          b.setAttribute('aria-disabled', 'true');
          why.textContent = ok ? `✅ Correct. ${item.why}` : '❌ Not quite.';
          // the right answer to a missed question only shows once the quiz is passed
          if (!ok) reveal.push(() => { answer.classList.add('right'); why.textContent = `❌ Not quite. ${item.why}`; });
          answered++;
          if (ok) right++;
          show();
          if (answered === items.length) end.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
          if (answered === items.length && right >= enough) { reveal.forEach((f) => f()); passed(stage); }
        }));
        return div;
      }));
      show();
    }
    again.onclick = () => { start(); box.scrollIntoView({ block: 'start' }); list.querySelector('button')!.focus({ preventScroll: true }); };
    start();
  });
}
export function flips(words: [string, string, string][], id = 'flips') {
  $(id).innerHTML = words.map(([e, w, d]) => `<button class="flip" aria-label="${w}: ${d}"><div class="in"><div class="f"><div><i>${e}</i>${w}</div></div><div class="b">${d}</div></div></button>`).join('');
  $(id).querySelectorAll('.flip').forEach((f) => f.addEventListener('click', () => f.classList.toggle('on')));
}
