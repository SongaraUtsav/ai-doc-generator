import fs from 'fs';
import path from 'path';

/**
 * Writes README.md, docs/api.md and optionally injects inline comments.
 * In diff (partial) mode, merges only the changed sections instead of
 * replacing the whole file.
 */
export async function writeOutputs(docs, config, projectPath) {
  const written = [];
  const isPartial = docs.readme.includes('<!-- autodoc:partial -->');

  // ── README ────────────────────────────────────────────────────────────────
  const readmePath = config.output.readme;
  const readmeContent = isPartial && fs.existsSync(readmePath)
    ? mergeMarkdown(fs.readFileSync(readmePath, 'utf8'), docs.readme)
    : docs.readme;

  ensureDir(readmePath);
  fs.writeFileSync(readmePath, readmeContent.replace('<!-- autodoc:partial -->', '').trim() + '\n', 'utf8');
  written.push(readmePath);

  // ── API docs ──────────────────────────────────────────────────────────────
  const apiPath = config.output.apiDocs;
  const apiContent = isPartial && fs.existsSync(apiPath)
    ? mergeMarkdown(fs.readFileSync(apiPath, 'utf8'), docs.apiDocs)
    : docs.apiDocs;

  ensureDir(apiPath);
  fs.writeFileSync(apiPath, apiContent.replace('<!-- autodoc:partial -->', '').trim() + '\n', 'utf8');
  written.push(apiPath);

  // ── Inline comments ───────────────────────────────────────────────────────
  if (config.output.inlineComments && docs.inlineComments.length > 0) {
    for (const entry of docs.inlineComments) {
      const filePath = path.resolve(projectPath, entry.file);
      if (!fs.existsSync(filePath)) continue;

      const src     = fs.readFileSync(filePath, 'utf8');
      const updated = injectComment(src, entry.name, entry.comment, filePath);

      if (updated !== src) {
        fs.writeFileSync(filePath, updated, 'utf8');
        if (!written.includes(filePath)) written.push(filePath);
      }
    }
  }

  return written;
}

// ─── Merge logic ──────────────────────────────────────────────────────────────
/**
 * Merges partial (diff-mode) markdown into the existing file.
 * Replaces ## Heading sections that appear in the new content,
 * appends new sections that don't yet exist.
 */
function mergeMarkdown(existing, partial) {
  const newSections = extractSections(partial);
  let result = existing;

  for (const [heading, body] of newSections) {
    const escapedHeading = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Match from this heading to the next same-or-higher level heading (or EOF)
    const level = heading.match(/^#+/)[0].length;
    const sameOrHigher = `#{1,${level}}`;
    const re = new RegExp(
      `(${escapedHeading}[\\s\\S]*?)(?=\\n${sameOrHigher} |$)`,
      'i'
    );

    if (re.test(result)) {
      result = result.replace(re, heading + '\n\n' + body.trim() + '\n\n');
    } else {
      result = result.trimEnd() + '\n\n' + heading + '\n\n' + body.trim() + '\n';
    }
  }
  return result;
}

function extractSections(markdown) {
  const sections = new Map();
  const lines    = markdown.split('\n');
  let currentHeading = null;
  let buffer = [];

  for (const line of lines) {
    if (/^#{1,3} /.test(line)) {
      if (currentHeading) sections.set(currentHeading, buffer.join('\n'));
      currentHeading = line.trim();
      buffer = [];
    } else if (currentHeading) {
      buffer.push(line);
    }
  }
  if (currentHeading) sections.set(currentHeading, buffer.join('\n'));
  return sections;
}

// ─── Inline comment injection ─────────────────────────────────────────────────
function injectComment(src, name, comment, filePath) {
  const ext = path.extname(filePath);

  if (['.ts', '.tsx', '.js', '.jsx'].includes(ext)) {
    return injectJsDoc(src, name, comment);
  }
  if (ext === '.py') {
    return injectPyDoc(src, name, comment);
  }
  if (ext === '.cs') {
    return injectXmlDoc(src, name, comment);
  }
  return src;
}

function injectJsDoc(src, name, comment) {
  // Find function/class/const declaration and prepend JSDoc if not already present
  const re = new RegExp(
    `((?:\\/\\*\\*[\\s\\S]*?\\*\\/\\s*)?)((?:export\\s+)?(?:async\\s+)?(?:function|class|const|let|var)\\s+${escapeRe(name)}\\b)`,
    'm'
  );
  const match = re.exec(src);
  if (!match) return src;
  // Already has a JSDoc block
  if (match[1].includes('/**')) return src;
  return src.slice(0, match.index) + comment + '\n' + src.slice(match.index);
}

function injectPyDoc(src, name, comment) {
  // Convert JSDoc-style comment to Python docstring if needed
  const docstring = comment.startsWith('/**')
    ? '    """' + comment.replace(/\/\*\*|\*\//g, '').replace(/\n\s*\*/g, '\n   ').trim() + '"""'
    : comment;

  const re = new RegExp(`(def ${escapeRe(name)}\\([^)]*\\)[^:]*:)(\\s*\\n)(\\s*)`, 'm');
  const match = re.exec(src);
  if (!match) return src;
  // Already has docstring?
  const afterDef = src.slice(match.index + match[0].length);
  if (/^\s*("""|\'\'\')/.test(afterDef)) return src;

  const insertPos = match.index + match[1].length + match[2].length;
  return src.slice(0, insertPos) + match[3] + docstring + '\n' + src.slice(insertPos);
}

function injectXmlDoc(src, name, comment) {
  // Convert to XML doc comment if needed
  const xmlDoc = comment.startsWith('/**')
    ? comment
        .replace(/^\/\*\*/, '/// <summary>')
        .replace(/\*\/$/, '/// </summary>')
        .replace(/\n\s*\* /g, '\n/// ')
        .replace(/\n\s*\*/g, '')
    : comment;

  const re = new RegExp(`((?:[ \\t]*\\/\\/\\/[^\\n]*\\n)*)([ \\t]*(?:public|private|protected|internal)[^\\n]*${escapeRe(name)}\\s*\\()`, 'm');
  const match = re.exec(src);
  if (!match) return src;
  if (match[1].includes('///')) return src;
  return src.slice(0, match.index) + xmlDoc + '\n' + src.slice(match.index + match[1].length);
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function escapeRe(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
