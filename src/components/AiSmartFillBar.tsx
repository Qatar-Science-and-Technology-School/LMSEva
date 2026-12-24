'use client';

import React, { useState } from 'react';
import { Sparkles, RefreshCw, Loader2, CheckCircle2 } from 'lucide-react';
import { isLiveGeminiEnabled, type AiEngineSource } from '@/lib/aiSmartFill';

interface AiSmartFillBarProps {
  /** Called with overwrite=false (fill empty only) or overwrite=true (regenerate all). */
  onGenerate: (overwrite: boolean) => Promise<{ filledCount: number; source: AiEngineSource }>;
  autoFillEnabled?: boolean;
  onToggleAutoFill?: (enabled: boolean) => void;
  disabled?: boolean;
  hint?: string;
}

export function AiSmartFillBar({
  onGenerate,
  autoFillEnabled,
  onToggleAutoFill,
  disabled = false,
  hint,
}: AiSmartFillBarProps) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; source: AiEngineSource } | null>(null);
  const geminiLive = isLiveGeminiEnabled();

  const run = async (overwrite: boolean) => {
    if (busy || disabled) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await onGenerate(overwrite);
      setFeedback({
        source: res.source,
        text:
          res.filledCount > 0
            ? `تمت تعبئة ${res.filledCount} حقول تلقائياً (${res.source === 'gemini' ? 'Gemini AI' : 'المحرك الذكي المدمج'}) — يمكنك تعديلها بحرية`
            : 'جميع الحقول معبأة مسبقاً — اضغط «إعادة توليد الكل» إن أردت تحديثها',
      });
    } catch {
      setFeedback({ source: 'builtin', text: 'تعذر التوليد مؤقتاً — يمكنك الكتابة يدوياً.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="no-print"
      style={{
        background: 'linear-gradient(135deg, #EEF2FF 0%, #F0F9FF 100%)',
        border: '1.5px solid #C7D2FE',
        borderRadius: '12px',
        padding: '0.65rem 0.9rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem',
        direction: 'rtl',
        marginBottom: '0.75rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              background: geminiLive ? '#4F46E5' : '#0284C7',
              color: '#FFFFFF',
              padding: '0.2rem 0.55rem',
              borderRadius: '999px',
              fontSize: '0.7rem',
              fontWeight: 900,
            }}
          >
            <Sparkles size={12} />
            {geminiLive ? 'Gemini AI متصل' : 'التعبئة الذكية بالذكاء الاصطناعي'}
          </span>
          <span style={{ fontSize: '0.74rem', color: '#334155', fontWeight: 700 }}>
            {hint || 'تعبئة تلقائية للأهداف والمحاور والتوصيات وقياس الأثر مع قابلية التعديل الكاملة'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          {typeof autoFillEnabled === 'boolean' && onToggleAutoFill && (
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.72rem',
                fontWeight: 800,
                color: '#1E293B',
                cursor: 'pointer',
                marginLeft: '0.25rem',
              }}
            >
              <input
                type="checkbox"
                checked={autoFillEnabled}
                onChange={(e) => onToggleAutoFill(e.target.checked)}
              />
              تعبئة تلقائية عند الكتابة
            </label>
          )}

          <button
            type="button"
            disabled={busy || disabled}
            onClick={() => run(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              background: '#0F2044',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.38rem 0.75rem',
              borderRadius: '8px',
              fontSize: '0.74rem',
              fontWeight: 800,
              cursor: busy || disabled ? 'not-allowed' : 'pointer',
              opacity: busy || disabled ? 0.65 : 1,
            }}
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            تعبئة الحقول الفارغة
          </button>

          <button
            type="button"
            disabled={busy || disabled}
            onClick={() => run(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              background: '#FFFFFF',
              color: '#0F2044',
              border: '1px solid #94A3B8',
              padding: '0.36rem 0.7rem',
              borderRadius: '8px',
              fontSize: '0.73rem',
              fontWeight: 800,
              cursor: busy || disabled ? 'not-allowed' : 'pointer',
              opacity: busy || disabled ? 0.65 : 1,
            }}
          >
            <RefreshCw size={12} />
            إعادة توليد الكل
          </button>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            fontSize: '0.72rem',
            fontWeight: 800,
            color: '#047857',
            background: '#ECFDF5',
            border: '1px solid #A7F3D0',
            borderRadius: '6px',
            padding: '0.25rem 0.6rem',
          }}
        >
          <CheckCircle2 size={13} />
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
