import {
  CreditCard,
  Eye,
  PenTool,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export type LifecycleStage =
  | 'generated'
  | 'reviewed'
  | 'sent'
  | 'viewed'
  | 'signed'
  | 'deposit'
  | 'onboarding';

export const LIFECYCLE_STAGES = [
  'generated',
  'reviewed',
  'sent',
  'viewed',
  'signed',
  'deposit',
  'onboarding',
] as const satisfies readonly LifecycleStage[];

export type StagePillVariant =
  | 'draft'
  | 'review'
  | 'approved'
  | 'sent'
  | 'viewed'
  | 'changes'
  | 'signed'
  | 'deposit'
  | 'onboarding'
  | 'rfp'
  | 'lost'
  | 'completed';

export interface StageMeta {
  label: string;
  meta: string;
  pillVariant: StagePillVariant;
  Icon: LucideIcon;
}

export const STAGE_META: Record<LifecycleStage, StageMeta> = {
  generated:  { label: 'Generated',  meta: 'AI draft',          pillVariant: 'draft',      Icon: Sparkles },
  reviewed:   { label: 'Reviewed',   meta: 'Human approved',    pillVariant: 'review',     Icon: ShieldCheck },
  sent:       { label: 'Sent',       meta: 'Link delivered',    pillVariant: 'sent',       Icon: Send },
  viewed:     { label: 'Viewed',     meta: 'Buyer engaged',     pillVariant: 'viewed',     Icon: Eye },
  signed:     { label: 'Signed',     meta: 'Locked version',    pillVariant: 'signed',     Icon: PenTool },
  deposit:    { label: 'Deposit',    meta: 'Payment captured',  pillVariant: 'deposit',    Icon: CreditCard },
  onboarding: { label: 'Onboarding', meta: 'Delivery started',  pillVariant: 'onboarding', Icon: Rocket },
};

export function stageIndex(stage: LifecycleStage): number {
  return LIFECYCLE_STAGES.indexOf(stage);
}
