import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatMonth, plural, shiftMonth, toDateString } from '../src/format.js';

describe('formatMoney', () => {
  it('foloseste doua zecimale, separator de mii si moneda', () => {
    expect(formatMoney(2000)).toMatch(/^2\.000,00 RON$/);
    expect(formatMoney(12.5)).toBe('12,50 RON');
    expect(formatMoney(0)).toBe('0,00 RON');
  });
});

describe('toDateString', () => {
  it('scrie data locala ca AAAA-LL-ZZ', () => {
    expect(toDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toDateString(new Date(2026, 11, 31))).toBe('2026-12-31');
  });
});

describe('formatDate si formatMonth', () => {
  it('afiseaza ziua si luna in romana', () => {
    expect(formatDate('2026-11-15')).toMatch(/^15 nov/);
    expect(formatMonth('2026-11')).toBe('noiembrie 2026');
  });
});

describe('shiftMonth', () => {
  it('muta luna inainte si inapoi', () => {
    expect(shiftMonth('2026-11', 1)).toBe('2026-12');
    expect(shiftMonth('2026-11', -1)).toBe('2026-10');
  });

  it('trece peste limita anului', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});

describe('plural', () => {
  it('foloseste singularul pentru 1', () => {
    expect(plural(1, 'sarcina', 'sarcini')).toBe('1 sarcina');
  });

  it('foloseste pluralul pana la 19', () => {
    expect(plural(0, 'sarcina', 'sarcini')).toBe('0 sarcini');
    expect(plural(2, 'sarcina', 'sarcini')).toBe('2 sarcini');
    expect(plural(19, 'sarcina', 'sarcini')).toBe('19 sarcini');
  });

  it('adauga "de" de la 20 in sus', () => {
    expect(plural(20, 'sarcina', 'sarcini')).toBe('20 de sarcini');
    expect(plural(100, 'sarcina', 'sarcini')).toBe('100 de sarcini');
    expect(plural(101, 'sarcina', 'sarcini')).toBe('101 sarcini');
    expect(plural(119, 'sarcina', 'sarcini')).toBe('119 sarcini');
    expect(plural(120, 'sarcina', 'sarcini')).toBe('120 de sarcini');
  });
});
