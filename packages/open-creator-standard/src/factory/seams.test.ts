import { describe, expect, it } from 'vitest';
import { UUID_PATTERN } from '../common/primitives.js';
import { fixedClock, sequenceIdGenerator } from '../testSupport/recordBuilders.js';
import { cryptoIdGenerator, resolveFactoryDeps, systemClock } from './seams.js';

const ID_COUNT = 1000;

describe('cryptoIdGenerator (default generator)', () => {
  const ids = Array.from({ length: ID_COUNT }, () => cryptoIdGenerator.newId());

  it('creates 1,000 distinct ids', () => {
    expect(new Set(ids).size).toBe(ID_COUNT);
  });

  it('creates only lowercase canonical UUIDs', () => {
    for (const id of ids) {
      expect(id).toMatch(UUID_PATTERN);
    }
  });

  it('creates version 4 UUIDs', () => {
    for (const id of ids) {
      expect(id.charAt(14)).toBe('4');
    }
  });
});

describe('systemClock', () => {
  it('returns the current time as a Date', () => {
    const before = Date.now();
    const now = systemClock.now();
    const after = Date.now();
    expect(now).toBeInstanceOf(Date);
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(after);
  });

  it('returns a new reading on every call', () => {
    expect(systemClock.now()).not.toBe(systemClock.now());
  });
});

describe('resolveFactoryDeps', () => {
  it('defaults to the crypto id generator and the system clock', () => {
    const resolved = resolveFactoryDeps();
    expect(resolved.idGenerator).toBe(cryptoIdGenerator);
    expect(resolved.clock).toBe(systemClock);
  });

  it('defaults each missing dependency independently', () => {
    const clock = fixedClock('2026-12-19T18:00:00.000Z');
    const resolved = resolveFactoryDeps({ clock });
    expect(resolved.clock).toBe(clock);
    expect(resolved.idGenerator).toBe(cryptoIdGenerator);
  });

  it('uses injected dependencies', () => {
    const idGenerator = sequenceIdGenerator([]);
    const clock = fixedClock('2026-12-19T18:00:00.000Z');
    expect(resolveFactoryDeps({ idGenerator, clock })).toEqual({ idGenerator, clock });
  });
});
