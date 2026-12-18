import type { FilePattern } from '../files/SvgFilePattern';

/** Host dialect: the same rule expressed as a case-insensitive VS Code glob. */
export function globFor(files: FilePattern): string {
  const glob = files.suffix.replace(/[a-z]/g, letter => '[' + letter + letter.toUpperCase() + ']');
  return '**/*' + glob;
}
