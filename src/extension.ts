import type { ExtensionContext } from 'vscode';
import { FeatureScope } from './FeatureScope';
import { explorerBadge } from './SvgFileDecorations';
import { sourceOutline } from './SvgDocumentSymbols';

/** The only assembly point for independently removable VS Code capabilities. */
export function activate(context: ExtensionContext): void {
  context.subscriptions.push(FeatureScope.install([explorerBadge, sourceOutline]));
}
