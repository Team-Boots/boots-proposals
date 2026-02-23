'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import {
  Upload,
  MessageSquare,
  FileText,
  Sparkles,
  Check,
  Send,
  Monitor,
  Heart,
  Megaphone,
  HardHat,
  GraduationCap,
  ShoppingBag,
  Scale,
  TrendingUp,
  UtensilsCrossed,
  Home,
  Palette,
  MoreHorizontal,
} from 'lucide-react';
import {
  INDUSTRIES,
  PROJECT_TYPES,
  BUDGET_RANGES,
  TIMELINE_OPTIONS,
} from '@/lib/wizard-config';

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>> = {
  Monitor, Heart, Megaphone, HardHat, GraduationCap, ShoppingBag,
  Scale, TrendingUp, UtensilsCrossed, Home, Palette, MoreHorizontal,
};

export interface WizardData {
  path: 'chat' | 'upload' | 'blank';
  industry: string | null;
  industryOther: string;
  projectType: string | null;
  projectTypeOther: string;
  budgetRange: string | null;
  timeline: string | null;
  description: string;
}

interface Props {
  userName: string;
  onComplete: (data: WizardData) => void;
  onSkip: () => void;
  onUpload: (file: File) => void;
}

const BOOTS_CHAT_AVATAR = 'https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/compressedfootprint.jpeg';

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <Image src={BOOTS_CHAT_AVATAR} alt="Boots" width={36} height={36} className="rounded-full shadow-sm flex-shrink-0" />
      <div className="bg-gray-100 rounded-2xl rounded-tl-none px-5 py-3 flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:0ms]" />
        <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:150ms]" />
        <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:300ms]" />
      </div>
    </div>
  );
}

function BootsMessage({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const [showTyping, setShowTyping] = useState(delay > 0);
  const [visible, setVisible] = useState(delay === 0);

  useEffect(() => {
    if (delay === 0) return;
    const typingTimer = setTimeout(() => {
      setShowTyping(false);
      setVisible(true);
    }, delay);
    return () => clearTimeout(typingTimer);
  }, [delay]);

  if (showTyping) return <TypingIndicator />;
  if (!visible) return null;

  return (
    <div className="flex gap-3 animate-fade-in-up">
      <Image src={BOOTS_CHAT_AVATAR} alt="Boots" width={36} height={36} className="rounded-full shadow-sm flex-shrink-0" />
      <div className="bg-gray-100 rounded-2xl rounded-tl-none px-5 py-3 text-sm text-gray-800 shadow-sm max-w-[85%]">
        {children}
      </div>
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="flex gap-3 justify-end animate-fade-in-up">
      <div className="bg-[var(--navy)] text-white rounded-2xl rounded-tr-none px-5 py-3 text-sm shadow-md max-w-[85%]">
        {text}
      </div>
    </div>
  );
}

export default function ProposalCreationWizard({ userName, onComplete, onSkip, onUpload }: Props) {
  const [currentStep, setCurrentStep] = useState(1);
  const [wizardData, setWizardData] = useState<WizardData>({
    path: 'chat',
    industry: null,
    industryOther: '',
    projectType: null,
    projectTypeOther: '',
    budgetRange: null,
    timeline: null,
    description: '',
  });
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [currentStep, completedSteps]);

  function advanceStep(step: number) {
    setCompletedSteps((prev) => new Set(prev).add(step));
    setTimeout(() => setCurrentStep(step + 1), 400);
  }

  function handlePathChoice(path: 'chat' | 'upload' | 'blank') {
    setWizardData((d) => ({ ...d, path }));
    if (path === 'blank') { onSkip(); return; }
    if (path === 'upload') { fileInputRef.current?.click(); return; }
    advanceStep(1);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
    e.target.value = '';
  }

  function handleIndustrySelect(industryId: string) {
    setWizardData((d) => ({ ...d, industry: industryId }));
    if (industryId !== 'other') advanceStep(2);
  }

  function handleIndustryOtherSubmit() {
    if (wizardData.industryOther.trim()) advanceStep(2);
  }

  function handleProjectTypeSelect(typeId: string) {
    setWizardData((d) => ({ ...d, projectType: typeId }));
    if (typeId !== 'other') advanceStep(3);
  }

  function handleProjectTypeOtherSubmit() {
    if (wizardData.projectTypeOther.trim()) advanceStep(3);
  }

  function handleBudgetTimelineDone() { advanceStep(4); }

  function handleDescriptionSubmit() {
    if (wizardData.description.trim()) advanceStep(5);
  }

  function handleGenerate() { onComplete(wizardData); }

  function handleStartOver() {
    setCurrentStep(1);
    setCompletedSteps(new Set());
    setWizardData({
      path: 'chat',
      industry: null,
      industryOther: '',
      projectType: null,
      projectTypeOther: '',
      budgetRange: null,
      timeline: null,
      description: '',
    });
    if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleEditFromSummary() {
    // Go back to industry step, keep selections pre-filled
    setCurrentStep(2);
    setCompletedSteps(new Set([1])); // Only keep step 1 (path choice) as completed
    if (scrollRef.current) scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function getIndustryLabel(): string {
    if (wizardData.industry === 'other') return wizardData.industryOther || 'Other';
    return INDUSTRIES.find((i) => i.id === wizardData.industry)?.label || '';
  }

  function getProjectTypeLabel(): string {
    if (wizardData.projectType === 'other') return wizardData.projectTypeOther || 'Other';
    const types = wizardData.industry ? PROJECT_TYPES[wizardData.industry] : [];
    return types?.find((t) => t.id === wizardData.projectType)?.label || '';
  }

  function getBudgetLabel(): string {
    return BUDGET_RANGES.find((b) => b.id === wizardData.budgetRange)?.label || 'Not specified';
  }

  function getTimelineLabel(): string {
    return TIMELINE_OPTIONS.find((t) => t.id === wizardData.timeline)?.label || 'Flexible';
  }

  const firstName = userName?.split(' ')[0] || 'there';

  return (
    <div className="min-h-screen bg-[#152134] flex items-start justify-center pt-4 sm:pt-8 pb-16 px-2 sm:px-4">
      <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={handleFileChange} />

      <div className="w-full max-w-[640px] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ maxHeight: 'calc(100vh - 32px)' }}>
        {/* Chat header */}
        <div className="bg-gray-50 px-5 py-3.5 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <Image src={BOOTS_CHAT_AVATAR} alt="Boots" width={32} height={32} className="rounded-full" />
            <div>
              <span className="font-bold text-gray-900 text-sm">Boots AI</span>
              <span className="text-xs text-emerald-500 ml-2">Online</span>
            </div>
          </div>
          {currentStep > 1 && (
            <button onClick={handleStartOver} className="px-3 py-1.5 text-xs font-semibold bg-[var(--navy)] text-[var(--gold)] border border-[var(--gold)]/30 rounded-lg hover:bg-[var(--navy)]/90 transition-colors">
              Start Over
            </button>
          )}
        </div>

        {/* Chat body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">

          {/* Step 1: Welcome */}
          <BootsMessage>
            Hey {firstName}! Ready to build something great? How do you want to start?
          </BootsMessage>

          {!completedSteps.has(1) && currentStep === 1 && (
            <div className="grid gap-3 ml-12 animate-fade-in-up">
              <button onClick={() => handlePathChoice('upload')} className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:border-[#F7B844]/50 hover:bg-[#F7B844]/5 transition-all text-left group">
                <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-[#F7B844]/10 transition-colors">
                  <Upload size={18} className="text-[#F7B844]" />
                </div>
                <div>
                  <span className="font-medium text-gray-900 text-sm">Upload Docs</span>
                  <p className="text-xs text-gray-500">Drop a brief, SOW, or notes and I&apos;ll extract the details</p>
                </div>
              </button>
              <button onClick={() => handlePathChoice('chat')} className="flex items-center gap-3 p-4 bg-[#F7B844]/5 border border-[#F7B844]/20 rounded-xl hover:border-[#F7B844]/50 hover:bg-[#F7B844]/10 transition-all text-left group">
                <div className="p-2 bg-[#F7B844]/10 rounded-lg group-hover:bg-[#F7B844]/20 transition-colors">
                  <MessageSquare size={18} className="text-[#F7B844]" />
                </div>
                <div>
                  <span className="font-medium text-gray-900 text-sm">Chat with Boots</span>
                  <p className="text-xs text-gray-500">Tell me about the project and I&apos;ll handle the rest</p>
                </div>
              </button>
              <button onClick={() => handlePathChoice('blank')} className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-300 hover:bg-gray-50 transition-all text-left group">
                <div className="p-2 bg-gray-100 rounded-lg transition-colors">
                  <FileText size={18} className="text-gray-500" />
                </div>
                <div>
                  <span className="font-medium text-gray-900 text-sm">Start Blank</span>
                  <p className="text-xs text-gray-500">Jump straight into the editor</p>
                </div>
              </button>
            </div>
          )}
          {completedSteps.has(1) && <UserBubble text="Let's chat — tell me what you need!" />}

          {/* Step 2: Industry */}
          {currentStep >= 2 && (
            <>
              <BootsMessage delay={completedSteps.has(2) ? 0 : 700}>What industry is this project for?</BootsMessage>
              {!completedSteps.has(2) && currentStep === 2 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {INDUSTRIES.map((industry, i) => {
                      const IconComponent = ICON_MAP[industry.icon];
                      const isSelected = wizardData.industry === industry.id;
                      const color = industry.color;
                      return (
                        <button key={industry.id} onClick={() => handleIndustrySelect(industry.id)}
                          className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border text-xs font-medium transition-all hover:-translate-y-0.5 hover:shadow-md ${isSelected ? 'ring-1' : 'border-gray-200'}`}
                          style={{
                            animationDelay: `${i * 50}ms`,
                            borderColor: isSelected ? color : undefined,
                            backgroundColor: isSelected ? `${color}0D` : undefined,
                            ...(isSelected ? { boxShadow: `0 0 0 1px ${color}` } : {}),
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.borderColor = `${color}66`;
                              e.currentTarget.style.backgroundColor = `${color}0D`;
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.borderColor = '';
                              e.currentTarget.style.backgroundColor = '';
                            }
                          }}>
                          {IconComponent && <IconComponent size={20} style={{ color }} />}
                          {isSelected && <Check size={12} className="absolute top-1 right-1" style={{ color }} />}
                          <span className={isSelected ? '' : 'text-gray-700'} style={isSelected ? { color } : undefined}>{industry.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {wizardData.industry === 'other' && (
                    <div className="flex gap-2 mt-3">
                      <input type="text" value={wizardData.industryOther} onChange={(e) => setWizardData((d) => ({ ...d, industryOther: e.target.value }))}
                        placeholder="Type your industry..." className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#F7B844]"
                        autoFocus onKeyDown={(e) => e.key === 'Enter' && handleIndustryOtherSubmit()} />
                      <button onClick={handleIndustryOtherSubmit} disabled={!wizardData.industryOther.trim()}
                        className="px-4 py-2.5 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity">Go</button>
                    </div>
                  )}
                </div>
              )}
              {completedSteps.has(2) && <UserBubble text={getIndustryLabel()} />}
            </>
          )}

          {/* Step 3: Project Type */}
          {currentStep >= 3 && (
            <>
              <BootsMessage delay={completedSteps.has(3) ? 0 : 700}>Nice — what kind of <strong>{getIndustryLabel()}</strong> project is this?</BootsMessage>
              {!completedSteps.has(3) && currentStep === 3 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="grid grid-cols-2 gap-2">
                    {(PROJECT_TYPES[wizardData.industry || 'other'] || PROJECT_TYPES.other).map((pt, i) => {
                      const isSelected = wizardData.projectType === pt.id;
                      return (
                        <button key={pt.id} onClick={() => handleProjectTypeSelect(pt.id)}
                          className={`p-3 rounded-xl border text-sm font-medium transition-all hover:-translate-y-0.5 hover:shadow-md text-left ${isSelected ? 'border-[#F7B844] bg-[#F7B844]/5 text-[#F7B844]' : 'border-gray-200 text-gray-700 hover:border-[#F7B844]/30'}`}
                          style={{ animationDelay: `${i * 50}ms` }}>{pt.label}</button>
                      );
                    })}
                  </div>
                  {wizardData.projectType === 'other' && (
                    <div className="flex gap-2 mt-3">
                      <input type="text" value={wizardData.projectTypeOther} onChange={(e) => setWizardData((d) => ({ ...d, projectTypeOther: e.target.value }))}
                        placeholder="Describe the project type..." className="flex-1 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#F7B844]"
                        autoFocus onKeyDown={(e) => e.key === 'Enter' && handleProjectTypeOtherSubmit()} />
                      <button onClick={handleProjectTypeOtherSubmit} disabled={!wizardData.projectTypeOther.trim()}
                        className="px-4 py-2.5 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity">Go</button>
                    </div>
                  )}
                </div>
              )}
              {completedSteps.has(3) && <UserBubble text={getProjectTypeLabel()} />}
            </>
          )}

          {/* Step 4: Budget & Timeline */}
          {currentStep >= 4 && (
            <>
              <BootsMessage delay={completedSteps.has(4) ? 0 : 700}>Almost there! What&apos;s the budget range and timeline?</BootsMessage>
              {!completedSteps.has(4) && currentStep === 4 && (
                <div className="ml-12 space-y-4 animate-fade-in-up">
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Budget</p>
                    <div className="flex flex-wrap gap-2">
                      {BUDGET_RANGES.map((b) => (
                        <button key={b.id} onClick={() => setWizardData((d) => ({ ...d, budgetRange: d.budgetRange === b.id ? null : b.id }))}
                          className={`px-3.5 py-2 rounded-full border text-xs font-medium transition-all ${wizardData.budgetRange === b.id ? 'border-[#F7B844] bg-[#F7B844]/10 text-[#F7B844]' : 'border-gray-200 text-gray-600 opacity-80 hover:opacity-100 hover:border-gray-300'}`}>{b.label}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Timeline</p>
                    <div className="flex flex-wrap gap-2">
                      {TIMELINE_OPTIONS.map((t) => (
                        <button key={t.id} onClick={() => setWizardData((d) => ({ ...d, timeline: d.timeline === t.id ? null : t.id }))}
                          className={`px-3.5 py-2 rounded-full border text-xs font-medium transition-all ${wizardData.timeline === t.id ? 'border-[#F7B844] bg-[#F7B844]/10 text-[#F7B844]' : 'border-gray-200 text-gray-600 opacity-80 hover:opacity-100 hover:border-gray-300'}`}>{t.label}</button>
                      ))}
                    </div>
                  </div>
                  <button onClick={handleBudgetTimelineDone} className="w-full py-2.5 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-lg hover:opacity-90 transition-opacity">Continue</button>
                </div>
              )}
              {completedSteps.has(4) && <UserBubble text={`${getBudgetLabel()} · ${getTimelineLabel()}`} />}
            </>
          )}

          {/* Step 5: Description */}
          {currentStep >= 5 && (
            <>
              <BootsMessage delay={completedSteps.has(5) ? 0 : 700}>Last thing — tell me about the project in your own words. What&apos;s the goal? Who&apos;s the client? Any must-haves?</BootsMessage>
              {!completedSteps.has(5) && currentStep === 5 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="relative">
                    <textarea value={wizardData.description} onChange={(e) => setWizardData((d) => ({ ...d, description: e.target.value }))}
                      placeholder="e.g. Building a Voice AI Receptionist for a med spa that handles booking, FAQs, and after-hours calls..."
                      className="w-full min-h-[100px] max-h-[200px] px-4 py-3 pr-12 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#F7B844] resize-none"
                      autoFocus onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleDescriptionSubmit(); } }} />
                    <button onClick={handleDescriptionSubmit} disabled={!wizardData.description.trim()}
                      className={`absolute bottom-3 right-3 p-2 rounded-lg transition-all ${wizardData.description.trim() ? 'bg-[#F7B844] text-[#152134] shadow-md animate-pulse-gold' : 'bg-gray-100 text-gray-400'}`}>
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              )}
              {completedSteps.has(5) && <UserBubble text={wizardData.description.length > 120 ? wizardData.description.slice(0, 120) + '...' : wizardData.description} />}
            </>
          )}

          {/* Step 6: Summary */}
          {currentStep >= 6 && (
            <>
              <BootsMessage delay={completedSteps.has(6) ? 0 : 700}>Here&apos;s what I&apos;ve got! Look good?</BootsMessage>
              {currentStep === 6 && (
                <div className="ml-12 animate-fade-in-up">
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-3">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><span className="text-gray-400 text-xs block">Industry</span><span className="font-medium text-gray-900">{getIndustryLabel()}</span></div>
                      <div><span className="text-gray-400 text-xs block">Type</span><span className="font-medium text-gray-900">{getProjectTypeLabel()}</span></div>
                      <div><span className="text-gray-400 text-xs block">Budget</span><span className="font-medium text-gray-900">{getBudgetLabel()}</span></div>
                      <div><span className="text-gray-400 text-xs block">Timeline</span><span className="font-medium text-gray-900">{getTimelineLabel()}</span></div>
                    </div>
                    <div className="pt-2 border-t border-gray-200">
                      <span className="text-gray-400 text-xs block mb-1">Description</span>
                      <p className="text-sm text-gray-700">{wizardData.description}</p>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-4">
                    <button onClick={handleGenerate} className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#F7B844] text-[#152134] font-bold text-sm rounded-xl hover:opacity-90 transition-opacity shadow-lg">
                      <Sparkles size={16} /> Generate Proposal
                    </button>
                    <button onClick={handleEditFromSummary} className="px-4 py-3 text-gray-500 text-sm hover:text-gray-900 transition-colors">&larr; Edit</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
