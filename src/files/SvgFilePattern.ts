/** One rule for recognizing files, shared by watchers, selectors and direct queries. */
export interface FilePattern {
  readonly suffix: string;
  matches(path: string): boolean;
}

/** Local file systems may be case insensitive while host globs are not. */
export function filePattern(extension: string): FilePattern {
  if (!/^[a-z0-9]+$/i.test(extension)) throw new Error('invalid file extension');
  const suffix = '.' + extension.toLowerCase();
  return {
    suffix,
    matches: path => path.slice(-suffix.length).toLowerCase() === suffix,
  };
}

export const svgFiles = filePattern('svg');
