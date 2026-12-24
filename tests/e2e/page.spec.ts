import { expect, test, type Page } from '@playwright/test';

/** Falha o teste se houver qualquer erro no console ou exceção na página
 *  (inclui violações de CSP, que o Chrome reporta como erro de console). */
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function scrollToY(page: Page, y: number): Promise<void> {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
  // Dois frames: o rAF do loop de scroll + a transição do IntersectionObserver.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function sectionTop(page: Page, id: string): Promise<number> {
  return page.evaluate(
    (sid) => document.getElementById(sid)!.getBoundingClientRect().top + window.scrollY,
    id,
  );
}

test.describe('geral', () => {
  test('carrega sem erros de console/CSP', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await scrollToY(page, 99999);
    await page.waitForTimeout(500);
    await scrollToY(page, 0);
    expect(errors).toEqual([]);
  });

  test('não há rolagem lateral da página', async ({ page }) => {
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('botões pendentes: clique não navega, não pula e não gera erro', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    // Inclui botões da navegação escondida: o clique é disparado no próprio
    // elemento (como teclado/leitor de tela faria), sem depender da posição.
    const pending = page.locator('[data-pending]');
    const count = await pending.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const btn = pending.nth(i);
      const before = await page.evaluate(() => ({ url: location.href, y: window.scrollY }));
      await btn.evaluate((el: HTMLElement) => el.click());
      await page.waitForTimeout(150);
      const after = await page.evaluate(() => ({ url: location.href, y: window.scrollY }));
      expect(after.url).toBe(before.url);
      expect(Math.abs(after.y - before.y)).toBeLessThan(2);
    }
    expect(errors).toEqual([]);
  });

  test('"Assistir vídeo completo" abre o Instagram em nova aba com rel seguro', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('[data-action="watchFullVideo"]');
    await expect(link).toHaveAttribute('href', /instagram\.com\/reel\/DgoAs7kzTln/);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'comportamentos de mouse');

  test('navegação: escondida no Hero, aparece na seção 2, recolhe ao voltar', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('[data-nav]');
    await expect(nav).toHaveAttribute('data-visible', 'false');
    expect((await nav.boundingBox())!.y).toBeLessThan(0);

    await scrollToY(page, await sectionTop(page, 'o-que-e'));
    await expect(nav).toHaveAttribute('data-visible', 'true');
    await expect.poll(async () => (await nav.boundingBox())!.y).toBeGreaterThanOrEqual(0);

    await scrollToY(page, 0);
    await expect(nav).toHaveAttribute('data-visible', 'false');
    await expect.poll(async () => (await nav.boundingBox())!.y).toBeLessThan(0);
  });

  test('setinha do Hero mostra a barra; Esc e clique fora recolhem', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('[data-nav]');
    const peek = page.locator('[data-nav-peek]');
    await expect(nav).toHaveAttribute('data-visible', 'false');
    await peek.click();
    await expect(nav).toHaveAttribute('data-visible', 'true');
    await expect(peek).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(nav).toHaveAttribute('data-visible', 'false');
    await peek.click();
    await page.mouse.click(600, 600);
    await expect(nav).toHaveAttribute('data-visible', 'false');
    await expect(peek).toHaveAttribute('aria-expanded', 'false');
  });

  test('navegação aparece com foco de teclado mesmo no Hero', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-nav] a').first().focus();
    await expect
      .poll(async () => (await page.locator('[data-nav]').boundingBox())!.y)
      .toBeGreaterThanOrEqual(0);
  });

  test('scroll horizontal: roda move para o lado e libera a página nas pontas', async ({ page }) => {
    await page.goto('/');
    const viewport = page.locator('[data-hs-viewport]');
    await viewport.scrollIntoViewIfNeeded();
    await scrollToY(page, (await sectionTop(page, 'o-que-e')) - 40);
    const box = (await viewport.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);

    const pageY0 = await page.evaluate(() => window.scrollY);
    const max = await viewport.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(max).toBeGreaterThan(0);

    // Desce a roda: conteúdo anda para a direita e a página NÃO rola.
    await page.mouse.wheel(0, 120);
    await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(10);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageY0);

    // Continua até o fim; daí em diante a página volta a rolar.
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 120);
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollLeft), { timeout: 4000 })
      .toBeGreaterThanOrEqual(max - 1);
    await page.mouse.wheel(0, 200);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(pageY0);

    // Volta: rolar para cima com o mouse no retângulo traz o conteúdo de volta…
    await scrollToY(page, (await sectionTop(page, 'o-que-e')) - 40);
    const yLoop = await page.evaluate(() => window.scrollY);
    const box2 = (await viewport.boundingBox())!;
    await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
    // Primeiros giros para cima: o conteúdo volta e a página fica parada.
    await page.mouse.wheel(0, -120);
    await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeLessThan(max - 10);
    expect(await page.evaluate(() => window.scrollY)).toBe(yLoop);
    // Ao chegar ao início, os giros seguintes voltam a rolar a página.
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -120);
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollLeft), { timeout: 4000 })
      .toBeLessThanOrEqual(1);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(yLoop);
  });

  test('scroll horizontal: arrastar o puxador move o conteúdo', async ({ page }) => {
    await page.goto('/');
    const viewport = page.locator('[data-hs-viewport]');
    const thumb = page.locator('[data-hs-thumb]');
    await thumb.scrollIntoViewIfNeeded();
    const t = (await thumb.boundingBox())!;
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
    await page.mouse.down();
    await page.mouse.move(t.x + t.width / 2 + 120, t.y + t.height / 2, { steps: 8 });
    await page.mouse.up();
    expect(await viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(20);
  });

  test('vídeo em destaque escurece as outras seções e desfaz ao sair', async ({ page }) => {
    await page.goto('/');
    const dimOpacity = (): Promise<number> =>
      page.evaluate(() => Number(getComputedStyle(document.getElementById('o-que-e')!, '::after').opacity));

    expect(await dimOpacity()).toBe(0);
    await scrollToY(page, await sectionTop(page, 'video'));
    await expect(page.locator('html')).toHaveAttribute('data-spotlight-active', '');
    await expect.poll(dimOpacity).toBeGreaterThan(0.95);
    // O próprio vídeo não tem véu.
    const videoDim = await page.evaluate(
      () => getComputedStyle(document.getElementById('video')!, '::after').content,
    );
    expect(videoDim === 'none' || videoDim === 'normal').toBe(true);

    await scrollToY(page, 0);
    await expect(page.locator('html')).not.toHaveAttribute('data-spotlight-active');
    await expect.poll(dimOpacity).toBeLessThan(0.05);
  });

  test('Hero: estudantes sobem e o palco acompanha o scroll; tudo volta ao topo', async ({ page }) => {
    await page.goto('/');
    const ty = (sel: string): Promise<number> =>
      page.evaluate((s) => new DOMMatrix(getComputedStyle(document.querySelector(s)!).transform).m42, sel);
    await scrollToY(page, 300);
    expect(await ty('[data-hero-depth]')).toBeLessThan(-5);
    expect(await ty('[data-hero-stage]')).toBeGreaterThan(50);
    await scrollToY(page, 0);
    expect(Math.abs(await ty('[data-hero-depth]'))).toBeLessThan(0.5);
    expect(Math.abs(await ty('[data-hero-stage]'))).toBeLessThan(0.5);
  });

  test('Hero: estudantes seguem o mouse de leve e o painel vai ao contrário', async ({ page }) => {
    await page.goto('/');
    const tx = (sel: string): Promise<number> =>
      page.evaluate((s) => new DOMMatrix(getComputedStyle(document.querySelector(s)!).transform).m41, sel);
    const vw = page.viewportSize()!.width;
    await page.mouse.move(vw - 5, 300);
    await expect.poll(() => tx('[data-hero-depth]')).toBeGreaterThan(3);
    const people = await tx('[data-hero-depth]');
    expect(people).toBeLessThan(15); // sutil
    expect(await tx('.hero__frame')).toBeLessThan(0);
  });

  test('roda do mouse rola suave: passa por posições intermediárias e chega ao destino', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(300, 200);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(60);
    const mid = await page.evaluate(() => window.scrollY);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400);
  });

  test('mapa 3D abre ao carregar e inclina com o mouse', async ({ page }) => {
    await page.goto('/');
    const map = page.locator('[data-map3d]');
    await expect(map).toHaveClass(/is-open/);
    await page.mouse.move(5, 5);
    const tilt = (): Promise<string> =>
      page.locator('[data-map3d-tilt]').evaluate((el) => el.style.transform);
    await expect.poll(tilt).toContain('rotateY(-');
  });

  test('curvas vivas: canvas fixo por cima, sem bloquear cliques, e desenhado', async ({ page }) => {
    await page.goto('/');
    const canvas = page.locator('[data-living-line]');
    const style = await canvas.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { position: cs.position, pointer: cs.pointerEvents };
    });
    expect(style).toEqual({ position: 'fixed', pointer: 'none' });
    // Depois do traçado inicial há pixels da cor da linha no canvas.
    await page.waitForTimeout(2600);
    const inked = await canvas.evaluate((el: HTMLCanvasElement) => {
      const data = el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 4 * 16) if ((data[i] ?? 0) > 200) n += 1;
      return n;
    });
    expect(inked).toBeGreaterThan(50);
    // O botão sob a área do canvas continua clicável.
    await page.locator('.hero__join').click({ trial: true });
  });
});

test.describe('movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('vídeo sem autoplay, Hero sem parallax', async ({ page }) => {
    await page.goto('/');
    await scrollToY(page, 300);
    const stage = await page.evaluate(
      () => new DOMMatrix(getComputedStyle(document.querySelector('[data-hero-stage]')!).transform).m42,
    );
    expect(stage).toBe(0);
    // Mapa já aberto, sem animação.
    await expect(page.locator('[data-map3d]')).toHaveClass(/is-open/);
    await scrollToY(page, await sectionTop(page, 'video'));
    await page.waitForTimeout(400);
    expect(await page.locator('[data-video]').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  });
});

test.describe('celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'só no celular');

  test('menu abre em tela cheia, leva à seção e fecha', async ({ page }) => {
    await page.goto('/');
    await scrollToY(page, await sectionTop(page, 'o-que-e'));
    await page.locator('[data-menu-open]').click();
    const menu = page.locator('#nav-menu');
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Início' }).click();
    await expect(menu).toBeHidden();
  });

  test('retângulo tem conteúdo rolável para o lado', async ({ page }) => {
    await page.goto('/');
    const viewport = page.locator('[data-hs-viewport]');
    const max = await viewport.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(max).toBeGreaterThan(0);
    await viewport.evaluate((el) => el.scrollTo({ left: 200 }));
    await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });
});
