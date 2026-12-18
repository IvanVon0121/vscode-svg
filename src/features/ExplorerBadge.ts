import * as vscode from 'vscode';
import type { Feature } from '../core/Feature';
import { svgBadge } from '../files/SvgBadge';
import { svgFiles } from '../files/SvgFilePattern';
import { FileBadgeProvider } from '../vscode/FileBadgeProvider';

/** Explorer badge capability: the shared SVG policy plus the host registration it needs. */
export const explorerBadge: Feature = {
  id: 'explorer-badge',
  register(scope) {
    const provider = scope.own(new FileBadgeProvider(svgFiles, svgBadge));
    scope.own(vscode.window.registerFileDecorationProvider(provider));
  },
};
