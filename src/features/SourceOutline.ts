import * as vscode from 'vscode';
import type { Feature } from '../core/Feature';
import { svgFiles } from '../files/SvgFilePattern';
import { globFor } from '../vscode/FileSelector';
import { OutlineSymbolProvider } from '../vscode/OutlineSymbolProvider';

/** Native Outline capability; VS Code owns rendering, folding and navigation. */
export const sourceOutline: Feature = {
  id: 'source-outline',
  register(scope) {
    scope.own(vscode.languages.registerDocumentSymbolProvider(
      [{ pattern: globFor(svgFiles) }], new OutlineSymbolProvider(), { label: 'SVG Software Lab' },
    ));
  },
};
