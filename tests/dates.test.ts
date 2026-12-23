import { describe, expect, it } from 'vitest';
import { dueDateIn, isRealDate, monthFor, monthsBefore, sameDaysLastMonth } from '../src/lib/dates';

describe('budget months', () => {
  it('follow the calendar by default', () => {
    expect(monthFor('2026-02-10', 1)).toEqual({ min: '2026-02-01', max: '2026-02-28' });
    expect(monthFor('2026-12-31', 1)).toEqual({ min: '2026-12-01', max: '2026-12-31' });
  });
  it('can start on any day and cross a year', () => {
    expect(monthFor('2027-01-01', 2)).toEqual({ min: '2026-12-02', max: '2027-01-01' });
    expect(monthFor('2026-12-02', 2)).toEqual({ min: '2026-12-02', max: '2027-01-01' });
  });
  it('find last month from the 31st (the old version stayed in the same month)', () => {
    expect(monthsBefore(monthFor('2026-03-31', 1), 1)).toEqual({ min: '2026-02-01', max: '2026-02-28' });
    expect(monthsBefore(monthFor('2026-12-31', 1), 1)).toEqual({ min: '2026-11-01', max: '2026-11-30' });
  });
  it('compare part of a month with the same part of last month', () => {
    const at = (d: string) => sameDaysLastMonth(monthFor(d, 1), d);
    expect(at('2026-05-10')).toEqual({ min: '2026-04-01', max: '2026-04-10' });
    expect(at('2026-03-30')).toEqual({ min: '2026-02-01', max: '2026-02-28' });
    expect(at('2026-02-28')).toEqual({ min: '2026-01-01', max: '2026-01-31' });
  });
  it('put every due day inside the month, including short ones', () => {
    for (let start = 1; start <= 28; start++)
      for (let due = 1; due <= 31; due++)
        for (let m = 1; m <= 12; m++) {
          const p = monthFor(`2027-${String(m).padStart(2, '0')}-15`, start);
          const d = dueDateIn(p, due);
          expect(d >= p.min && d <= p.max, `start ${start} due ${due} month ${m}: ${d}`).toBe(true);
        }
  });
  it('spot dates that do not exist', () => {
    expect(isRealDate('2026-02-28')).toBe(true);
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('28/02/2026')).toBe(false);
  });
});
