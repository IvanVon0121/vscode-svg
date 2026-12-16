import type { Disposable } from 'vscode';

/** Register each disposable immediately, including resources allocated before a host call. */
export interface Feature {
  readonly id: string;
  // Unlike void, undefined rejects Promise-returning installers at compile time.
  register(scope: FeatureScope): undefined;
}

export class FeatureScope implements Disposable {
  private readonly resources: Disposable[] = [];
  private closed = false;

  static install(features: readonly Feature[]): FeatureScope {
    const scope = new FeatureScope();
    const ids = new Set<string>();
    try {
      for (const feature of features) {
        if (ids.has(feature.id)) throw new Error(`duplicate SVG feature: ${feature.id}`);
        ids.add(feature.id);
        feature.register(scope);
      }
      return scope;
    } catch (error) {
      scope.dispose();
      throw error;
    }
  }

  own<T extends Disposable>(value: T): T {
    if (this.closed) {
      value.dispose();
      throw new Error('SVG feature scope is closed');
    }
    this.resources.push(value);
    return value;
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    for (const resource of this.resources.reverse()) {
      try { resource.dispose(); } catch (error) { console.error('SVG resource disposal failed', error); }
    }
    this.resources.length = 0;
  }
}
