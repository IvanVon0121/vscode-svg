import * as vscode from 'vscode';
import type { BadgePolicy } from '../core/Badge';
import type { Disposable } from '../core/Disposable';
import { FeatureScope } from '../core/FeatureScope';
import type { FilePattern } from '../files/SvgFilePattern';
import { globFor } from './FileSelector';

/**
 * Host adapter for file decorations. It knows the protocol (provider, watcher, cancellation)
 * but nothing about SVG; what a file looks like comes from the injected policy.
 */
export class FileBadgeProvider implements vscode.FileDecorationProvider, Disposable {
  private readonly resources = new FeatureScope();
  private readonly changed = this.resources.own(new vscode.EventEmitter<vscode.Uri>());
  readonly onDidChangeFileDecorations = this.changed.event;
  private disposed = false;

  constructor(private readonly files: FilePattern, private readonly policy: BadgePolicy) {
    try {
      const watcher = this.resources.own(vscode.workspace.createFileSystemWatcher(globFor(files)));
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
    return this.policy(uri.path);
  }

  dispose(): void {
    this.disposed = true;
    this.resources.dispose();
  }
}
