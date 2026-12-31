# Bot d'O MAPA

Fantasminha 2D, flat, que flutua pelo site. O **design foi aprovado pelo cliente em 2026-12-30**: não mude forma, olhos, cores nem a intensidade das ondas sem pedido.

Hoje ele é **só visual**. Não há clique, chat nem respostas.

Para ver tudo funcionando: `npm run dev` e abra <http://localhost:4321/dev/bot> (a galeria não vai para o site publicado).

## Arquivos

| Arquivo                           | O que tem                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------ |
| `Bot.astro`                       | o desenho (SVG). Sozinho, funciona como imagem parada                          |
| `bot-shapes.ts`                   | geometria pura: corpo, rastro, olhos e a lista `EXPRESSIONS`                   |
| `bot.ts`                          | classe `Bot` (movimento, piscar, olhar, nascer) e `runBot` (loop)              |
| `BotGallery.astro`                | galeria do dev                                                                 |
| `../../assets/bot/*.svg`          | as 8 expressões em arquivo, para usar fora do site (Canva, Instagram)          |
| `../../sections/hero/hero-bot.ts` | coreografia do Hero: nasce à esquerda, passa por baixo do botão, vai à direita |

Expressões: `curioso`, `atento`, `desconfiado`, `determinado`, `preocupado`, `entediado`, `surpreso`, `feliz`.

## Usar parado

```astro
<Bot expression="feliz" size={96} />
<Bot expression="curioso" size={96} label="Tire suas dúvidas" />
```

Sem `label`, ele é decorativo (escondido do leitor de tela). `size` é o lado do quadro; o corpo ocupa 2/3 dele.

## Usar com movimento

O bot precisa ficar com `position: absolute; left: 0; top: 0` dentro de um elemento posicionado. As posições são em px a partir do canto desse elemento e indicam o **centro** do bot.

```ts
import { Bot, runBot } from '../../components/bot/bot';

const bot = new Bot(svg, { x: 120, y: 200, radius: 40, expression: 'curioso' });
const stop = runBot(bot, area); // liga o loop; pausa quando `area` sai da tela
```

| Método                          | O que faz                                                       |
| ------------------------------- | --------------------------------------------------------------- |
| `spawn()`                       | nasce: a bolinha cresce, solta o rastro e abre os olhos (1,5 s) |
| `moveTo(x, y)`                  | vai direto até o ponto (bom para seguir o mouse)                |
| `follow(curva, segundos)`       | percorre uma curva `(t) => [x, y]`, saindo e chegando devagar   |
| `place(x, y)`                   | coloca no lugar, sem animação                                   |
| `lookAt(x, y)` / `lookAhead()`  | olha para um ponto / volta ao olhar da expressão                |
| `setExpression('feliz')`        | troca de expressão com transição suave                          |
| `radius`, `x`, `y`, `traveling` | tamanho, posição atual e se está percorrendo uma curva          |

O rastro oposto ao movimento, as ondinhas e o piscar são automáticos.

## Cuidados

- **Movimento reduzido:** não chame `runBot`; use `place()` e deixe parado (veja `hero-bot.ts`).
- **Cores:** vêm de `tokens.css` (`--color-blue`, `--color-blue-light`, `--color-white`, `--color-navy`).
- **Se um dia for clicável:** o SVG é só o desenho. Coloque-o dentro de um `<Button>`/`<button>` com nome acessível.
