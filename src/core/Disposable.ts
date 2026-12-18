/** Anything that releases a resource. Structurally compatible with the host's disposable. */
export interface Disposable {
  dispose(): void;
}
