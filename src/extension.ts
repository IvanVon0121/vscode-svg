import type { ExtensionContext } from 'vscode';
import { FeatureScope } from './core/FeatureScope';
import { explorerBadge } from './features/ExplorerBadge';
import { sourceOutline } from './features/SourceOutline';

/** The only assembly point for independently removable VS Code capabilities. */
export function activate(context: ExtensionContext): void {
  context.subscriptions.push(FeatureScope.install([explorerBadge, sourceOutline]));
}
