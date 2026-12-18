/** Host-neutral decoration data. The VS Code adapter turns it into a FileDecoration. */
export interface Badge {
  readonly badge: string;
  readonly tooltip: string;
  readonly propagate?: boolean;
}

/** Decides what a file should look like, without knowing which host renders it. */
export type BadgePolicy = (path: string) => Badge | undefined;
