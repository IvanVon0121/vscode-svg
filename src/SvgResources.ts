/** One policy for language selectors, file watchers and direct provider queries. */
export interface ResourceFilter {
  readonly pattern: string;
  matches(path: string): boolean;
}

/** VS Code globs can be case sensitive even when the local file system is not. */
export function extensionFilter(extension: string): ResourceFilter {
  if (!/^[a-z0-9]+$/i.test(extension)) throw new Error('invalid file extension');
  const suffix = '.' + extension.toLowerCase();
  const glob = suffix.replace(/[a-z]/g, letter => '[' + letter + letter.toUpperCase() + ']');
  return { pattern: '**/*' + glob, matches: path => path.slice(-suffix.length).toLowerCase() === suffix };
}

export const svgFiles = extensionFilter('svg');
