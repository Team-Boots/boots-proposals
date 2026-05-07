import { createSupabaseServer } from '@/lib/supabase';
import type {
  RfpCategory,
  RfpRequirement,
  RfpStatus,
} from '@/components/rfp';

interface RfpRequirementRow {
  id: string;
  code: string;
  category: RfpCategory;
  requirement: string;
  evidence: string | null;
  mapped_section: string | null;
  status: RfpStatus;
  brain_confidence: number | null;
}

export async function loadRfpRequirements(
  proposalId: string,
  orgId: string,
): Promise<RfpRequirement[]> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('rfp_requirements')
    .select('id, code, category, requirement, evidence, mapped_section, status, brain_confidence')
    .eq('proposal_id', proposalId)
    .eq('org_id', orgId)
    .order('code', { ascending: true });

  if (error || !data) return [];

  return (data as RfpRequirementRow[]).map((row) => ({
    id: row.id,
    code: row.code,
    category: row.category,
    requirement: row.requirement,
    evidence: row.evidence,
    mappedSection: row.mapped_section,
    status: row.status,
    brainConfidence: row.brain_confidence,
  }));
}
