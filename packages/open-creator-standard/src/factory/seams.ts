/** Source of new record and revision ids. Replace it in tests for deterministic ids. */
export interface IdGenerator {
  /** Returns a new lowercase canonical UUID. */
  newId(): string;
}

/** Source of the current time. Replace it in tests for deterministic timestamps. */
export interface Clock {
  now(): Date;
}

/** Random version 4 UUIDs from the platform's cryptographically secure generator (Node 19+ and browsers). */
export const cryptoIdGenerator: IdGenerator = {
  newId: () => globalThis.crypto.randomUUID(),
};

/** The system clock. */
export const systemClock: Clock = {
  now: () => new Date(),
};

/** Dependencies of the record factory. Both default to the real implementations. */
export interface FactoryDeps {
  readonly idGenerator: IdGenerator;
  readonly clock: Clock;
}

export function resolveFactoryDeps(deps: Partial<FactoryDeps> = {}): FactoryDeps {
  return { idGenerator: deps.idGenerator ?? cryptoIdGenerator, clock: deps.clock ?? systemClock };
}
