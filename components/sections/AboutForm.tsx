'use client';

import { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import SectionAIToolbar from '../SectionAIToolbar';
import type { AboutSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

interface AboutFormProps extends SectionFormProps<AboutSectionData> {
  imageUrl?: string;
  onImageUrlChange?: (url: string) => void;
}

export default function AboutForm({
  data,
  proposalId,
  proposalContext,
  onChange,
  imageUrl,
  onImageUrlChange,
}: AboutFormProps) {
  const [imageLoadError, setImageLoadError] = useState(false);

  useEffect(() => {
    setImageLoadError(false);
  }, [imageUrl]);

  return (
    <div className="space-y-6">
      <div>
        <label className={labelClass}>Paragraphs</label>
        <div className="space-y-3 mt-2">
          {data.paragraphs.map((p, i) => (
            <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-600 font-medium">Paragraph {i + 1}</span>
                <button
                  className="text-red-400 hover:text-red-600 text-xs"
                  onClick={() => onChange({ ...data, paragraphs: data.paragraphs.filter((_, j) => j !== i) })}
                >
                  Remove
                </button>
              </div>
              <SectionAIToolbar
                proposalId={proposalId}
                sectionKey="team_qualifications"
                fieldKey="bio"
                context={proposalContext}
                currentContent={p}
                onDraftGenerated={(content) => {
                  const paras = [...data.paragraphs];
                  paras[i] = content;
                  onChange({ ...data, paragraphs: paras });
                }}
              />
              <textarea
                className={textareaClass}
                value={p}
                onChange={(e) => {
                  const paras = [...data.paragraphs];
                  paras[i] = e.target.value;
                  onChange({ ...data, paragraphs: paras });
                }}
              />
            </div>
          ))}
        </div>
      </div>
      <div>
        <label className={labelClass}>Stats</label>
        {data.stats.map((s, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <input
              className={`${inputClass} w-24`}
              value={s.number}
              placeholder="Value"
              onChange={(e) => {
                const stats = [...data.stats];
                stats[i] = { ...s, number: e.target.value };
                onChange({ ...data, stats });
              }}
            />
            <input
              className={`${inputClass} flex-1`}
              value={s.label}
              placeholder="Label"
              onChange={(e) => {
                const stats = [...data.stats];
                stats[i] = { ...s, label: e.target.value };
                onChange({ ...data, stats });
              }}
            />
          </div>
        ))}
      </div>
      {onImageUrlChange && (
        <div>
          <label className={labelClass}>
            <ImageIcon size={12} className="inline mr-1" />
            Team Photo URL (optional)
          </label>
          <input
            className={inputClass}
            value={imageUrl ?? ''}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="https://..."
          />
          {imageUrl && (
            <div className="mt-2 rounded-lg overflow-hidden border border-gray-200">
              {!imageLoadError ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Team photo"
                    className="w-full h-32 object-cover"
                    onError={() => setImageLoadError(true)}
                  />
                </>
              ) : (
                <div
                  className="w-full h-32 flex items-center justify-center bg-gray-50 text-xs text-gray-500"
                  role="status"
                  aria-live="polite"
                >
                  Unable to load team photo preview.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
