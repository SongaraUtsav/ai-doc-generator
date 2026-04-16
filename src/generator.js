// import fs from "fs";

const SYSTEM_PROMPT = `You are a senior technical writer generating developer documentation from source code metadata.

Given extracted code metadata (functions, classes, methods, params, return types, existing docs), produce exactly three sections:

### README
A complete README.md in GitHub-flavoured markdown. Include:
- Project title and one-line description
- Badges row (placeholder)
- Features list
- Installation section
- Quick start / usage with code examples
- API summary table (name | description | returns)
- Configuration section if relevant

### API_DOCS
A detailed API reference in markdown. For each function/class:
- ## ClassName or ## functionName
- Brief description paragraph
- Parameters table: | Name | Type | Description |
- Returns section
- Usage example code block

### INLINE_COMMENTS
A JSON array of missing or incomplete doc comments to inject back into source.
Each entry: { "file": "relative/path", "name": "funcOrClassName", "comment": "/** JSDoc or docstring */" }
Only include entries where documentation is genuinely missing or incorrect.
If nothing needs updating, return an empty array [].

Rules:
- Delimit sections EXACTLY with ### README, ### API_DOCS, ### INLINE_COMMENTS
- Be concise and accurate. No filler sentences.
- Infer intent from parameter names and types where docs are absent.
- Wrap all code examples in fenced code blocks with language tags.
- Do NOT include any text before ### README.`;

// const SYSTEM_PROMPT = fs.readFileSync("./prompt/prompt.md", { encoding: "utf8" });

const DIFF_SYSTEM_PROMPT = `${SYSTEM_PROMPT}

IMPORTANT: This is an incremental update run. Only generate documentation for the changed functions/classes shown.
For ### README: only update the affected API summary table rows.
For ### API_DOCS: only update sections for the changed items.
For ### INLINE_COMMENTS: only include changed items missing docs.
Prefix each section with a comment: <!-- autodoc:partial --> so the renderer knows to merge, not replace.`;

const BATCH_SIZE = 15; // files per LLM call

export async function generateDocs(metadata, provider, options = {}) {
  const { projectType = 'auto', diffMode = false, onBatch, verbose } = options;

  const batches = chunk(metadata, BATCH_SIZE);
  const results = { readme: '', apiDocs: '', inlineComments: [] };

  for (let i = 0; i < batches.length; i++) {
    if (onBatch) onBatch(i + 1, batches.length);

    const batch = batches[i];
    const system = diffMode ? DIFF_SYSTEM_PROMPT : SYSTEM_PROMPT;

    const user = [
      `Project type: ${projectType}`,
      `Total files in batch: ${batch.length}`,
      '',
      'Source metadata (JSON):',
      JSON.stringify(batch, null, 2),
    ].join('\n');

    if (verbose) {
      console.log(`\n[Batch ${i + 1}/${batches.length}] Sending ${batch.length} files to LLM…`);
    }

    let response;
    try {
      response = await provider.complete(system, user);
    } catch (err) {
      throw new Error(`LLM call failed on batch ${i + 1}: ${err.message}`);
    }

    parseResponse(response, results, verbose);
  }

  return results;
}

function parseResponse(text, results, verbose = false) {
  const readmeMatch  = text.match(/###\s*README\s*([\s\S]*?)(?=###\s*API_DOCS|###\s*INLINE_COMMENTS|$)/i);
  const apiMatch     = text.match(/###\s*API_DOCS\s*([\s\S]*?)(?=###\s*INLINE_COMMENTS|$)/i);
  const inlineMatch  = text.match(/###\s*INLINE_COMMENTS\s*([\s\S]*?)$/i);

  if (readmeMatch)  results.readme  += readmeMatch[1].trim() + '\n\n';
  if (apiMatch)     results.apiDocs += apiMatch[1].trim()    + '\n\n';

  if (inlineMatch) {
    const raw = inlineMatch[1].replace(/```json|```/g, '').trim();
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) results.inlineComments.push(...parsed);
    } catch {
      if (verbose) console.warn('[warn] Could not parse INLINE_COMMENTS JSON from LLM response');
    }
  }
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
