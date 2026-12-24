// The quizzes and word cards of both guides.
import { $, progress } from './common.ts';

export type Question = { q: string; o: string[]; a: number; why: string };

/** Fills every quiz on the page. `earn(stage)` is called when a stage's questions are all right. */
export function quizzes(all: Question[][], earn: (stage: number) => void, everyone = false) {
  document.querySelectorAll<HTMLElement>('.quiz').forEach((box) => {
    const stage = Number(box.dataset.stage), right = new Set<number>();
    const check = () => { if (right.has(0) && right.has(1) && ((!everyone && progress.level < 3) || right.has(2))) earn(stage); };
    all[stage - 1].forEach((item, n) => {
      const div = document.createElement('div');
      div.className = n === 2 && !everyone ? 'q deep' : 'q';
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
export function flips(words: [string, string, string][], id = 'flips') {
  $(id).innerHTML = words.map(([e, w, d]) => `<button class="flip" aria-label="${w}: ${d}"><div class="in"><div class="f"><div><i>${e}</i>${w}</div></div><div class="b">${d}</div></div></button>`).join('');
  $(id).querySelectorAll('.flip').forEach((f) => f.addEventListener('click', () => f.classList.toggle('on')));
}
