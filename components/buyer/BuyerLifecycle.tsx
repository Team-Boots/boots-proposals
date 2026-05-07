import { LifecycleStepper, type LifecycleStage } from '@/components/lifecycle';

const BUYER_STAGES: readonly LifecycleStage[] = [
  'sent',
  'viewed',
  'signed',
  'deposit',
  'onboarding',
] as const;

export interface BuyerLifecycleProps {
  currentStage: LifecycleStage;
  className?: string;
}

export default function BuyerLifecycle({ currentStage, className }: BuyerLifecycleProps) {
  return (
    <LifecycleStepper
      stages={BUYER_STAGES}
      currentStage={currentStage}
      variant="linear"
      className={className}
    />
  );
}
