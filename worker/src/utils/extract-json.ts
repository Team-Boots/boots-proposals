/**
 * Extracts a JSON object from Claude's response text.
 * Handles bare JSON, ```json fences, and JSON embedded in prose.
 * Repairs common Claude JSON issues: trailing commas, truncated output.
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

  // Try parsing as-is first
  const raw = jsonMatch ? jsonMatch[0] : truncatedMatch![0];
  try {
    return JSON.parse(raw);
  } catch {
    // Fall through to repair attempts
  }

  // Repair: strip trailing commas before } or ]
  const repaired = raw.replace(/,\s*([}\]])/g, '$1');
  try {
    return JSON.parse(repaired);
  } catch {
    // Fall through to truncation repair
  }

  // Repair: close truncated JSON (Claude hit max_tokens)
  // Count unmatched brackets and braces, append closers
  let closers = '';
  let inString = false;
  let escape = false;
  const stack: string[] = [];
  for (const ch of repaired) {
    if (escape) { escape = false; continue; }
    if (ch === '\\' && inString) { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') stack.pop();
  }
  // If we're inside a string, close it first
  if (inString) closers += '"';
  // Close all open brackets/braces in reverse order
  while (stack.length) closers += stack.pop();

  if (closers) {
    try {
      return JSON.parse(repaired + closers);
    } catch {
      // All repair attempts failed
    }
  }

  // Nothing worked — throw with the original error
  return JSON.parse(raw);
}
