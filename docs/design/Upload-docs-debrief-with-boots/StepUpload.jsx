// Step 1 — Upload client materials.
// Dropzone, file list, "Use sample files for demo" link → opens a small
// modal that pre-fills two demo files so the rest of the flow can run.

const SAMPLE_BUNDLES = [
  {
    id: 'acme-dental',
    title: 'Acme Dental — discovery call',
    sub: 'Transcript (38 min) + RFP brief (3 pages)',
    files: [
      { name: 'acme-dental-discovery.txt', size: '42 KB', kind: 'TXT' },
      { name: 'acme-dental-rfp-v2.pdf', size: '186 KB', kind: 'PDF' },
    ],
  },
  {
    id: 'eola-tap',
    title: 'Eola Tap House — meeting notes',
    sub: 'Notes from 2nd call + last-year SOW',
    files: [
      { name: 'eola-tap-call-notes.docx', size: '28 KB', kind: 'DOCX' },
      { name: 'eola-tap-sow-2025.pdf', size: '94 KB', kind: 'PDF' },
    ],
  },
  {
    id: 'med-spa',
    title: 'Glow Med Spa — RFP',
    sub: 'Inbound RFP, 6 pages',
    files: [
      { name: 'glow-med-spa-rfp.pdf', size: '312 KB', kind: 'PDF' },
    ],
  },
];

function StepUpload({ files, setFiles, onContinue }) {
  const [drag, setDrag] = React.useState(false);
  const [showSamples, setShowSamples] = React.useState(false);
  const inputRef = React.useRef(null);

  function addFiles(list) {
    const next = Array.from(list).map((f) => ({
      name: f.name,
      size: formatSize(f.size),
      kind: extOf(f.name),
    }));
    setFiles((prev) => [...prev, ...next]);
  }

  function onDrop(e) {
    e.preventDefault();
    setDrag(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  }

  function pickSample(bundle) {
    setFiles(bundle.files);
    setShowSamples(false);
  }

  const canContinue = files.length > 0;

  return (
    <div className="fade-in">
      <div className="card-head">
        <h1 className="card-title">Upload client materials</h1>
        <p className="card-sub">
          I'll extract the key details — client name, goals, pain points, deliverables, and anything missing.
        </p>
      </div>

      <div
        className={'dropzone' + (drag ? ' drag' : '')}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
      >
        <div className="dropzone-title">Drop files here, or click to select</div>
        <div className="dropzone-sub">
          Meeting notes<span className="dot">·</span>
          Transcripts<span className="dot">·</span>
          PDFs<span className="dot">·</span>
          DOCX<span className="dot">·</span>
          RFPs<span className="dot">·</span>
          SOWs
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <ul className="filelist" aria-label="Uploaded files">
          {files.map((f, i) => (
            <li key={i} className="file-row">
              <div className="file-icon">{f.kind}</div>
              <div className="file-name">{f.name}</div>
              <div className="file-size">{f.size}</div>
              <button
                className="file-x"
                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                aria-label={`Remove ${f.name}`}
              >✕</button>
            </li>
          ))}
        </ul>
      )}

      <div className="btn-row">
        <button
          className="btn btn-primary"
          aria-disabled={!canContinue}
          onClick={() => canContinue && onContinue()}
        >
          Extract with Boots →
        </button>
        <button className="helper-link" onClick={() => setShowSamples(true)}>
          Use sample files for demo ↑
        </button>
      </div>

      {showSamples && (
        <div className="sample-overlay" onClick={() => setShowSamples(false)}>
          <div className="sample-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Use sample files</h3>
            <p>Pick a bundle and I'll preload it so you can see the flow end-to-end.</p>
            <div className="sample-list">
              {SAMPLE_BUNDLES.map((b) => (
                <div key={b.id} className="sample-item" onClick={() => pickSample(b)}>
                  <div className="sample-item-icon">{b.files[0].kind}</div>
                  <div>
                    <div className="sample-item-title">{b.title}</div>
                    <div className="sample-item-sub">{b.sub}</div>
                  </div>
                </div>
              ))}
            </div>
            <button className="btn btn-secondary" onClick={() => setShowSamples(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return (m ? m[1] : 'FILE').toUpperCase().slice(0, 4);
}
function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

window.StepUpload = StepUpload;
