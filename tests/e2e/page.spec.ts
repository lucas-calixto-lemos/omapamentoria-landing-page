import { expect, test, type Page } from '@playwright/test';
import { APPROVED } from '../../src/config/approved';
import { GRID_ON } from '../../src/config/grid';

/** O mapa 3D saiu da página por enquanto (vai ser reposicionado; nada foi
 *  apagado). Volte para `true` quando o <MapBridge /> voltar ao index.astro. */
const MAP_ON_PAGE = false;
/** A versão ANTIGA de "O que é" (retângulo com scroll horizontal) e o Vídeo
 *  saíram da página. A "O que é" atual (Cursinho ≠ Mentoria) tem testes
 *  próprios no fim do arquivo. Volte para `true` se a antiga voltar. */
const WHAT_IS_ON_PAGE = false;
const VIDEO_ON_PAGE = false;
/** Bot fora do Hero por enquanto (SHOW_BOT em Hero.astro). */
const BOT_ON_PAGE = false;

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

  test('aprovados: todos os cards com foto carregada; atalho de moldura fora do build', async ({ page }) => {
    await page.goto('/');
    await scrollToY(page, await sectionTop(page, 'aprovados'));
    // Só a lista original (as cópias da corrente são decorativas).
    const cards = page.locator('[data-marquee-group] [data-approved-card]');
    await expect(cards).toHaveCount(APPROVED.length);
    // A corrente nunca para, então não dá para rolar até cada card: baixamos
    // a foto de cada um direto.
    for (let i = 0; i < APPROVED.length; i++) {
      const src = await cards
        .nth(i)
        .locator('img')
        .evaluate((el: HTMLImageElement) => el.currentSrc || el.src);
      const res = await page.request.get(src);
      expect(res.ok(), src).toBe(true);
      expect(res.headers()['content-type'], src).toMatch(/^image\//);
    }
    // O atalho do dev (clique no "O" do logo liga/desliga a grade) não vai
    // para o build: a grade segue como em config/grid.ts.
    const logo = (await page.locator('[data-nav] .nav__brand img').boundingBox())!;
    await page.mouse.click(logo.x + logo.width * 0.3, logo.y + logo.height / 2);
    await expect(cards.first()).toHaveAttribute('data-variant', '3d');
    if (GRID_ON) await expect(page.locator('html')).toHaveAttribute('data-grid', '');
    else await expect(page.locator('html')).not.toHaveAttribute('data-grid');
  });

  test('duas versões: com grade (sem vidro, sem pontas esmaecidas) e sem grade (intacta)', async ({
    page,
  }) => {
    await page.goto('/');
    const look = () =>
      page.evaluate(() => ({
        // Vidro no Hero (HERO_BLEED) e na corrente (STRIP_GLASS): desligados.
        glass: document.querySelectorAll('.hero__bleed, .hero__glass, .approved__glass').length,
        mask: getComputedStyle(document.querySelector('.approved__strip')!).maskImage,
        lines: getComputedStyle(document.body).backgroundImage,
      }));
    await page.evaluate(() => document.documentElement.setAttribute('data-grid', ''));
    const on = await look();
    expect(on.glass).toBe(0);
    expect(on.mask).toBe('none');
    expect(on.lines).toContain('linear-gradient'); // a grade continua
    await page.evaluate(() => document.documentElement.removeAttribute('data-grid'));
    const off = await look();
    expect(off.mask).toContain('linear-gradient'); // pontas esmaecidas de volta
    expect(off.lines).toBe('none');
  });

  test('grade: linhas verticais nas bordas do painel do Hero, sem cobrir nada', async ({ page }) => {
    test.skip(!GRID_ON, 'grade desligada em config/grid.ts');
    await page.goto('/');
    const panel = (await page.locator('.hero__frame').boundingBox())!;
    const lines = await page.evaluate(() => getComputedStyle(document.body).backgroundImage);
    expect(lines).toContain('linear-gradient');
    // As linhas são só fundo: não entram na frente de cliques.
    const hit = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.tagName,
      [panel.x - 0.5, panel.y + 10],
    );
    expect(hit).not.toBeUndefined();
    expect(panel.x).toBeGreaterThan(0);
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
    test.skip(!VIDEO_ON_PAGE, 'vídeo fora da página por enquanto');
    await page.goto('/');
    const link = page.locator('[data-action="watchFullVideo"]');
    await expect(link).toHaveAttribute('href', /instagram\.com\/reel\/DgoAs7kzTln/);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

/** Giros dos xis do Hero (animação CSS `hero-x-spin`), com o atraso de cada um. */
const xSpins = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => (a as CSSAnimation).animationName === 'hero-x-spin')
      .map((a) => Number((a.effect as KeyframeEffect).getTiming().delay)),
  );

test.describe('bot no Hero', () => {
  test.skip(!BOT_ON_PAGE, 'bot fora da página por enquanto');
  const center = (page: Page): Promise<{ x: number; y: number }> =>
    page.locator('[data-hero-bot]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });

  test('nasce à esquerda, passa por baixo do botão e termina à direita do título', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-hero-bot]')).toBeVisible({ timeout: 10_000 });
    const title = (await page.locator('.hero__title').boundingBox())!;
    const button = (await page.locator('.hero__primary').boundingBox())!;
    expect((await center(page)).x).toBeLessThan(title.x);

    let lowest = 0;
    await expect
      .poll(
        async () => {
          const c = await center(page);
          if (c.x > button.x && c.x < button.x + button.width) lowest = Math.max(lowest, c.y);
          return c.x;
        },
        { timeout: 15_000, intervals: [60] },
      )
      .toBeGreaterThan(title.x + title.width);
    expect(lowest).toBeGreaterThan(button.y + button.height);
  });

  test('é decorativo: não recebe clique nem aparece para o leitor de tela', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-hero-bot]')).toHaveAttribute('aria-hidden', 'true');
    expect(await page.locator('.hero__sky').evaluate((el) => getComputedStyle(el).pointerEvents)).toBe(
      'none',
    );
  });
});

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'comportamentos de mouse');

  test('navegação: sempre no topo e sem sombra, também ao rolar', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('[data-nav]');
    expect((await nav.boundingBox())!.y).toBe(0);
    await scrollToY(page, 600);
    await page.waitForTimeout(300);
    expect((await nav.boundingBox())!.y).toBe(0);
    expect(await nav.evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none');
  });

  test('navegação: hover deixa o link azul, sem sublinhado, e afasta os vizinhos', async ({ page }) => {
    await page.goto('/');
    const links = page.locator('.nav__links .nav-link');
    const box = (await links.nth(2).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect
      .poll(() => links.nth(2).evaluate((el) => getComputedStyle(el).color))
      .toBe('rgb(0, 128, 255)');
    const shift = (i: number): Promise<number> =>
      page.evaluate(
        (n) => new DOMMatrix(getComputedStyle(document.querySelectorAll('.nav__links li')[n]!).transform).m41,
        i,
      );
    await expect.poll(() => shift(1)).toBeLessThan(-3);
    await expect.poll(() => shift(3)).toBeGreaterThan(3);
    expect(await links.nth(2).evaluate((el) => getComputedStyle(el, '::after').content)).toMatch(
      /none|normal/,
    );
  });

  test('botões: hover cresce e afasta o vizinho; "Fazer a mentoria" cresce e afasta mais', async ({
    page,
  }) => {
    await page.goto('/');
    const m = (sel: string): Promise<{ scale: number; x: number; tx: number; ty: number }> =>
      page.evaluate((s) => {
        const c = getComputedStyle(document.querySelector(s)!);
        const t = new DOMMatrix(c.transform);
        const [tx = 0, ty = 0] = c.translate === 'none' ? [] : c.translate.split(' ').map(parseFloat);
        return { scale: t.a, x: t.m41, tx, ty };
      }, sel);
    const center = async (sel: string): Promise<void> => {
      const b = (await page.locator(sel).boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    };
    // Botão comum ("Área do aluno"): cresce 5% e empurra o vizinho 10 px; sem cortina.
    await center('.nav__student');
    await expect.poll(async () => (await m('.nav__student')).scale).toBeGreaterThan(1.03);
    await expect.poll(async () => (await m('.nav__cta')).x).toBeGreaterThan(5);
    expect((await m('.nav__student')).scale).toBeLessThan(1.06);
    await expect(page.locator('.btn__fill')).toHaveCount(0);
    // "Fazer a mentoria": cresce mais e afasta mais, nos dois eixos.
    await center('.hero__primary');
    await expect.poll(async () => (await m('.hero__primary')).scale).toBeGreaterThan(1.06);
    await expect.poll(async () => (await m('.hero__hint')).tx).toBeGreaterThan(10);
    await expect.poll(async () => (await m('.hero__title')).ty).toBeLessThan(-6);
    await expect.poll(async () => (await m('.hero__media')).ty).toBeGreaterThan(6);
  });

  test('foco no hover (só "Fazer a mentoria"): o resto desfoca e só o botão fica nítido', async ({
    page,
  }) => {
    await page.goto('/');
    const filter = (sel: string): Promise<string> =>
      page.evaluate((s) => getComputedStyle(document.querySelector(s)!).filter, sel);
    const box = (await page.locator('.hero__primary').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => filter('.hero__hint')).toContain('blur');
    await expect.poll(() => filter('[data-nav]')).toContain('blur');
    expect(await filter('.hero__primary')).toBe('none');
    // Ao sair, tudo volta a ficar nítido.
    await page.mouse.move(5, 880);
    await expect.poll(() => filter('[data-nav]'), { timeout: 3000 }).toBe('none');
    await expect.poll(() => filter('.hero__hint'), { timeout: 3000 }).toBe('none');
    // Só os botões "Fazer a mentoria": outros botões e os links não desfocam nada.
    for (const sel of ['.nav__student', '.nav__links .nav-link']) {
      const b = (await page.locator(sel).first().boundingBox())!;
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(400);
      expect(await filter('main')).toBe('none');
    }
  });

  test('aprovados: a corrente anda para a esquerda; câmera lenta com o mouse num estudante, pausa com foco', async ({
    page,
  }) => {
    await page.goto('/');
    const strip = page.locator('[data-marquee-strip]');
    await strip.scrollIntoViewIfNeeded();
    await expect(strip).toHaveAttribute('data-marquee', 'on');
    const x = (): Promise<number> =>
      page.evaluate(
        () => new DOMMatrix(getComputedStyle(document.querySelector('[data-marquee-track]')!).transform).m41,
      );
    const speed = async (): Promise<number> => {
      const a = await x();
      await page.waitForTimeout(1000);
      return a - (await x());
    };
    const x0 = await x();
    await expect.poll(x).toBeLessThan(x0 - 10);
    // Cópias existem só para o loop: escondidas do leitor de tela, mas não
    // inertes (o hover dos cards vale nelas também).
    const echo = page.locator('[data-marquee-echo]').first();
    await expect(echo).toHaveAttribute('aria-hidden', 'true');
    expect(await echo.evaluate((el) => (el as HTMLElement).inert)).toBe(false);
    const normal = await speed();
    expect(normal).toBeGreaterThan(30);
    // Mouse num card: fica bem mais lenta, mas não para.
    const card = (await page.locator('[data-marquee-group] li').nth(2).boundingBox())!;
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
    await page.waitForTimeout(800);
    const slow = await speed();
    expect(slow).toBeGreaterThan(0.5);
    expect(slow).toBeLessThan(normal * 0.3);
    // Foco de teclado: pausa (WCAG 2.2.2).
    await page.mouse.move(5, 5);
    await strip.focus();
    await page.waitForTimeout(100);
    expect(Math.abs(await speed())).toBeLessThan(1);
  });

  test('aprovados: hover num estudante: o card cresce e inclina para onde está o mouse, os vizinhos se afastam', async ({
    page,
  }) => {
    await page.goto('/');
    const strip = page.locator('[data-marquee-strip]');
    await strip.scrollIntoViewIfNeeded();
    await expect(strip).toHaveAttribute('data-marquee', 'on');
    const items = page.locator('[data-marquee-group] > li');
    const box = (await items.nth(2).boundingBox())!;
    // Canto de cima, à direita: a direita e o topo vão para trás.
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.1);
    await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * 0.1);
    await page.waitForTimeout(700);
    const state = await page.evaluate(() => {
      const lis = [...document.querySelectorAll('[data-marquee-group] > li')];
      const card = lis[2]!.querySelector<HTMLElement>('[data-approved-card]')!;
      const tr = (el: Element): number =>
        Number(getComputedStyle(el).translate.split(' ')[0]?.replace('px', '') || 0);
      return {
        scale: getComputedStyle(card).getPropertyValue('--s').trim(),
        rx: parseFloat(card.style.getPropertyValue('--rx')),
        ry: parseFloat(card.style.getPropertyValue('--ry')),
        before: tr(lis[1]!),
        after: tr(lis[3]!),
      };
    });
    expect(state.scale).toBe('1.05');
    expect(state.ry).toBeGreaterThan(2.5);
    expect(state.rx).toBeGreaterThan(2.5);
    expect(state.before).toBeLessThan(-8);
    expect(state.after).toBeGreaterThan(8);
  });

  test('scroll horizontal: roda move para o lado e libera a página nas pontas', async ({ page }) => {
    test.skip(!WHAT_IS_ON_PAGE, '"O que é" fora da página por enquanto');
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
    test.skip(!WHAT_IS_ON_PAGE, '"O que é" fora da página por enquanto');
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
    test.skip(!VIDEO_ON_PAGE || !WHAT_IS_ON_PAGE, 'vídeo e "O que é" fora da página por enquanto');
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

  test('Hero: estudantes sobem ao rolar (o resto do Hero rola normal); tudo volta ao topo', async ({
    page,
  }) => {
    await page.goto('/');
    const ty = (sel: string): Promise<number> =>
      page.evaluate((s) => new DOMMatrix(getComputedStyle(document.querySelector(s)!).transform).m42, sel);
    await scrollToY(page, 300);
    expect(await ty('[data-hero-depth]')).toBeLessThan(-5);
    // Sem parallax entre seções: o texto do Hero não tem deslocamento.
    expect(await ty('.hero__copy')).toBe(0);
    await scrollToY(page, 0);
    expect(Math.abs(await ty('[data-hero-depth]'))).toBeLessThan(0.5);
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
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(60);
    const mid = await page.evaluate(() => window.scrollY);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(300);
  });

  test('xis do Hero: fora da página por enquanto (nenhum desenhado, nenhum girando)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero__xfill, .hero__x')).toHaveCount(0);
    expect(await xSpins(page)).toEqual([]);
  });

  // Teste da 4ª versão dos xis, para quando SHOW_X voltar a `true` em Hero.astro:
  // test('xis do Hero: preenchem só as laterais do painel, inteiros e espelhados; 14 giram um de cada vez', async ({
  //   page,
  // }) => {
  //   await page.goto('/');
  //   const delays = await xSpins(page);
  //   expect(delays).toHaveLength(14);
  //   expect(new Set(delays).size).toBe(14);
  //   const r = await page.evaluate(() => {
  //     const panel = document.querySelector('.hero__frame')!.getBoundingClientRect();
  //     const sides = [...document.querySelectorAll('.hero__xfill')].map((box) => {
  //       const clip = box.getBoundingClientRect();
  //       // Só os que aparecem (o bloco corta o resto).
  //       const xs = [...box.querySelectorAll('use')]
  //         .map((u) => u.getBoundingClientRect())
  //         .filter((b) => b.right > clip.left && b.left < clip.right && b.top < clip.bottom);
  //       const inside = xs.every(
  //         (b) => b.left >= clip.left - 0.5 && b.right <= clip.right + 0.5 && b.bottom <= clip.bottom + 0.5,
  //       );
  //       return {
  //         count: xs.length,
  //         inside,
  //         top: Math.min(...xs.map((b) => b.top)),
  //         bottom: Math.max(...xs.map((b) => b.bottom)),
  //         left: clip.left,
  //         right: clip.right,
  //       };
  //     });
  //     return { panel: panel.toJSON() as DOMRect, sides, vw: document.documentElement.clientWidth };
  //   });
  //   const [left, right] = r.sides;
  //   expect(left!.count).toBeGreaterThan(9);
  //   expect(right!.count).toBe(left!.count);
  //   for (const side of r.sides) {
  //     expect(side.inside).toBe(true);
  //     // Nada em cima nem embaixo do painel, nada fora da tela.
  //     expect(side.top).toBeGreaterThanOrEqual(r.panel.top - 1);
  //     expect(side.bottom).toBeLessThanOrEqual(r.panel.bottom + 1);
  //     expect(side.left).toBeGreaterThanOrEqual(0);
  //     expect(side.right).toBeLessThanOrEqual(r.vw);
  //   }
  // });

  test('mapa 3D abre ao carregar e inclina com o mouse', async ({ page }) => {
    test.skip(!MAP_ON_PAGE, 'mapa 3D fora da página por enquanto');
    await page.goto('/');
    const map = page.locator('[data-map3d]');
    await expect(map).toHaveClass(/is-open/);
    await page.mouse.move(5, 5);
    const tilt = (): Promise<string> =>
      page.locator('[data-map3d-tilt]').evaluate((el) => el.style.transform);
    await expect.poll(tilt).toContain('rotateY(-');
  });
});

test.describe('movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('xis do Hero não giram', async ({ page }) => {
    await page.goto('/');
    expect(await xSpins(page)).toEqual([]);
  });

  test('bot parado à direita do título', async ({ page }) => {
    test.skip(!BOT_ON_PAGE, 'bot fora da página por enquanto');
    await page.goto('/');
    const bot = page.locator('[data-hero-bot]');
    await expect(bot).toBeVisible();
    const title = (await page.locator('.hero__title').boundingBox())!;
    const before = (await bot.boundingBox())!;
    expect(before.x + before.width / 2).toBeGreaterThan(title.x + title.width);
    await page.waitForTimeout(500);
    expect(await bot.boundingBox()).toEqual(before);
  });

  test('vídeo sem autoplay, foto do Hero parada', async ({ page }) => {
    await page.goto('/');
    await scrollToY(page, 300);
    const depth = await page.evaluate(
      () => new DOMMatrix(getComputedStyle(document.querySelector('[data-hero-depth]')!).transform).m42,
    );
    expect(depth).toBe(0);
    // Mapa já aberto, sem animação.
    if (MAP_ON_PAGE) await expect(page.locator('[data-map3d]')).toHaveClass(/is-open/);
    if (VIDEO_ON_PAGE) {
      await scrollToY(page, await sectionTop(page, 'video'));
      await page.waitForTimeout(400);
      expect(await page.locator('[data-video]').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    }
  });

  test('aprovados: corrente parada, sem cópias, faixa vira rolagem lateral', async ({ page }) => {
    await page.goto('/');
    const strip = page.locator('[data-marquee-strip]');
    await strip.scrollIntoViewIfNeeded();
    await expect(strip).not.toHaveAttribute('data-marquee');
    await expect(page.locator('[data-marquee-echo]')).toHaveCount(0);
    expect(await page.locator('[data-marquee-track]').evaluate((el) => getComputedStyle(el).transform)).toBe(
      'none',
    );
    // Sem animação, a faixa é uma rolagem lateral comum (quando não couber).
    expect(await strip.evaluate((el) => getComputedStyle(el).overflowX)).toBe('auto');
  });
});

test.describe('celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'só no celular');

  // Hoje nenhum item do menu tem seção na página (todos pendentes): o teste
  // abre e fecha pelo botão. Quando um item voltar a ser âncora, teste o clique nele.
  test('menu abre em tela cheia e fecha', async ({ page }) => {
    await page.goto('/');
    await scrollToY(page, await sectionTop(page, 'aprovados'));
    await page.locator('[data-menu-open]').click();
    const menu = page.locator('#nav-menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByText('Área do aluno').first()).toBeVisible();
    await page.locator('[data-menu-close]').click();
    await expect(menu).toBeHidden();
  });

  test('retângulo tem conteúdo rolável para o lado', async ({ page }) => {
    test.skip(!WHAT_IS_ON_PAGE, '"O que é" fora da página por enquanto');
    await page.goto('/');
    const viewport = page.locator('[data-hs-viewport]');
    const max = await viewport.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(max).toBeGreaterThan(0);
    await viewport.evaluate((el) => el.scrollTo({ left: 200 }));
    await expect.poll(() => viewport.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });
});

test.describe('O que é: Mentoria | Cursinho', () => {
  const state = (page: Page) =>
    page.evaluate(() => {
      const vid = (k: string) => document.querySelector<HTMLVideoElement>(`[data-swap-video="${k}"]`)!;
      const shown = (k: string) =>
        Number(getComputedStyle(document.querySelector(`[data-swap-media][data-key="${k}"]`)!).opacity);
      return {
        mode: document.querySelector<HTMLElement>('[data-swap]')!.dataset['mode'],
        shown: { mentoria: shown('mentoria'), cursinho: shown('cursinho') },
        playing: { mentoria: !vid('mentoria').paused, cursinho: !vid('cursinho').paused },
        t: { mentoria: vid('mentoria').currentTime, cursinho: vid('cursinho').currentTime },
        loop: vid('mentoria').loop && vid('cursinho').loop,
        mask: getComputedStyle(vid('mentoria')).maskImage,
        inert: {
          mentoria: document.getElementById('texto-mentoria')!.hasAttribute('inert'),
          cursinho: document.getElementById('texto-cursinho')!.hasAttribute('inert'),
        },
      };
    });

  test('abre em Mentoria tocando em loop direto; Cursinho entra no lugar e toca do início', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page.locator('.notch')).toHaveCount(0); // sem o divisor
    await page.locator('[data-swap]').scrollIntoViewIfNeeded();
    await expect.poll(async () => (await state(page)).playing.mentoria).toBe(true);
    const a = await state(page);
    expect(a.mode).toBe('mentoria');
    expect(a.loop).toBe(true); // recomeça direto, sem fade
    expect(a.mask).toBe('none'); // sem borda esfumada
    expect(a.shown).toEqual({ mentoria: 1, cursinho: 0 });
    expect(a.playing.cursinho).toBe(false);
    expect(a.inert).toEqual({ mentoria: false, cursinho: true });

    await page.click('#modo-cursinho');
    await expect(page.locator('#modo-cursinho')).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(1200);
    const b = await state(page);
    expect(b.mode).toBe('cursinho');
    expect(b.shown).toEqual({ mentoria: 0, cursinho: 1 });
    expect(b.playing).toEqual({ mentoria: false, cursinho: true });
    expect(b.t.cursinho).toBeLessThan(2); // do início
    expect(b.inert).toEqual({ mentoria: true, cursinho: false });
    // "Conhecer mentores" só aparece em Mentoria (vai junto com o texto).
    await expect(page.locator('#texto-cursinho .split__mentors')).toHaveCount(0);

    await page.locator('#modo-cursinho').press('ArrowLeft');
    await expect(page.locator('#modo-mentoria')).toBeFocused();
    await expect.poll(async () => (await state(page)).mode).toBe('mentoria');
    expect(errors).toEqual([]);
  });

  test('a animação passa por baixo do toggle; mentores com fotos e "+3"; pausa e retoma', async ({
    page,
  }) => {
    await page.goto('/');
    const toggle = page.locator('[data-loop-toggle]');
    await toggle.scrollIntoViewIfNeeded();
    const [tabs, stage] = await Promise.all([
      page.locator('[role="tablist"]').boundingBox(),
      page.locator('.split__stage').boundingBox(),
    ]);
    expect(tabs!.y).toBeLessThan(stage!.y + stage!.height); // sobreposto à animação…
    const onTop = await page.evaluate(() => {
      const r = document.querySelector('[role="tablist"]')!.getBoundingClientRect();
      return (
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[role="tablist"]') !==
        null
      );
    });
    expect(onTop).toBe(true); // …e por cima dela

    const avatars = page.locator('#texto-mentoria .split__avatar');
    await expect(avatars).toHaveCount(4);
    await expect(avatars.last()).toHaveText('+3');
    await expect(page.locator('[data-action="meetMentors"]')).toHaveText('Conhecer mentores');

    await expect(toggle).toHaveAttribute('data-state', 'playing');
    await toggle.click();
    await expect(toggle).toHaveAttribute('data-state', 'paused');
    expect((await state(page)).playing.mentoria).toBe(false);
    await toggle.click();
    await expect.poll(async () => (await state(page)).playing.mentoria).toBe(true);
    await expect(page.locator('a[href$="#o-que-e"]', { hasText: 'O que é' }).first()).toBeAttached();
  });

  test('reduzir movimento: não toca sozinho', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/');
    await page.locator('[data-swap]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    expect((await state(page)).playing).toEqual({ mentoria: false, cursinho: false });
    await ctx.close();
  });
});

test.describe('fade de entrada', () => {
  test('Hero entra com fade ao abrir; blocos abaixo da tela entram ao aparecer, uma vez só', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    const heroAnim = await page.evaluate(() =>
      ['.hero__title', '.hero__lead', '.hero__actions', '.hero__media'].map(
        (s) => getComputedStyle(document.querySelector(s)!).animationName,
      ),
    );
    expect(heroAnim).toEqual(['reveal-in', 'reveal-in', 'reveal-in', 'reveal-in']);

    // A seção "O que é" começa abaixo da tela: escondida até aparecer.
    const title = page.locator('.split__title');
    await expect(title).toHaveAttribute('data-reveal-pending', '');
    expect(await title.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
    await title.scrollIntoViewIfNeeded();
    await expect(title).not.toHaveAttribute('data-reveal-pending');
    await expect.poll(() => title.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    await expect(title).not.toHaveAttribute('data-revealing'); // limpo ao terminar
    expect(errors).toEqual([]);
  });

  test('reduzir movimento: nada é escondido nem animado', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page.locator('[data-reveal-pending]')).toHaveCount(0);
    expect(
      await page.evaluate(() => getComputedStyle(document.querySelector('.hero__title')!).animationName),
    ).toBe('none');
    await ctx.close();
  });
});

test('O que é: o zoom acompanha a animação (menor no close, maior na cena final)', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-swap]').scrollIntoViewIfNeeded();
  const scale = () =>
    page.evaluate(() => {
      const m = /scale\(([\d.]+)\)/.exec(
        document.querySelector<HTMLElement>('[data-swap-video="mentoria"]')!.style.transform,
      );
      return m ? Number(m[1]) : NaN;
    });
  await expect.poll(scale).toBeLessThan(1);
  await page.evaluate(() => {
    document.querySelector<HTMLVideoElement>('[data-swap-video="mentoria"]')!.currentTime = 8.5;
  });
  await expect.poll(scale, { timeout: 5000 }).toBeGreaterThan(1.1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});
