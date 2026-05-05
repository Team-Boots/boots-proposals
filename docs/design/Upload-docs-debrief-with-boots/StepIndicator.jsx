// 4-step progress indicator for the Upload flow
function StepIndicator({ step }) {
  // step is 1..4 (1-indexed)
  const dots = [1, 2, 3, 4];
  return (
    <div className="steps" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step}>
      {dots.map((n, i) => {
        const state = n < step ? 'done' : n === step ? 'active' : 'pending';
        const lineState =
          n < step ? 'done' :
          n === step ? 'active' : 'pending';
        return (
          <React.Fragment key={n}>
            <div className={'step-dot ' + state}>
              {state !== 'done' && <span className="num">{n}</span>}
            </div>
            {i < dots.length - 1 && (
              <div className={'step-line ' + lineState} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
window.StepIndicator = StepIndicator;
