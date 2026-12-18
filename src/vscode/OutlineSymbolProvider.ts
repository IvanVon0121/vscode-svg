import * as vscode from 'vscode';
import type { FilePattern } from '../files/SvgFilePattern';
import { svgFiles } from '../files/SvgFilePattern';
import type { OutlineNode, OutlineParser } from '../outline/OutlineNode';
import { SvgOutlineParser } from '../outline/SvgOutlineParser';

/**
 * Host adapter for the native Outline. It converts editor-neutral nodes with source
 * ranges into DocumentSymbols; parsing and display names stay outside the protocol.
 */
export class OutlineSymbolProvider implements vscode.DocumentSymbolProvider {
  constructor(private readonly parser: OutlineParser = new SvgOutlineParser(),
    private readonly files: FilePattern = svgFiles) {}

  provideDocumentSymbols(document: vscode.TextDocument, token: vscode.CancellationToken): vscode.DocumentSymbol[] {
    if (token.isCancellationRequested || !this.files.matches(document.uri.path)) return [];
    const roots = this.parser.parse(document.getText());
    const result: vscode.DocumentSymbol[] = [];
    // Avoid recursion in the host adapter even for very deep, valid XML.
    const pending = roots.map(node => ({ node, target: result })).reverse();
    while (pending.length) {
      if (token.isCancellationRequested) return [];
      const { node, target } = pending.pop()!;
      const symbol = this.symbol(node, document);
      target.push(symbol);
      for (let i = node.children.length - 1; i >= 0; i--) {
        pending.push({ node: node.children[i]!, target: symbol.children });
      }
    }
    return result;
  }

  private symbol(node: OutlineNode, document: vscode.TextDocument): vscode.DocumentSymbol {
    const range = new vscode.Range(document.positionAt(node.start), document.positionAt(node.end));
    const selection = new vscode.Range(document.positionAt(node.selectionStart), document.positionAt(node.selectionEnd));
    return new vscode.DocumentSymbol(node.name, '', vscode.SymbolKind.Object, range, selection);
  }
}
