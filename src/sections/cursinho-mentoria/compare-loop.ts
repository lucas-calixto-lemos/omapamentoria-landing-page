/**
 * As duas animações de "Cursinho ≠ Mentoria" tocam como um GIF só:
 * - começam juntas e terminam juntas (os arquivos têm a mesma duração; ver
 *   scripts/media/encode-loops.mjs) e, se uma escorregar, volta para o tempo
 *   da primeira;
 * - perto do fim, as duas somem num fade para o branco do fundo; recomeçam do
 *   primeiro quadro e reaparecem com o mesmo fade. Por quê: o último quadro
 *   (cena aberta) e o primeiro (close na mão) são muito diferentes, e um corte
 *   seco daria um "pulo" visível; o fade para o fundo some com a emenda;
 * - só baixam perto da tela e pausam fora dela (bateria/CPU);
 * - botão de pausa (WCAG 2.2.2: movimento automático com mais de 5 s) e, com
 *   "reduzir movimento", não tocam sozinhas: mostram o último quadro, que já
 *   resume a diferença.
 */
import { prefersReducedMotion } from '../../lib/motion';

/** Tempo do fade (s). O CSS usa o mesmo valor via --loop-fade. */
export const LOOP_FADE_S = 0.6;
/** Diferença máxima tolerada entre as duas animações antes de realinhar (s). */
const MAX_DRIFT_S = 0.08;

export function initCompareLoop(root: HTMLElement): void {
  const videos = [...root.querySelectorAll<HTMLVideoElement>('[data-loop-video]')];
  const toggle = root.querySelector<HTMLButtonElement>('[data-loop-toggle]');
  const [leader] = videos;
  if (!leader || !toggle) return;
  const labels = { play: toggle.dataset['labelPlay'] ?? '', pause: toggle.dataset['labelPause'] ?? '' };

  root.style.setProperty('--loop-fade', `${LOOP_FADE_S}s`);
  const reduced = prefersReducedMotion();
  if (reduced) {
    for (const v of videos) if (v.dataset['posterEnd']) v.poster = v.dataset['posterEnd'];
  }

  let visible = false;
  let userPaused = reduced;
  let playing = false;
  let restarting = false;
  let frame = 0;

  const sync = (): void => {
    toggle.dataset['state'] = playing ? 'playing' : 'paused';
    toggle.setAttribute('aria-label', playing ? labels.pause : labels.play);
  };

  const setFade = (out: boolean): void => {
    root.toggleAttribute('data-loop-out', out);
  };

  // Uma leitura por quadro, só enquanto toca: dispara o fade de saída e
  // corrige o descompasso entre as duas.
  const tick = (): void => {
    if (!playing) return;
    const left = leader.duration - leader.currentTime;
    if (Number.isFinite(left) && left <= LOOP_FADE_S) setFade(true);
    for (const v of videos) {
      if (v !== leader && !v.ended && Math.abs(v.currentTime - leader.currentTime) > MAX_DRIFT_S) {
        v.currentTime = leader.currentTime;
      }
    }
    frame = requestAnimationFrame(tick);
  };

  const play = (): void => {
    playing = true;
    sync();
    Promise.all(videos.map((v) => v.play())).catch(() => {
      // Autoplay bloqueado pelo navegador: fica parado, botão mostra "play".
      playing = false;
      for (const v of videos) v.pause();
      sync();
    });
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  };

  const pause = (): void => {
    playing = false;
    for (const v of videos) v.pause();
    cancelAnimationFrame(frame);
    sync();
  };

  // Recomeço: espera as duas terminarem, volta ao 1º quadro e só toca quando
  // as duas estiverem prontas, para saírem juntas.
  const restart = async (): Promise<void> => {
    if (restarting) return;
    restarting = true;
    await Promise.all(
      videos.map(
        (v) =>
          new Promise<void>((done) => {
            v.addEventListener('seeked', () => done(), { once: true });
            v.currentTime = 0;
          }),
      ),
    );
    restarting = false;
    setFade(false);
    if (playing) play();
  };

  for (const v of videos) {
    v.addEventListener('ended', () => {
      if (videos.every((x) => x.ended)) void restart();
    });
  }

  new IntersectionObserver(
    ([entry], obs) => {
      if (entry?.isIntersecting) {
        for (const v of videos) v.preload = 'auto';
        obs.disconnect();
      }
    },
    { rootMargin: '100% 0px' },
  ).observe(root);

  new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !userPaused) play();
      else if (!visible && playing) pause();
    },
    { threshold: 0.15 },
  ).observe(root);

  toggle.addEventListener('click', () => {
    userPaused = playing;
    if (playing) pause();
    else play();
  });

  sync();
}
