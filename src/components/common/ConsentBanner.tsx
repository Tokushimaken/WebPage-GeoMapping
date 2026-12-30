import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { analytics, type ConsentState } from '../../services/analytics';

export function ConsentBanner() {
  const [consent, setConsent] = useState<ConsentState>(analytics.getConsent());

  useEffect(() => {
    return analytics.subscribe(() => setConsent(analytics.getConsent()));
  }, []);

  if (consent !== 'undecided') return null;

  return (
    <div className="consent-banner" role="dialog" aria-label="Analytics Cookie Consent">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <ShieldCheck size={17} style={{ color: '#e6b85c' }} />
        <h3>Privacy & Research Analytics</h3>
      </div>
      <p>
        This platform supports Google Analytics 4 (with IP anonymization) to measure filter usage,
        object views, story progress, and GIS exports. Analytics only loads after your explicit
        opt-in and can be changed anytime under Research Workspace → Export &amp; GA4.
      </p>
      <div className="consent-actions">
        <button
          id="consent-decline-btn"
          type="button"
          className="btn btn-sm"
          style={{ background: 'transparent', color: '#f7f5ef', borderColor: 'rgba(255,255,255,0.28)' }}
          onClick={() => analytics.setConsent('denied')}
        >
          Decline
        </button>
        <button
          id="consent-accept-btn"
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => analytics.setConsent('granted')}
        >
          Accept Analytics
        </button>
      </div>
    </div>
  );
}
