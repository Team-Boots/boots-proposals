// Portal header — matches the user's screenshot: B./BOOTS PORTAL,
// Home (active gold pill), Brain 100%, Proposals, Clients, Services,
// Templates, Reports (Enterprise pill), org switcher.
function PortalHeader({ active = 'Home' }) {
  const tabs = [
    { id: 'Home', label: 'Home' },
    { id: 'Brain', label: 'Brain', pill: '100%', pillKind: 'live' },
    { id: 'Proposals', label: 'Proposals' },
    { id: 'Clients', label: 'Clients' },
    { id: 'Services', label: 'Services' },
    { id: 'Templates', label: 'Templates' },
    { id: 'Reports', label: 'Reports', pill: 'Enterprise', pillKind: 'muted' },
  ];
  return (
    <header className="ph">
      <div className="ph-inner">
        <div className="ph-brand">
          <div className="ph-mark">B<span className="dot">.</span></div>
          <div className="ph-sub">BOOTS PORTAL</div>
        </div>
        <nav className="ph-nav">
          {tabs.map((t) => (
            <button
              key={t.id}
              className={'ph-tab' + (t.id === active ? ' active' : '')}
            >
              {t.id === 'Brain' && (
                <span aria-hidden style={{ fontSize: 12, opacity: 0.85 }}>◎</span>
              )}
              {t.label}
              {t.pill && (
                <span className={'pill' + (t.pillKind === 'muted' ? ' muted' : '')}>
                  {t.pill}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="ph-actions">
          <div className="ph-org" title="Switch organization">
            <div className="ph-org-av">BO</div>
            <div className="ph-org-name">
              Boots On The Ground
              <small>AI</small>
            </div>
            <span className="ph-org-caret">▾</span>
          </div>
        </div>
      </div>
    </header>
  );
}
window.PortalHeader = PortalHeader;
