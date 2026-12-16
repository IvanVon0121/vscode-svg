import * as vscode from 'vscode';
import { FeatureScope, type Feature } from './FeatureScope';
import { svgFiles, type ResourceFilter } from './SvgResources';

export type FileBadge = (file: vscode.Uri) => vscode.FileDecoration | undefined;
const defaultBadge: FileBadge = () => ({ badge: '[]', tooltip: 'SVG file', propagate: false });

/** VS Code owns file identity and rendering. Only regular files reach the badge policy. */
export class SvgFileDecorations implements vscode.FileDecorationProvider, vscode.Disposable {
  private readonly resources = new FeatureScope();
  private readonly changed = this.resources.own(new vscode.EventEmitter<vscode.Uri>());
  readonly onDidChangeFileDecorations = this.changed.event;
  private disposed = false;

  constructor(private readonly files: ResourceFilter = svgFiles, private readonly badge: FileBadge = defaultBadge) {
    try {
      const watcher = this.resources.own(vscode.workspace.createFileSystemWatcher(files.pattern));
      const notify = (uri: vscode.Uri) => this.changed.fire(uri);
      this.resources.own(watcher.onDidCreate(notify));
      this.resources.own(watcher.onDidDelete(notify));
      this.resources.own(watcher.onDidChange(notify));
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  async provideFileDecoration(uri: vscode.Uri, token: vscode.CancellationToken): Promise<vscode.FileDecoration | undefined> {
    if (this.disposed || token.isCancellationRequested || !this.files.matches(uri.path)) return undefined;
    let stat: vscode.FileStat;
    try {
      stat = await vscode.workspace.fs.stat(uri);
    } catch {
      // Explorer may ask about an entry that has just disappeared.
      return undefined;
    }
    if (this.disposed || token.isCancellationRequested || !(stat.type & vscode.FileType.File)) return undefined;
    return this.badge(uri);
  }

  dispose(): void {
    this.disposed = true;
    this.resources.dispose();
  }
}

export const explorerBadge: Feature = {
  id: 'explorer-badge',
  register(scope) {
    const provider = scope.own(new SvgFileDecorations());
    scope.own(vscode.window.registerFileDecorationProvider(provider));
  },
};
