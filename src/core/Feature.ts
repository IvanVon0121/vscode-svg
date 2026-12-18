import type { FeatureScope } from './FeatureScope';

/** One independently removable capability. Host adapters implement it; the host runs it. */
export interface Feature {
  readonly id: string;
  // Unlike void, undefined rejects Promise-returning installers at compile time.
  register(scope: FeatureScope): undefined;
}
