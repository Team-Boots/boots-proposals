interface UsageItem {
  label: string;
  current: number;
  max: number;
}

interface UsageWidgetProps {
  items: UsageItem[];
}

function getBarColor(percentage: number): string {
  if (percentage >= 90) return 'bg-red-500';
  if (percentage >= 70) return 'bg-[var(--gold)]';
  return 'bg-emerald-500';
}

export default function UsageWidget({ items }: UsageWidgetProps) {
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const isUnlimited = item.max === Infinity;
        const percentage = isUnlimited ? 0 : Math.round((item.current / item.max) * 100);

        return (
          <div key={item.label}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-700 font-medium">{item.label}</span>
              <span className="text-gray-400">
                {isUnlimited
                  ? `${item.current} / Unlimited`
                  : `${item.current} / ${item.max}`}
              </span>
            </div>
            {isUnlimited ? (
              <div className="h-2 rounded-full bg-gray-200">
                <div className="h-full rounded-full bg-emerald-500 w-0" />
              </div>
            ) : (
              <div className="h-2 rounded-full bg-gray-200">
                <div
                  className={`h-full rounded-full ${getBarColor(percentage)}`}
                  style={{ width: `${Math.min(percentage, 100)}%` }}
                  data-testid={`bar-${item.label}`}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
