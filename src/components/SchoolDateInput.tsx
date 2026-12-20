'use client';

import React from 'react';
import { validateSchoolWorkday } from '@/lib/schoolCalendar';

interface SchoolDateInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> {
  value?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  showValidationBanner?: boolean;
  onQuickFixDate?: (suggestedIso: string) => void;
}

/**
 * Drop-in replacement for `<input type="date" />` that enforces the official
 * Qatar School Calendar (excludes Fridays, Saturdays, and official holidays).
 */
export function SchoolDateInput({
  value,
  onChange,
  showValidationBanner = true,
  onQuickFixDate,
  style,
  ...rest
}: SchoolDateInputProps) {
  const check = validateSchoolWorkday(value);

  const handleApplySuggested = () => {
    if (!check.suggestedNextDate) return;
    if (onQuickFixDate) {
      onQuickFixDate(check.suggestedNextDate);
    } else {
      const syntheticEvent = {
        target: { value: check.suggestedNextDate, name: rest.name || '' },
        currentTarget: { value: check.suggestedNextDate, name: rest.name || '' },
      } as React.ChangeEvent<HTMLInputElement>;
      onChange(syntheticEvent);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
      <input
        type="date"
        value={value || ''}
        onChange={onChange}
        style={{
          ...style,
          borderColor: !check.valid ? '#DC2626' : (style?.borderColor as string) || '#CBD5E1',
          background: !check.valid ? '#FEF2F2' : (style?.background as string) || '#FFFFFF',
        }}
        {...rest}
      />
      {showValidationBanner && value && !check.valid && (
        <div
          style={{
            background: '#FEF2F2',
            border: '1px solid #FCA5A5',
            borderRadius: '6px',
            padding: '4px 8px',
            fontSize: '0.72rem',
            color: '#991B1B',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            flexWrap: 'wrap',
          }}
        >
          <span>🚫 {check.reason}</span>
          {check.suggestedNextDate && (
            <button
              type="button"
              onClick={handleApplySuggested}
              style={{
                background: '#DC2626',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                padding: '2px 8px',
                fontSize: '0.68rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              اعتماد {check.suggestedNextDate}
            </button>
          )}
        </div>
      )}
      {showValidationBanner && value && check.valid && check.examNote && (
        <div
          style={{
            background: '#FEF3C7',
            border: '1px solid #FDE68A',
            borderRadius: '6px',
            padding: '3px 8px',
            fontSize: '0.7rem',
            color: '#92400E',
            fontWeight: 700,
          }}
        >
          📅 {check.examNote}
        </div>
      )}
    </div>
  );
}

export default SchoolDateInput;
