/**
 * Extracts a JSON object from Claude's response text.
 * Handles bare JSON, ```json fences, and JSON embedded in prose.
 */
export function extractJson(text: string): Record<string, unknown> {
  let jsonText = text.trim();
  const fenceMatch = jsonText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) {
    jsonText = fenceMatch[1].trim();
  }
  const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Failed to extract valid JSON from AI response');
  }
  return JSON.parse(jsonMatch[0]);
}
