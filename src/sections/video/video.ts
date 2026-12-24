/**
 * Reprodução do vídeo da seção 3.
 * - Começa a baixar só quando a seção está a ~1 tela de distância.
 * - Toca quando visível e pausa fora da tela (economiza bateria/CPU).
 * - Se a pessoa pausar, respeitamos: não volta a tocar sozinho.
 * - Com "reduzir movimento" não toca automaticamente; o botão inicia.
 */
import { prefersReducedMotion } from '../../lib/motion';

export function initVideo(root: HTMLElement): void {
  const video = root.querySelector<HTMLVideoElement>('[data-video]');
  const toggle = root.querySelector<HTMLButtonElement>('[data-video-toggle]');
  if (!video || !toggle) return;
  // Rótulos vêm do HTML (config/content.ts), sem duplicar texto no JS.
  const labels = { play: toggle.dataset['labelPlay'] ?? '', pause: toggle.dataset['labelPause'] ?? '' };

  let visible = false;
  let userPaused = prefersReducedMotion();

  const sync = (): void => {
    const playing = !video.paused;
    toggle.dataset['state'] = playing ? 'playing' : 'paused';
    toggle.setAttribute('aria-label', playing ? labels.pause : labels.play);
  };

  const play = (): void => {
    // A promessa rejeita se o navegador bloquear o autoplay: tratamos aqui
    // para não gerar erro no console e o botão continua mostrando "play".
    video.play().catch(() => sync());
  };

  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);

  // Pré-carregamento antecipado.
  new IntersectionObserver(
    ([entry], obs) => {
      if (entry?.isIntersecting) {
        video.preload = 'auto';
        obs.disconnect();
      }
    },
    { rootMargin: '100% 0px' },
  ).observe(root);

  // Tocar / pausar conforme a visibilidade.
  new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !userPaused) play();
      else if (!visible) video.pause();
    },
    { threshold: 0.2 },
  ).observe(root);

  toggle.addEventListener('click', () => {
    if (video.paused) {
      userPaused = false;
      play();
    } else {
      userPaused = true;
      video.pause();
    }
  });

  sync();
}
