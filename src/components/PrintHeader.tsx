'use client';

interface Props {
  title: string;
  subtitle?: string;
  hideLogos?: boolean;
}

export default function PrintHeader({ title, subtitle, hideLogos }: Props) {
  const today = new Date().toLocaleDateString('ar-QA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="print-only" style={{ marginBottom: '1rem', borderBottom: '2px solid #7A1E3A', paddingBottom: '0.6rem', direction: 'rtl' }}>
      <div style={{
        background: 'linear-gradient(135deg, #0F2044 0%, #1E3A8A 100%)',
        borderRadius: '10px',
        padding: '0.65rem 1.25rem',
        textAlign: 'center',
        color: '#FFFFFF',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}>
        <h1 className="text-white" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: '#FFFFFF' }}>{title}</h1>
        {subtitle && <p className="text-white" style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#BAE6FD', fontWeight: 700 }}>{subtitle}</p>}
        <p className="text-white" style={{ margin: '0.18rem 0 0', fontSize: '0.7rem', color: '#E2E8F0', fontWeight: 600 }}>
          قسم المشاريع والتعليم الإلكتروني والحلول الرقمية | تاريخ الإصدار: {today}
        </p>
      </div>
    </div>
  );
}
