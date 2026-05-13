'use client';

import SectionAIToolbar from '../SectionAIToolbar';
import type { SummarySectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

const AUTO_ICONS = ['zap','target','shield','globe','send','code','server','database','smartphone','chat','activity','settings'];

export default function SummaryForm({
  data,
  proposalId,
  proposalContext,
  onChange,
}: SectionFormProps<SummarySectionData>) {
  return (
    <div className="space-y-6">
      <div>
        <label className={labelClass}>Overview Paragraphs (HTML allowed)</label>
        <div className="space-y-3 mt-2">
          {data.overview_paragraphs.map((p, i) => (
            <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-600 font-medium">Paragraph {i + 1}</span>
                <button
                  className="text-red-400 hover:text-red-600 text-xs"
                  onClick={() => onChange({ ...data, overview_paragraphs: data.overview_paragraphs.filter((_, j) => j !== i) })}
                >
                  Remove
                </button>
              </div>
              <SectionAIToolbar
                proposalId={proposalId}
                sectionKey="executive_summary"
                fieldKey={i === 0 ? 'paragraph_1' : 'paragraph_2'}
                context={proposalContext}
                currentContent={p}
                onDraftGenerated={(content) => {
                  const paras = [...data.overview_paragraphs];
                  paras[i] = content;
                  onChange({ ...data, overview_paragraphs: paras });
                }}
              />
              <textarea
                className={textareaClass}
                value={p}
                onChange={(e) => {
                  const paras = [...data.overview_paragraphs];
                  paras[i] = e.target.value;
                  onChange({ ...data, overview_paragraphs: paras });
                }}
              />
            </div>
          ))}
        </div>
        <button
          className="text-xs text-[var(--gold)] hover:underline mt-3"
          onClick={() => onChange({ ...data, overview_paragraphs: [...data.overview_paragraphs, ''] })}
        >
          + Add paragraph
        </button>
      </div>

      <div>
        <label className={labelClass}>Summary Cards</label>
        {data.cards.map((card, i) => {
          const autoIcon = AUTO_ICONS[i % AUTO_ICONS.length];
          return (
            <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
              <div className="flex gap-2 items-center">
                <input
                  className={`${inputClass} flex-1`}
                  value={card.title}
                  placeholder={`Card ${i + 1} title`}
                  onChange={(e) => {
                    const cards = [...data.cards];
                    cards[i] = { ...card, title: e.target.value, icon: autoIcon };
                    onChange({ ...data, cards });
                  }}
                />
                <button
                  className="text-red-400 hover:text-red-600 text-xs px-2 whitespace-nowrap"
                  onClick={() => onChange({ ...data, cards: data.cards.filter((_, j) => j !== i) })}
                >
                  Remove
                </button>
              </div>
              <textarea
                className={textareaClass}
                value={card.text}
                placeholder="Card description"
                onChange={(e) => {
                  const cards = [...data.cards];
                  cards[i] = { ...card, text: e.target.value, icon: autoIcon };
                  onChange({ ...data, cards });
                }}
              />
            </div>
          );
        })}
        <button
          className="text-xs text-[var(--gold)] hover:underline"
          onClick={() => {
            const nextIcon = AUTO_ICONS[data.cards.length % AUTO_ICONS.length];
            onChange({ ...data, cards: [...data.cards, { icon: nextIcon, title: '', text: '' }] });
          }}
        >
          + Add card
        </button>
      </div>
    </div>
  );
}
