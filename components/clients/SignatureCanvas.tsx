'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';

interface SignatureCanvasProps {
  hasExisting: boolean;
  onChange: (blob: Blob | null) => void;
  disabled?: boolean;
}

const CANVAS_WIDTH = 480;
const CANVAS_HEIGHT = 180;

export default function SignatureCanvas({ hasExisting, onChange, disabled }: SignatureCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const hasStrokesRef = useRef(false);

  const [unlocked, setUnlocked] = useState(false);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = CANVAS_WIDTH * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;
    canvas.style.width = `${CANVAS_WIDTH}px`;
    canvas.style.height = `${CANVAS_HEIGHT}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.strokeStyle = '#0D1521';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  useEffect(() => {
    if (unlocked) setupCanvas();
  }, [unlocked, setupCanvas]);

  function pointFromEvent(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    e.preventDefault();
    drawingRef.current = true;
    lastPointRef.current = pointFromEvent(e);
    canvasRef.current?.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !lastPointRef.current) return;
    const next = pointFromEvent(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    lastPointRef.current = next;
    hasStrokesRef.current = true;
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    canvasRef.current?.releasePointerCapture(e.pointerId);

    const canvas = canvasRef.current;
    if (!canvas || !hasStrokesRef.current) return;

    canvas.toBlob(
      (blob) => {
        if (blob) onChange(blob);
      },
      'image/png'
    );
  }

  function handleClear() {
    setupCanvas();
    hasStrokesRef.current = false;
    onChange(null);
  }

  if (!unlocked && hasExisting) {
    return (
      <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
        <div className="flex-1 text-sm text-emerald-800">Signature captured.</div>
        <button
          type="button"
          onClick={() => {
            setUnlocked(true);
            hasStrokesRef.current = false;
            onChange(null);
          }}
          disabled={disabled}
          className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 rounded-md disabled:opacity-50"
        >
          <RotateCcw size={12} /> Re-sign
        </button>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <button
        type="button"
        onClick={() => setUnlocked(true)}
        disabled={disabled}
        className="w-full flex items-center justify-center gap-3 py-12 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:bg-gray-100 hover:border-gray-400 transition-colors disabled:opacity-50"
      >
        <Lock size={20} />
        <span className="text-sm font-medium">Tap to unlock and sign</span>
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full bg-white border-2 border-gray-300 rounded-lg cursor-crosshair touch-none"
        style={{ maxWidth: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
        data-testid="signature-canvas"
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500">Sign with mouse, finger, or stylus.</p>
        <button
          type="button"
          onClick={handleClear}
          disabled={disabled}
          className="flex items-center gap-1 px-3 py-1 text-xs font-medium text-gray-600 hover:text-gray-900 disabled:opacity-50"
        >
          <RotateCcw size={12} /> Clear
        </button>
      </div>
    </div>
  );
}
