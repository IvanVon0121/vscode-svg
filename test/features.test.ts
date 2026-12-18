import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { FeatureScope } from '../src/core/FeatureScope';
import type { Feature } from '../src/core/Feature';
import { SvgOutlineParser } from '../src/outline/SvgOutlineParser';
import { filePattern, svgFiles } from '../src/files/SvgFilePattern';
import { globFor } from '../src/vscode/FileSelector';
import type { OutlineSymbolProvider } from '../src/vscode/OutlineSymbolProvider';
import type { FileBadgeProvider } from '../src/vscode/FileBadgeProvider';
import type { CancellationToken, TextDocument, Uri } from 'vscode';

// Registration must finish before activation can commit its resources.
// @ts-expect-error An async installer would escape synchronous rollback.
const asyncInstaller: Feature['register'] = async () => {};

test('a third feature installs independently and disposal is reverse-ordered and idempotent', () => {
  const log: string[] = [];
  const feature = (id: string): Feature => ({ id, register(scope) {
    log.push('+' + id);
    scope.own({ dispose() { log.push('-' + id); } });
  } });
  const scope = FeatureScope.install(['badge', 'outline', 'hover'].map(feature));
  scope.dispose();
  scope.dispose();
  assert.deepEqual(log, ['+badge', '+outline', '+hover', '-hover', '-outline', '-badge']);
  assert.throws(() => FeatureScope.install([feature('a'), feature('a')]), /duplicate SVG feature/);
  assert.deepEqual(log.slice(-2), ['+a', '-a']);
});

test('one extension setting drives both direct queries and case-sensitive host globs', () => {
  assert.equal(globFor(svgFiles), '**/*.[sS][vV][gG]');
  const alternate = filePattern('X2');
  assert.equal(globFor(alternate), '**/*.[xX]2');
  assert.equal(alternate.matches('/folder/name.x2'), true);
  assert.equal(alternate.matches('/folder/name.X2'), true);
  assert.equal(alternate.matches('/folder/name.x2.bak'), false);
  assert.equal(alternate.matches('/folder/name.svg'), false);
  assert.throws(() => filePattern('*.svg'), /invalid file extension/);
});

test('a naming strategy sees decoded IDs without changing source navigation', () => {
  const parser = new SvgOutlineParser((tag, id) => id ? id + ' / ' + tag : tag);
  const source = '<svg><!--😀--><rect id="A&amp;B"/></svg>';
  const rect = parser.parse(source)[0]!.children[0]!;
  assert.equal(rect.name, 'A&B / rect');
  assert.equal(source.slice(rect.selectionStart, rect.selectionEnd), 'rect');
});

// Exercise the actual standalone activation bundle against a small host double.
function host(fail?: 'watch' | 'symbols') {
  const disposed: string[] = [], patterns: string[] = [];
  const own = (id: string) => ({ dispose() { disposed.push(id); } });
  let decorations!: FileBadgeProvider, symbols!: OutlineSymbolProvider;
  let stats = 0;
  const api = {
    FileType: { File: 1 }, SymbolKind: { Object: 18 },
    Range: class { constructor(readonly start: number, readonly end: number) {} },
    DocumentSymbol: class { children: unknown[] = []; constructor(readonly name: string) {} },
    EventEmitter: class { fire() {} dispose() { disposed.push('emitter'); } },
    workspace: {
      fs: { async stat(uri: Uri) { stats++; if (uri.path === 'gone.svg') throw new Error('gone'); return { type: uri.path === 'folder.svg' ? 2 : 1 }; } },
      createFileSystemWatcher(pattern: string) {
        patterns.push(pattern);
        return { ...own('watcher'), onDidCreate: () => own('create'), onDidDelete: () => own('delete'),
          onDidChange() { if (fail === 'watch') throw new Error('watch failed'); return own('change'); } };
      },
    },
    window: { registerFileDecorationProvider(provider: FileBadgeProvider) { decorations = provider; return own('badge'); } },
    languages: { registerDocumentSymbolProvider(selector: { pattern: string }[], provider: OutlineSymbolProvider) {
      if (fail === 'symbols') throw new Error('symbols failed');
      patterns.push(selector[0]!.pattern); symbols = provider; return own('symbols');
    } },
  };
  const bundle = { exports: {} as typeof import('../src/extension') };
  runInNewContext(readFileSync('dist/extension.cjs', 'utf8'), {
    module: bundle, require: (name: string) => name === 'vscode' ? api : require(name), console,
  });
  const subscriptions: FeatureScope[] = [];
  const activate = () => bundle.exports.activate({ subscriptions } as unknown as import('vscode').ExtensionContext);
  const token = { isCancellationRequested: false };
  const badge = (path: string) => decorations.provideFileDecoration({ path } as Uri, token as CancellationToken);
  const outline = (text: string) => symbols.provideDocumentSymbols({
    uri: { path: 'demo.SvG' }, getText: () => text, positionAt: (n: number) => n,
  } as unknown as TextDocument, token as CancellationToken);
  return { activate, disposed, subscriptions, patterns, badge, outline, token, stats: () => stats };
}

test('partial watcher and host registration failures release every owned resource', () => {
  for (const failure of ['watch', 'symbols'] as const) {
    const h = host(failure);
    assert.throws(h.activate, /failed/);
    assert.equal(h.subscriptions.length, 0);
    assert.deepEqual(h.disposed, [...(failure === 'symbols' ? ['badge', 'change'] : []), 'delete', 'create', 'watcher', 'emitter']);
  }
});

test('bundle uses the same file policy, handles races and preserves deep Outline order', async () => {
  const h = host();
  h.activate();
  assert.deepEqual(h.patterns, [globFor(svgFiles), globFor(svgFiles)]);
  assert.equal(await h.badge('demo.svg.bak'), undefined);
  assert.equal(h.stats(), 0);
  assert.equal((await h.badge('demo.sVg'))?.badge, '[]');
  assert.equal(await h.badge('folder.svg'), undefined);
  assert.equal(await h.badge('gone.svg'), undefined);
  const pending = h.badge('cancel.svg');
  h.token.isCancellationRequested = true;
  assert.equal(await pending, undefined);
  assert.equal(h.outline('<svg/>').length, 0);
  h.token.isCancellationRequested = false;
  const depth = 4500;
  let node = h.outline('<svg>' + '<g>'.repeat(depth) + '<rect/><text/>' + '</g>'.repeat(depth) + '</svg>')[0]!;
  for (let i = 0; i < depth; i++) node = node.children[0]!;
  assert.equal(node.children[0]!.name, 'rect');
  assert.equal(node.children[1]!.name, 'text');
  const late = h.badge('late.svg');
  h.subscriptions[0]!.dispose();
  assert.equal(await late, undefined);
  assert.deepEqual(h.disposed, ['symbols', 'badge', 'change', 'delete', 'create', 'watcher', 'emitter']);
});
