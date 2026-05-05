// Step 2 — Extracting. Live agent narration while the worker runs.
// Auto-advances after the script finishes.

const EXTRACT_STEPS = [
  {
    who: 'Boots',
    color: '#F7B844',
    icon: 'check-circle-2',
    msg: (files) => <>Got it — <strong>{files} file{files === 1 ? '' : 's'}</strong> received. Spinning up the extractor.</>,
    delay: 600,
  },
  {
    who: 'Researcher',
    color: '#2563EB',
    icon: 'search',
    msg: () => <>Parsing transcripts and PDFs. Pulling out names, dates, dollar amounts, and anything that looks like scope.</>,
    delay: 1500,
  },
  {
    who: 'Researcher',
    color: '#2563EB',
    icon: 'search',
    msg: () => <>Cross-checking against <strong>your client list</strong> and <strong>org brain</strong>. New prospect — adding to clients now.</>,
    delay: 1700,
  },
  {
    who: 'Strategist',
    color: '#7C3AED',
    icon: 'target',
    msg: () => <>Mapping pain points to your service catalog. Three of these are dead-on for your <strong>Patient Acquisition</strong> package.</>,
    delay: 1700,
  },
  {
    who: 'Reviewer',
    color: '#D97706',
    icon: 'scan-search',
    msg: () => <>Looking for missing info before draft. <strong>Pricing</strong>, <strong>timeline</strong>, and <strong>approval terms</strong> aren't on paper yet — I'll flag them.</>,
    delay: 1700,
  },
  {
    who: 'Boots',
    color: '#F7B844',
    icon: 'check-circle-2',
    msg: () => <>Deal Brief is ready. Take a look before I draft.</>,
    delay: 900,
  },
];

function agentIconUrl(name) {
  return `https://unpkg.com/lucide-static@0.563.0/icons/${name}.svg`;
}

function StepExtracting({ files, onDone }) {
  const [shown, setShown] = React.useState(0);
  const total = EXTRACT_STEPS.length;

  React.useEffect(() => {
    if (shown >= total) {
      const t = setTimeout(onDone, 700);
      return () => clearTimeout(t);
    }
    const cur = EXTRACT_STEPS[shown];
    const t = setTimeout(() => setShown((n) => n + 1), cur.delay);
    return () => clearTimeout(t);
  }, [shown, total, onDone]);

  const fileNames = files.map((f) => f.name).join(', ');

  return (
    <div className="fade-in">
      <div className="card-head">
        <h1 className="card-title">Extracting your Deal Brief</h1>
        <p className="card-sub">
          The extractor is working through your files. About 60 seconds — you'll see exactly what Boots finds.
        </p>
      </div>

      <div className="extract-shell">
        <div className="extract-eyebrow">
          <span className="live-dot"></span>
          AGENTS · LIVE
        </div>
        <div className="extract-title">Reading your call materials</div>
        <div className="extract-files">{fileNames || '— no files —'}</div>

        <div className="feed">
          {EXTRACT_STEPS.slice(0, shown).map((s, i) => (
            <div className="feed-row" key={i}>
              <div className="feed-av" style={{ background: s.color + '33' }}>
                <img src={agentIconUrl(s.icon)} alt="" />
              </div>
              <div className="feed-body">
                <div className="feed-who" style={{ color: s.color }}>[{s.who}]</div>
                <div className="feed-msg">{s.msg(files.length)}</div>
              </div>
            </div>
          ))}
          {shown < total && (
            <div className="feed-row">
              <div
                className="feed-av"
                style={{ background: EXTRACT_STEPS[shown].color + '33' }}
              >
                <img src={agentIconUrl(EXTRACT_STEPS[shown].icon)} alt="" />
              </div>
              <div className="feed-body">
                <div className="feed-who" style={{ color: EXTRACT_STEPS[shown].color }}>
                  [{EXTRACT_STEPS[shown].who}]
                </div>
                <div className="feed-msg thinking">working</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="btn-row" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>
          You can leave this tab — Boots will keep working in the background.
        </span>
      </div>
    </div>
  );
}

window.StepExtracting = StepExtracting;
