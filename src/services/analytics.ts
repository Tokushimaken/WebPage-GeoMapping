export type ConsentState = 'undecided' | 'granted' | 'denied';

export type AnalyticsEventName =
  | 'filter_applied'
  | 'object_viewed'
  | 'story_chapter_viewed'
  | 'data_exported';

export interface LoggedAnalyticsEvent {
  id: string;
  timestamp: string;
  name: AnalyticsEventName;
  params: Record<string, string | number | boolean>;
  dispatchedToGa4: boolean;
}

const CONSENT_STORAGE_KEY = 'dob_ga4_consent_v1';
const GA_ID_STORAGE_KEY = 'dob_ga4_measurement_id_v1';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

class AnalyticsService {
  private consent: ConsentState = 'undecided';
  private measurementId: string = '';
  private scriptLoaded = false;
  private eventLog: LoggedAnalyticsEvent[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    this.consent = this.readStoredConsent();
    this.measurementId = this.readStoredMeasurementId();
    if (this.consent === 'granted' && this.isValidMeasurementId(this.measurementId)) {
      this.injectGtagScript(this.measurementId);
    }
  }

  private readStoredConsent(): ConsentState {
    try {
      const val = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (val === 'granted' || val === 'denied') return val;
    } catch {
      // Ignore storage errors
    }
    return 'undecided';
  }

  private readStoredMeasurementId(): string {
    const envId = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() ?? '';
    try {
      const stored = localStorage.getItem(GA_ID_STORAGE_KEY)?.trim();
      if (stored) return stored;
    } catch {
      // Ignore
    }
    return envId;
  }

  isValidMeasurementId(id: string): boolean {
    return /^G-[A-Z0-9]{6,}$/i.test(id.trim());
  }

  getConsent(): ConsentState {
    return this.consent;
  }

  getMeasurementId(): string {
    return this.measurementId;
  }

  getEventLog(): LoggedAnalyticsEvent[] {
    return this.eventLog;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  setConsent(next: ConsentState) {
    this.consent = next;
    try {
      if (next === 'undecided') {
        localStorage.removeItem(CONSENT_STORAGE_KEY);
      } else {
        localStorage.setItem(CONSENT_STORAGE_KEY, next);
      }
    } catch {
      // Ignore
    }

    if (next === 'granted' && this.isValidMeasurementId(this.measurementId)) {
      this.injectGtagScript(this.measurementId);
    }
    this.notify();
  }

  setMeasurementId(id: string) {
    const clean = id.trim().toUpperCase();
    this.measurementId = clean;
    try {
      if (clean) {
        localStorage.setItem(GA_ID_STORAGE_KEY, clean);
      } else {
        localStorage.removeItem(GA_ID_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }

    if (this.consent === 'granted' && this.isValidMeasurementId(clean)) {
      this.scriptLoaded = false;
      this.injectGtagScript(clean);
    }
    this.notify();
  }

  private injectGtagScript(id: string) {
    if (this.scriptLoaded || typeof document === 'undefined') return;
    this.scriptLoaded = true;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', id, {
      anonymize_ip: true,
      send_page_view: true,
    });

    const existing = document.getElementById('dob-ga4-script');
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.id = 'dob-ga4-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
  }

  /**
   * Tracks activated custom events:
   * - filter_applied
   * - object_viewed
   * - story_chapter_viewed
   * - data_exported
   */
  trackEvent(name: AnalyticsEventName, params: Record<string, string | number | boolean>) {
    const canDispatch =
      this.consent === 'granted' &&
      this.isValidMeasurementId(this.measurementId) &&
      typeof window.gtag === 'function';

    if (canDispatch) {
      window.gtag?.('event', name, params);
    }

    const entry: LoggedAnalyticsEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      name,
      params,
      dispatchedToGa4: canDispatch,
    };

    this.eventLog = [entry, ...this.eventLog].slice(0, 50);
    this.notify();
  }
}

export const analytics = new AnalyticsService();
