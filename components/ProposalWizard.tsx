'use client';

import { useState, useEffect } from 'react';
import { Upload, FileText, MessageSquare, ArrowLeft, ArrowRight, Sparkles, Loader2, Search } from 'lucide-react';
import type { ClientRecord } from '@/lib/types';

const PROJECT_TYPES = [
  { value: 'web_app', label: 'Web Application', icon: '🌐' },
  { value: 'mobile_app', label: 'Mobile App', icon: '📱' },
  { value: 'ai_automation', label: 'AI & Automation', icon: '🤖' },
  { value: 'marketing', label: 'Marketing Campaign', icon: '📣' },
  { value: 'consulting', label: 'Consulting', icon: '💼' },
  { value: 'design', label: 'Design Project', icon: '🎨' },
  { value: 'other', label: 'Other', icon: '📋' },
] as const;

const BUDGET_RANGES = [
  { value: 'under_5k', label: 'Under $5K' },
  { value: '5k_15k', label: '$5K - $15K' },
  { value: '15k_50k', label: '$15K - $50K' },
  { value: 'over_50k', label: '$50K+' },
];

const TIMELINE_OPTIONS = [
  { value: 'under_1_month', label: 'Under 1 month' },
  { value: '1_3_months', label: '1 - 3 months' },
  { value: '3_6_months', label: '3 - 6 months' },
  { value: 'over_6_months', label: '6+ months' },
];

const DESCRIPTION_PLACEHOLDERS: Record<string, string> = {
  web_app: 'e.g. Build a customer portal with user accounts, a dashboard, and payment processing using Stripe...',
  mobile_app: 'e.g. Create an iOS and Android app for our fitness brand that tracks workouts, nutrition, and connects to wearables...',
  ai_automation: 'e.g. Build an AI chatbot for customer support that integrates with our Zendesk system and can handle 80% of common questions...',
  marketing: 'e.g. Launch a digital marketing campaign for our new product including landing pages, email sequences, and social media content...',
  consulting: 'e.g. Conduct an AI readiness assessment for our organization, recommend automation opportunities, and create an implementation roadmap...',
  design: 'e.g. Redesign our company website with a modern look, create a brand style guide, and design key marketing collateral...',
  other: 'Describe your project in a few sentences...',
};

interface WizardData {
  projectType: string;
  clientName: string;
  clientId: string | null;
  description: string;
  budgetRange: string;
  timeline: string;
  otherProjectType: string;
}

interface Props {
  onGenerate: (compiledNotes: string, projectType: string) => void;
  onSwitchToUpload: () => void;
  onSwitchToNotes: () => void;
  generating: boolean;
}

export default function ProposalWizard({ onGenerate, onSwitchToUpload, onSwitchToNotes, generating }: Props) {
  const [step, setStep] = useState(0);
  const [wizardData, setWizardData] = useState<WizardData>({
    projectType: '',
    clientName: '',
    clientId: null,
    description: '',
    budgetRange: '',
    timeline: '',
    otherProjectType: '',
  });
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);

  const totalSteps = 5;

  useEffect(() => {
    fetch('/api/clients')
      .then((res) => (res.ok ? res.json() : []))
      .then(setClients)
      .catch(() => {});
  }, []);

  const filteredClients = clients.filter((c) =>
    c.name.toLowerCase().includes(clientSearch.toLowerCase())
  );

  function compileNotes(): string {
    const projectLabel = PROJECT_TYPES.find((t) => t.value === wizardData.projectType)?.label
      || wizardData.otherProjectType
      || 'General';
    const budgetLabel = BUDGET_RANGES.find((b) => b.value === wizardData.budgetRange)?.label || 'Not specified';
    const timelineLabel = TIMELINE_OPTIONS.find((t) => t.value === wizardData.timeline)?.label || 'Not specified';

    return [
      `PROJECT TYPE: ${projectLabel}`,
      wizardData.clientName ? `CLIENT: ${wizardData.clientName}` : '',
      `DESCRIPTION: ${wizardData.description}`,
      `BUDGET RANGE: ${budgetLabel}`,
      `TIMELINE: ${timelineLabel}`,
    ].filter(Boolean).join('\n');
  }

  function handleGenerate() {
    const notes = compileNotes();
    const projectType = wizardData.projectType === 'other'
      ? wizardData.otherProjectType || 'other'
      : wizardData.projectType;
    onGenerate(notes, projectType);
  }

  function canProceed(): boolean {
    switch (step) {
      case 0: return true; // Entry choice
      case 1: return !!wizardData.projectType && (wizardData.projectType !== 'other' || !!wizardData.otherProjectType.trim());
      case 2: return true; // Client is optional
      case 3: return !!wizardData.description.trim();
      case 4: return true; // Budget/timeline optional
      default: return false;
    }
  }

  async function handleCreateClient() {
    if (!clientSearch.trim()) return;
    setCreatingClient(true);
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clientSearch.trim() }),
      });
      if (res.ok) {
        const newClient = await res.json();
        setWizardData((d) => ({ ...d, clientName: newClient.name, clientId: newClient.id }));
        setClientSearch('');
        setShowClientDropdown(false);
      }
    } finally {
      setCreatingClient(false);
    }
  }

  const progressPercent = ((step + 1) / (totalSteps + 1)) * 100;

  return (
    <div className="flex flex-col items-center px-6 pt-12 pb-20 max-w-xl mx-auto">
      {/* Progress bar */}
      {step > 0 && (
        <div className="w-full mb-8">
          <div className="h-1 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--gold)] rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-gray-400 text-xs mt-2 text-right">Step {step} of {totalSteps}</p>
        </div>
      )}

      {/* Step 0: How do you want to start? */}
      {step === 0 && (
        <div className="w-full">
          <h2 className="text-2xl font-bold text-gray-900 mb-2 text-center">Create a Proposal</h2>
          <p className="text-gray-500 text-center mb-8">Choose how you want to get started</p>
          <div className="space-y-3">
            <button
              onClick={onSwitchToUpload}
              className="w-full flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-xl hover:border-[var(--gold)]/30 hover:bg-gray-50 transition-colors text-left shadow-sm"
            >
              <div className="p-2.5 bg-gray-100 rounded-lg"><Upload size={20} className="text-[var(--gold)]" /></div>
              <div>
                <span className="font-medium text-gray-900">Upload a document</span>
                <p className="text-sm text-gray-400">PDF, DOCX, or TXT with project details</p>
              </div>
            </button>
            <button
              onClick={onSwitchToNotes}
              className="w-full flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-xl hover:border-[var(--gold)]/30 hover:bg-gray-50 transition-colors text-left shadow-sm"
            >
              <div className="p-2.5 bg-gray-100 rounded-lg"><FileText size={20} className="text-[var(--gold)]" /></div>
              <div>
                <span className="font-medium text-gray-900">Paste meeting notes</span>
                <p className="text-sm text-gray-400">Paste notes, bullet points, or a brief description</p>
              </div>
            </button>
            <button
              onClick={() => setStep(1)}
              className="w-full flex items-center gap-4 p-4 bg-[var(--gold)]/10 border border-[var(--gold)]/20 rounded-xl hover:border-[var(--gold)]/40 hover:bg-[var(--gold)]/15 transition-colors text-left shadow-sm"
            >
              <div className="p-2.5 bg-[var(--gold)]/20 rounded-lg"><MessageSquare size={20} className="text-[var(--gold)]" /></div>
              <div>
                <span className="font-medium text-[var(--gold)]">Answer a few questions</span>
                <p className="text-sm text-gray-500">We will guide you through it -- no notes needed</p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Step 1: Project type */}
      {step === 1 && (
        <div className="w-full">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">What type of project is this?</h2>
          <p className="text-gray-500 mb-6">This helps us generate the right proposal sections</p>
          <div className="grid grid-cols-2 gap-3">
            {PROJECT_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => setWizardData((d) => ({ ...d, projectType: type.value }))}
                className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all text-left ${
                  wizardData.projectType === type.value
                    ? 'border-[var(--gold)] bg-[var(--gold)]/10'
                    : 'border-gray-200 bg-white hover:border-gray-300 shadow-sm'
                }`}
              >
                <span className="text-xl">{type.icon}</span>
                <span className={`text-sm font-medium ${wizardData.projectType === type.value ? 'text-[var(--gold)]' : 'text-gray-900'}`}>
                  {type.label}
                </span>
              </button>
            ))}
          </div>
          {wizardData.projectType === 'other' && (
            <input
              type="text"
              value={wizardData.otherProjectType}
              onChange={(e) => setWizardData((d) => ({ ...d, otherProjectType: e.target.value }))}
              placeholder="Describe your project type..."
              className="w-full mt-3 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-[var(--gold)]/50"
            />
          )}
        </div>
      )}

      {/* Step 2: Client info */}
      {step === 2 && (
        <div className="w-full">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Who is this for?</h2>
          <p className="text-gray-500 mb-6">Optional -- you can add a client later</p>
          <div className="relative">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={clientSearch || wizardData.clientName}
                onChange={(e) => {
                  setClientSearch(e.target.value);
                  setWizardData((d) => ({ ...d, clientName: e.target.value, clientId: null }));
                  setShowClientDropdown(true);
                }}
                onFocus={() => setShowClientDropdown(true)}
                placeholder="Search existing clients or type a new name..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-[var(--gold)]/50"
              />
            </div>
            {showClientDropdown && clientSearch && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-40 overflow-y-auto">
                {filteredClients.map((client) => (
                  <button
                    key={client.id}
                    onClick={() => {
                      setWizardData((d) => ({ ...d, clientName: client.name, clientId: client.id }));
                      setClientSearch('');
                      setShowClientDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-900 hover:bg-gray-50 transition-colors"
                  >
                    {client.name}
                    {client.location && <span className="text-gray-400 ml-2">{client.location}</span>}
                  </button>
                ))}
                {!filteredClients.some((c) => c.name.toLowerCase() === clientSearch.toLowerCase()) && (
                  <button
                    onClick={handleCreateClient}
                    disabled={creatingClient}
                    className="w-full text-left px-4 py-2.5 text-sm text-[var(--gold-dark)] hover:bg-amber-50 transition-colors border-t border-gray-100 font-medium"
                  >
                    {creatingClient ? 'Creating...' : `Create "${clientSearch.trim()}"`}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Description */}
      {step === 3 && (
        <div className="w-full">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Describe the project</h2>
          <p className="text-gray-500 mb-6">A few sentences is all we need to generate a full proposal</p>
          <textarea
            value={wizardData.description}
            onChange={(e) => setWizardData((d) => ({ ...d, description: e.target.value }))}
            placeholder={DESCRIPTION_PLACEHOLDERS[wizardData.projectType] || DESCRIPTION_PLACEHOLDERS.other}
            className="w-full min-h-[160px] px-4 py-3 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-[var(--gold)]/50 text-sm leading-relaxed resize-none"
          />
          <p className="text-gray-300 text-xs mt-2">{wizardData.description.length} characters</p>
        </div>
      )}

      {/* Step 4: Budget & Timeline */}
      {step === 4 && (
        <div className="w-full">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Budget & Timeline</h2>
          <p className="text-gray-500 mb-6">Optional -- helps us suggest realistic pricing</p>

          <label className="text-sm font-medium text-gray-600 mb-2 block">Estimated Budget</label>
          <div className="grid grid-cols-2 gap-2 mb-6">
            {BUDGET_RANGES.map((budget) => (
              <button
                key={budget.value}
                onClick={() => setWizardData((d) => ({ ...d, budgetRange: d.budgetRange === budget.value ? '' : budget.value }))}
                className={`px-4 py-2.5 rounded-lg border text-sm transition-all ${
                  wizardData.budgetRange === budget.value
                    ? 'border-[var(--gold)] bg-[var(--gold)]/10 text-[var(--gold)]'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                {budget.label}
              </button>
            ))}
          </div>

          <label className="text-sm font-medium text-gray-600 mb-2 block">Expected Timeline</label>
          <div className="grid grid-cols-2 gap-2">
            {TIMELINE_OPTIONS.map((tl) => (
              <button
                key={tl.value}
                onClick={() => setWizardData((d) => ({ ...d, timeline: d.timeline === tl.value ? '' : tl.value }))}
                className={`px-4 py-2.5 rounded-lg border text-sm transition-all ${
                  wizardData.timeline === tl.value
                    ? 'border-[var(--gold)] bg-[var(--gold)]/10 text-[var(--gold)]'
                    : 'border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                {tl.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 5: Review & Generate */}
      {step === 5 && (
        <div className="w-full">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Ready to generate</h2>
          <p className="text-gray-500 mb-6">Review your details and hit generate</p>

          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 mb-6 shadow-sm">
            <div className="flex justify-between">
              <span className="text-gray-400 text-sm">Project Type</span>
              <span className="text-gray-900 text-sm font-medium">
                {PROJECT_TYPES.find((t) => t.value === wizardData.projectType)?.label || wizardData.otherProjectType || '-'}
              </span>
            </div>
            {wizardData.clientName && (
              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Client</span>
                <span className="text-gray-900 text-sm font-medium">{wizardData.clientName}</span>
              </div>
            )}
            <div>
              <span className="text-gray-400 text-sm block mb-1">Description</span>
              <p className="text-gray-700 text-sm">{wizardData.description}</p>
            </div>
            {wizardData.budgetRange && (
              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Budget</span>
                <span className="text-gray-900 text-sm font-medium">
                  {BUDGET_RANGES.find((b) => b.value === wizardData.budgetRange)?.label}
                </span>
              </div>
            )}
            {wizardData.timeline && (
              <div className="flex justify-between">
                <span className="text-gray-400 text-sm">Timeline</span>
                <span className="text-gray-900 text-sm font-medium">
                  {TIMELINE_OPTIONS.find((t) => t.value === wizardData.timeline)?.label}
                </span>
              </div>
            )}
          </div>

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-xl hover:bg-[var(--gold-dark)] disabled:opacity-50 transition-colors"
          >
            {generating ? (
              <><Loader2 size={18} className="animate-spin" /> Generating Proposal...</>
            ) : (
              <><Sparkles size={18} /> Generate Proposal</>
            )}
          </button>
        </div>
      )}

      {/* Navigation */}
      {step > 0 && step <= totalSteps && (
        <div className="w-full flex items-center justify-between mt-8">
          <button
            onClick={() => setStep((s) => s - 1)}
            className="flex items-center gap-2 text-gray-400 hover:text-gray-900 text-sm transition-colors"
          >
            <ArrowLeft size={16} /> Back
          </button>
          {step < totalSteps && (
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={!canProceed()}
              className="flex items-center gap-2 px-5 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50 transition-colors"
            >
              {step === 2 && !wizardData.clientName ? 'Skip' : 'Continue'} <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
