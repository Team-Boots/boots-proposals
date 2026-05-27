'use client';

import { useEffect, useState } from 'react';
import { ImageIcon } from 'lucide-react';
import SectionAIToolbar from '../SectionAIToolbar';
import type { ArchitectureSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

interface ArchitectureFormProps extends SectionFormProps<ArchitectureSectionData> {
  imageUrl?: string;
  onImageUrlChange?: (url: string) => void;
}

export default function ArchitectureForm({
  data,
  proposalId,
  proposalContext,
  onChange,
  imageUrl,
  onImageUrlChange,
}: ArchitectureFormProps) {
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  useEffect(() => {
    setImageLoadFailed(false);
  }, [imageUrl]);

  return (
    <div className="space-y-4">
      <SectionAIToolbar
        proposalId={proposalId}
        sectionKey="system_architecture"
        fieldKey="intro"
        context={proposalContext}
        currentContent={data.intro}
        onDraftGenerated={(content) => onChange({ ...data, intro: content })}
      />
      <div>
        <label className={labelClass}>Intro</label>
        <textarea
          className={textareaClass}
          value={data.intro}
          onChange={(e) => onChange({ ...data, intro: e.target.value })}
        />
      </div>
      <div>
        <label className={labelClass}>Note</label>
        <input
          className={inputClass}
          value={data.note}
          onChange={(e) => onChange({ ...data, note: e.target.value })}
        />
      </div>
      {onImageUrlChange && (
        <div>
          <label className={labelClass}>
            <ImageIcon size={12} className="inline mr-1" />
            Diagram Image URL (optional)
          </label>
          <input
            className={inputClass}
            value={imageUrl ?? ''}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="https://..."
          />
          {imageUrl && (
            <div className="mt-2 rounded-lg overflow-hidden border border-gray-200">
              {!imageLoadFailed && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Architecture diagram"
                    className="w-full h-32 object-cover"
                    onError={() => setImageLoadFailed(true)}
                  />
                </>
              )}
              {imageLoadFailed && (
                <div className="w-full h-32 flex items-center justify-center bg-gray-50 text-sm text-gray-600 px-3 text-center">
                  Unable to load architecture diagram preview.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
