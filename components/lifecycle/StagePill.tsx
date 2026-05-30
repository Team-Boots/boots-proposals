import type { LucideIcon } from 'lucide-react';
import { STAGE_META, type LifecycleStage, type StagePillVariant } from './types';

type SharedProps = {
  className?: string;
  icon?: LucideIcon | null;
};

type StagePillProps =
  | ({ stage: LifecycleStage; variant?: never; label?: string } & SharedProps)
  | ({ stage?: never; variant: StagePillVariant; label: string } & SharedProps);

export function StagePill(props: StagePillProps) {
  const { className, icon } = props;

  const resolved =
    props.stage !== undefined
      ? {
          variant: STAGE_META[props.stage].pillVariant,
          label: props.label ?? STAGE_META[props.stage].label,
          Icon: icon === undefined ? STAGE_META[props.stage].Icon : icon,
        }
      : {
          variant: props.variant,
          label: props.label,
          Icon: icon === undefined ? null : icon,
        };

  const classes = ['pill', `pill-${resolved.variant}`, className].filter(Boolean).join(' ');

  return (
    <span className={classes}>
      {resolved.Icon ? <resolved.Icon size={11} aria-hidden="true" /> : null}
      <span>{resolved.label}</span>
    </span>
  );
}
