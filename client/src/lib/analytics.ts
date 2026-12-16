const SESSION_STORAGE_KEY = 'lavastraa_analytics_sid_v1';
let memorySessionId: string | null = null;

export type SareeZone = 'body' | 'border' | 'pallu' | 'blouse';

export type AnalyticsPayload =
  | {
      eventType: 'search';
      query: string;
      resultsCount: number;
      filters?: Record<string, unknown>;
    }
  | {
      eventType:
        | 'product_view'
        | 'viewer_3d_engagement'
        | 'viewer_3d_zone_focus'
        | 'viewer_3d_swatch_click'
        | 'viewer_3d_lighting_toggle'
        | 'add_to_cart'
        | 'checkout_started'
        | 'checkout_abandoned'
        | 'whatsapp_click';
      productId?: string | null;
      zone?: SareeZone | null;
      durationMs?: number | null;
      metadata?: Record<string, unknown>;
    };

export function getAnalyticsSessionId(): string {
  if (typeof window === 'undefined') {
    return 'ssr_session';
  }
  if (memorySessionId) {
    return memorySessionId;
  }
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.length >= 6) {
      memorySessionId = existing;
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `lv_${crypto.randomUUID()}`
        : `lv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, generated);
    memorySessionId = generated;
    return generated;
  } catch {
    memorySessionId = `lv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    return memorySessionId;
  }
}

export function trackEvent(payload: AnalyticsPayload): void {
  if (typeof window === 'undefined') return;

  const body = JSON.stringify({
    ...payload,
    sessionId: getAnalyticsSessionId(),
  });

  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      const blob = new Blob([body], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/analytics/event', blob);
      if (sent) return;
    }

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'include',
    }).catch(() => undefined);
  } catch {
    // Non-blocking telemetry must never interrupt shopping UX
  }
}
