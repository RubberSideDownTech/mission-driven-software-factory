import { createRequire } from 'node:module';
import { basename, extname } from 'node:path';

const require = createRequire(import.meta.url);
const grammars = new Map(Object.entries({
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
  ts: 'typescript', mts: 'typescript', cts: 'typescript', tsx: 'tsx',
  sh: 'bash', bash: 'bash', py: 'python', fabro: 'dot', dot: 'dot', dockerfile: 'dockerfile',
}));

function namedGrammar(path) {
  const name = basename(path).toLowerCase();
  if (name === 'dockerfile' || name.startsWith('dockerfile.')) return 'dockerfile';
  return grammars.get(extname(name).slice(1));
}

export function mayBeCode(path) {
  return Boolean(namedGrammar(path)) || !extname(path);
}

const parsers = new Map();
let initialized;
async function loadParser(grammar) {
  const { Language, Parser } = require('@vscode/tree-sitter-wasm');
  await (initialized ??= Parser.init());
  const pkg = ['dockerfile', 'dot'].includes(grammar) ? `@lumis-sh/wasm-${grammar}` : '@vscode/tree-sitter-wasm/wasm';
  const language = await Language.load(require.resolve(`${pkg}/tree-sitter-${grammar}.wasm`));
  return new Parser().setLanguage(language);
}

export async function assertCommentFree(path, source) {
  const interpreter = !extname(path) && /^#![^\n]*?\b(bash|sh|python3?|node)\b/.exec(source)?.[1];
  const grammar = namedGrammar(path) ?? {bash: 'bash', sh: 'bash', python: 'python', python3: 'python', node: 'javascript'}[interpreter];
  if (!grammar) return;
  if (!parsers.has(grammar)) parsers.set(grammar, loadParser(grammar));
  const tree = (await parsers.get(grammar)).parse(source);
  try {
    const lines = tree.rootNode.descendantsOfType(['comment', 'line_comment', 'block_comment'])
      .filter(node => !(node.startIndex === 0 && node.text.startsWith('#!') && ['bash', 'python'].includes(grammar)))
      .map(node => node.startPosition.row + 1);
    if (lines.length) throw Error(`${path}:${lines.join(', ')}: remove the comments; express their intent in the code.`);
  } finally {
    tree.delete();
  }
}
