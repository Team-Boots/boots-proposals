export interface LeadInfo {
  name: string;
  email: string;
}

export function parseLeadCaptured(text: string): LeadInfo | null {
  const match = text.match(/<lead_captured>\s*([\s\S]*?)\s*<\/lead_captured>/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[1]);
    if (parsed.name && parsed.email) {
      return { name: parsed.name, email: parsed.email };
    }
    return null;
  } catch {
    return null;
  }
}

export function stripLeadCapturedTag(text: string): string {
  return text.replace(/<lead_captured>[\s\S]*?<\/lead_captured>/g, '').trim();
}
