#!/usr/bin/env node
/**
 * check-doc-paths.mjs — falha quando um .md cita um caminho que não existe.
 *
 * Uso:
 *   node check-doc-paths.mjs [--root <dir>] [--files <path>]... [--quiet]
 *
 * Sem --files, verifica AGENTS.md (se existir) e todos os *.md em docs/adr/ (se existir).
 *
 * Regras:
 * - Bloco cercado por ``` ou ~~~ é ignorado (comando não é citação). Fence não fechada é erro.
 * - Span entre crases e alvo de link markdown são candidatos.
 * - Candidato é caminho se tiver extensão conhecida, começar com ./ ou ../, ou se o
 *   primeiro segmento existir como diretório. Prosa com barra (CI/CD, /comando) fica de fora.
 * - Sufixo de linha (arquivo.md:12) e âncora (arquivo.md#secao) são removidos antes de checar.
 * - Resolve a partir da raiz; se não existir, a partir da pasta do arquivo.
 * - Caminho absoluto não é verificado.
 * - Caminho em node_modules/ não é verificado: o diretório é gerado e não existe
 *   no job de docs do CI, que roda sem instalar dependências. O bloco automático
 *   do Next cita esses caminhos e é intocável.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const SKIP_SUBSTRINGS = ["://", "=", "*", "<", ">", "{", "}", "|"];

export const IGNORED_PREFIXES = ["node_modules/"];

export const PATH_EXTENSIONS = [
  ".md", ".py", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".sql",
  ".json", ".toml", ".yaml", ".yml", ".sh", ".ps1", ".css", ".html",
];

const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const ABSOLUTE = /^(\/|[A-Za-z]:[\\/])/;
const BACKTICK_SPAN = /`([^`\n]+)`/g;
const LINK_TARGET = /\]\(([^)\s]+)\)/g;

function scan(markdown) {
  const spans = [];
  let fence = null;
  markdown.split(/\r?\n/).forEach((line, index) => {
    const marker = line.match(FENCE);
    if (marker) {
      const [, token] = marker;
      if (!fence) fence = { char: token[0], length: token.length };
      else if (token[0] === fence.char && token.length >= fence.length) fence = null;
      return;
    }
    if (fence) return;
    for (const match of line.matchAll(BACKTICK_SPAN)) {
      spans.push({ path: match[1].trim(), line: index + 1 });
    }
    for (const match of line.matchAll(LINK_TARGET)) {
      spans.push({ path: match[1].trim(), line: index + 1 });
    }
  });
  return { spans, unclosedFence: fence !== null };
}

/** Extrai spans de código inline e alvos de link, ignorando blocos cercados. */
export function collectPathSpans(markdown) {
  return scan(markdown).spans;
}

/** Verdadeiro quando o documento abre um bloco cercado e não fecha. */
export function hasUnclosedFence(markdown) {
  return scan(markdown).unclosedFence;
}

/** Remove sufixo de linha e âncora de um caminho citado. */
export function stripSuffix(span) {
  return span.replace(/#.*$/, "").replace(/:\d+$/, "");
}

/** Decide se um span entre crases parece um caminho de arquivo. */
export function isLikelyPath(span) {
  if (!span || /\s/.test(span)) return false;
  if (span.startsWith("-") || span.startsWith("@")) return false;
  if (SKIP_SUBSTRINGS.some((part) => span.includes(part))) return false;
  const lowered = span.toLowerCase();
  return span.includes("/") || PATH_EXTENSIONS.some((ext) => lowered.endsWith(ext));
}

function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Decide se o span é um caminho no contexto deste repositório, e não prosa com barra.
 * Extensão conhecida basta; sem extensão, o primeiro segmento precisa existir como diretório.
 */
export function isPathUnder(root, file, span) {
  const path = stripSuffix(span);
  if (!path) return false;
  if (ABSOLUTE.test(path)) return false;
  if (IGNORED_PREFIXES.some((prefix) => path.startsWith(prefix))) return false;
  if (PATH_EXTENSIONS.some((ext) => path.toLowerCase().endsWith(ext))) return true;
  if (path.startsWith("./") || path.startsWith("../")) return true;
  const first = path.split("/")[0];
  if (!first) return false;
  return isDirectory(join(root, first)) || isDirectory(join(root, dirname(file), first));
}

function exists(root, file, path) {
  const normalized = path.replace(/\\/g, "/");
  if (existsSync(join(root, normalized))) return true;
  return existsSync(join(root, dirname(file), normalized));
}

/** Verifica um arquivo. Devolve os caminhos citados que não existem. */
export function checkFile(root, file) {
  const markdown = readFileSync(resolve(root, file), "utf8");
  const { spans, unclosedFence } = scan(markdown);
  const missing = [];
  for (const span of spans) {
    if (!isLikelyPath(span.path)) continue;
    if (!isPathUnder(root, file, span.path)) continue;
    const path = stripSuffix(span.path);
    if (!exists(root, file, path)) missing.push({ path, line: span.line });
  }
  return { file, missing, unclosedFence };
}

function markdownFilesUnder(dir) {
  if (!existsSync(dir)) return [];
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...markdownFilesUnder(full));
    else if (entry.name.endsWith(".md")) found.push(full);
  }
  return found;
}

/** Lista os arquivos que o check olha quando nenhum --files é dado. */
export function defaultFiles(root) {
  const files = [];
  if (existsSync(join(root, "AGENTS.md"))) files.push("AGENTS.md");
  const adrDir = join(root, "docs", "adr");
  if (isDirectory(adrDir)) {
    for (const full of markdownFilesUnder(adrDir)) {
      files.push(full.slice(root.length + 1).replace(/\\/g, "/"));
    }
  }
  return files;
}

export function main(argv) {
  let root = process.cwd();
  let quiet = false;
  const explicit = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--root") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) {
        console.error("check-doc-paths: --root exige um diretório");
        return 2;
      }
      root = resolve(value);
    } else if (arg === "--files") {
      let consumed = false;
      while (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        explicit.push(argv[++i]);
        consumed = true;
      }
      if (!consumed) {
        console.error("check-doc-paths: --files exige ao menos um caminho");
        return 2;
      }
    } else if (arg === "--quiet") {
      quiet = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log("Uso: node check-doc-paths.mjs [--root <dir>] [--files <path>]... [--quiet]");
      return 0;
    } else {
      console.error(`check-doc-paths: argumento desconhecido: ${arg}`);
      return 2;
    }
  }

  if (!isDirectory(root)) {
    console.error(`check-doc-paths: --root não é um diretório: ${root}`);
    return 2;
  }

  const files = explicit.length ? explicit : defaultFiles(root);
  if (files.length === 0) {
    if (!quiet) console.log("nada a verificar (sem AGENTS.md e sem docs/adr).");
    return 0;
  }

  let failures = 0;
  let unclosed = false;

  for (const file of files) {
    const absolute = resolve(root, file);
    if (!existsSync(absolute) || !statSync(absolute).isFile()) {
      console.error(`check-doc-paths: arquivo não encontrado: ${file}`);
      return 2;
    }
    const result = checkFile(root, file);
    if (result.unclosedFence) {
      unclosed = true;
      console.error(`check-doc-paths: bloco de código não fechado: ${file}`);
    }
    for (const item of result.missing) {
      failures += 1;
      if (!quiet) console.error(`${file}:${item.line}  ${item.path}`);
    }
  }

  if (unclosed) return 2;
  if (!quiet) {
    if (failures === 0) console.log(`${files.length} arquivo(s) verificado(s), nenhum caminho morto.`);
    else console.error(`${failures} caminho(s) citado(s) que não existem.`);
  }
  return failures === 0 ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
