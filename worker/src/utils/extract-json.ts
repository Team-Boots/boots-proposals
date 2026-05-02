/**
 * Extracts a JSON object from Claude's response text.
 * Handles bare JSON, ```json fences, and JSON embedded in prose.
 * Repairs common Claude JSON issues: trailing commas, truncated output,
 * smart quotes, single-quoted strings, and unquoted property names.
 */
export function extractJson(text: string): Record<string, unknown> {
  let jsonText = text.trim();
  const fenceMatch = jsonText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) {
    jsonText = fenceMatch[1].trim();
  }
  // Match complete JSON object, or fall back to truncated (opening { with no closing })
  const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
  const truncatedMatch = !jsonMatch ? jsonText.match(/\{[\s\S]*/) : null;
  if (!jsonMatch && !truncatedMatch) {
    throw new Error('Failed to extract valid JSON from AI response');
  }
  const raw = jsonMatch ? jsonMatch[0] : truncatedMatch![0];

  const stripTrailingCommas = (s: string) => s.replace(/,\s*([}\]])/g, '$1');
  const closeTruncation = (s: string) => s + computeMissingClosers(s);

  // Try repair strategies in order of decreasing trust in the input.
  const repaired = repairJsSyntax(raw);
  const attempts = [
    raw,
    stripTrailingCommas(raw),
    repaired,
    stripTrailingCommas(repaired),
    closeTruncation(stripTrailingCommas(raw)),
    closeTruncation(stripTrailingCommas(repaired)),
  ];
  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try next
    }
  }
  // All repairs failed — surface the original parse error.
  return JSON.parse(raw);
}

/**
 * Convert JS-flavored syntax to strict JSON:
 *  - smart quotes → ASCII
 *  - single-quoted strings → double-quoted (escaping embedded double quotes)
 *  - unquoted property names at structural positions → quoted
 *
 * String contents are preserved; the structural-position check ensures
 * keywords like true/false/null and identifiers inside string values are
 * not accidentally rewritten.
 */
function repairJsSyntax(input: string): string {
  const normalized = input
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

  let out = '';
  let i = 0;
  let inDouble = false;
  let inSingle = false;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < normalized.length) {
        out += normalized[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (inSingle) {
      if (ch === '\\' && i + 1 < normalized.length) {
        out += '\\' + normalized[i + 1];
        i += 2;
        continue;
      }
      if (ch === "'") {
        out += '"';
        inSingle = false;
        i++;
        continue;
      }
      if (ch === '"') {
        out += '\\"';
        i++;
        continue;
      }
      out += ch;
      i++;
      continue;
    }
    if (ch === '"') {
      out += ch;
      inDouble = true;
      i++;
      continue;
    }
    if (ch === "'") {
      out += '"';
      inSingle = true;
      i++;
      continue;
    }
    // Outside any string: at a structural position (start of object or
    // after a comma), quote a bare identifier that's followed by a colon.
    const lastChar = out.replace(/\s+$/, '').slice(-1);
    if (lastChar === '' || lastChar === '{' || lastChar === ',') {
      const idMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s*:/.exec(normalized.slice(i));
      if (idMatch) {
        out += '"' + idMatch[1] + '"';
        i += idMatch[1].length;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function computeMissingClosers(s: string): string {
  let inString = false;
  let escape = false;
  const stack: string[] = [];
  for (const ch of s) {
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') stack.pop();
  }
  let closers = '';
  if (inString) closers += '"';
  while (stack.length) closers += stack.pop();
  return closers;
}
