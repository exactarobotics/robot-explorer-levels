// The quizzes and word cards of both guides.
import { $, progress } from './common.ts';

export type Question = { q: string; o: string[]; a: number; why: string };

/** The planar guide: fills every quiz on the page. `earn(stage)` is called when a stage's questions are all right. */
export function quizzes(all: Question[][], earn: (stage: number) => void) {
  document.querySelectorAll<HTMLElement>('.quiz').forEach((box) => {
    const stage = Number(box.dataset.stage), right = new Set<number>();
    const check = () => { if (right.has(0) && right.has(1) && (progress.level < 3 || right.has(2))) earn(stage); };
    all[stage - 1].forEach((item, n) => {
      const div = document.createElement('div');
      div.className = n === 2 ? 'q deep' : 'q';
      div.innerHTML = `<b>Q${n + 1}. ${item.q}</b><div class="opts">${item.o.map((o, i) => `<button data-i="${i}">${'ABCD'[i]}. ${o}</button>`).join('')}</div><div class="why" aria-live="polite"></div>`;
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
/** Basic and Intermediate: answers in a new order each time, a score for the first tries, and another go. */
export function scoredQuizzes(all: Question[][], earn: (stage: number) => void) {
  const mixed = <T>(list: T[]) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  document.querySelectorAll<HTMLElement>('.quiz').forEach((box) => {
    const stage = Number(box.dataset.stage), items = all[stage - 1], list = document.createElement('div'), end = document.createElement('div');
    end.className = 'quiz-end';
    end.innerHTML = '<span aria-live="polite"></span><button class="pill" hidden>↺ Try again</button>';
    box.append(list, end);
    const score = end.querySelector('span')!, again = end.querySelector('button')!;
    function start() {
      let solved = 0, first = 0;
      const show = () => {
        const done = solved === items.length;
        again.hidden = !done;
        score.innerHTML = !done ? `${solved} of ${items.length} solved` : `${first === items.length ? '🌟 <b>Perfect!</b>' : '🎉 <b>Solved!</b>'} ${first} of ${items.length} right at the first try.`;
      };
      list.replaceChildren(...items.map((item, n) => {
        const div = document.createElement('div');
        let missed = false;
        div.className = 'q';
        div.innerHTML = `<b>Q${n + 1}. ${item.q}</b><div class="opts">${mixed(item.o.map((text, i) => ({ text, i }))).map(({ text, i }, k) => `<button data-i="${i}">${'ABCD'[k]}. ${text}</button>`).join('')}</div><div class="why" aria-live="polite"></div>`;
        const buttons = [...div.querySelectorAll('button')], why = div.querySelector('.why')!;
        buttons.forEach((b) => (b.onclick = () => {
          if (Number(b.dataset.i) !== item.a) {
            missed = true;
            b.classList.add('wrong');
            b.setAttribute('aria-disabled', 'true');
            why.textContent = '❌ Not quite. Look at the theory above and try another answer.';
            return;
          }
          if (b.classList.contains('right')) return;
          b.classList.add('right');
          buttons.forEach((x) => { if (x !== b) { x.classList.remove('wrong'); x.disabled = true; } });
          why.textContent = `✅ Correct. ${item.why}`;
          solved++;
          if (!missed) first++;
          show();
          if (solved === items.length) earn(stage);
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
