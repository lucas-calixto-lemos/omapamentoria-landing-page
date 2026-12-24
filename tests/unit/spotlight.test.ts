import { describe, expect, it } from 'vitest';
import { coverage, nextSpotlightState, SPOTLIGHT_ENTER, SPOTLIGHT_EXIT } from '../../src/lib/spotlight';

const VH = 800;

describe('coverage', () => {
  it('seção fora da tela = 0', () => {
    expect(coverage({ top: 900, bottom: 1700 }, VH)).toBe(0);
    expect(coverage({ top: -900, bottom: -10 }, VH)).toBe(0);
  });

  it('seção maior que a tela, ocupando tudo = 1', () => {
    expect(coverage({ top: -100, bottom: 900 }, VH)).toBe(1);
  });

  it('seção MENOR que a tela (vídeo no celular), inteira visível = 1', () => {
    expect(coverage({ top: 300, bottom: 520 }, VH)).toBe(1);
  });
});

describe('escurecimento do vídeo (histerese)', () => {
  it('não escurece com o vídeo só começando a aparecer', () => {
    expect(nextSpotlightState(false, { top: 600, bottom: 1400 }, VH)).toBe(false);
  });

  it('escurece quando o vídeo ocupa a tela', () => {
    expect(nextSpotlightState(false, { top: 50, bottom: 850 }, VH)).toBe(true);
  });

  it('continua escuro numa pequena oscilação perto do limite (sem piscar)', () => {
    const between = (SPOTLIGHT_ENTER + SPOTLIGHT_EXIT) / 2;
    const top = VH * (1 - between);
    expect(nextSpotlightState(true, { top, bottom: top + VH }, VH)).toBe(true);
    expect(nextSpotlightState(false, { top, bottom: top + VH }, VH)).toBe(false);
  });

  it('volta ao normal ao sair do vídeo, para cima ou para baixo', () => {
    expect(nextSpotlightState(true, { top: 700, bottom: 1500 }, VH)).toBe(false);
    expect(nextSpotlightState(true, { top: -700, bottom: 100 }, VH)).toBe(false);
  });
});
