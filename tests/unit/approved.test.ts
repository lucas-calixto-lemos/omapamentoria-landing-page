import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPROVED } from '../../src/config/approved';

describe('lista de aprovados', () => {
  it('toda pessoa tem nome, curso, instituição e foto', () => {
    expect(APPROVED.length).toBeGreaterThan(0);
    for (const { name, course, school, photo } of APPROVED) {
      expect(name.trim() && course.trim() && school.trim(), photo).toBeTruthy();
      expect(existsSync(`src/assets/aprovados/${photo}.webp`), photo).toBe(true);
    }
  });

  it('ninguém aparece duas vezes', () => {
    expect(new Set(APPROVED.map((p) => p.photo)).size).toBe(APPROVED.length);
  });
});
