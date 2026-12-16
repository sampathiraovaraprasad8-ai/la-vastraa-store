import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/format';
import { Product } from '../../types/store';

interface AdminAiCopilotViewProps {
  onMutated: () => void;
}

interface AiProposalRecord {
  id: string;
  type: string;
  title: string;
  summary: string;
  payloadJson: Record<string, unknown>;
  status: 'PENDING' | 'APPROVED' | 'DISMISSED';
  createdAt: string;
  resolvedAt: string | null;
}

interface CopilotFactsBundle {
  generatedAt: string;
  storeSummary: {
    publishedProducts: number;
    totalOrders: number;
    awaitingVerificationOrders: number;
    revenueLast30DaysInr: number;
    totalSearches: number;
    zeroResultSearches: number;
    totalProductViews: number;
    total3DEngagements: number;
    checkoutStartedCount: number;
    checkoutAbandonedCount: number;
  };
  zeroResultSearches: {
    minQueryThreshold: number;
    totalZeroResultLogs: number;
    qualifyingSearches: { query: string; count: number }[];
  };
  highInterestLowConversion: {
    minViewsThreshold: number;
    qualifyingSarees: {
      id: string;
      title: string;
      totalInterest: number;
      conversionRatePct: number;
    }[];
  };
  slowMovingStock: {
    slowMovingCount: number;
    items: {
      id: string;
      title: string;
      stockCount: number;
      unitsSoldLast30Days: number;
      priceInr: number;
    }[];
  };
}

interface CopilotExchange {
  question: string;
  facts: string[];
  suggestion: string;
}

const PRESET_QUESTIONS = [
  'Which zero-result searches should we stock next?',
  'Which 3D-viewed sarees have high interest but low conversion?',
  'Analyze slow-moving inventory and suggest promo actions.',
  'Summarize WhatsApp inquiry topics and cancelled order reasons.',
];

export function AdminAiCopilotView({ onMutated }: AdminAiCopilotViewProps) {
  const [aiStatus, setAiStatus] = useState<{
    aiConfigured: boolean;
    model: string;
  } | null>(null);
  const [metrics, setMetrics] = useState<CopilotFactsBundle | null>(null);
  const [proposals, setProposals] = useState<AiProposalRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [exchanges, setExchanges] = useState<CopilotExchange[]>([]);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [occasionNote, setOccasionNote] = useState('');
  const [generatingPromo, setGeneratingPromo] = useState(false);
  const [promoDraft, setPromoDraft] = useState<{
    englishMessage: string;
    teluguMessage: string;
    combinedMessage: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [statusRes, metricsRes, propRes, prodRes] = await Promise.all([
        apiFetch<{ aiConfigured: boolean; model: string }>('/api/admin/ai/status'),
        apiFetch<{ metrics: CopilotFactsBundle }>('/api/admin/ai/metrics'),
        apiFetch<{ proposals: AiProposalRecord[] }>('/api/admin/ai/proposals'),
        apiFetch<{ products: Product[] }>('/api/admin/products'),
      ]);
      setAiStatus(statusRes);
      setMetrics(metricsRes.metrics);
      setProposals(propRes.proposals);
      setProducts(prodRes.products);
      if (!selectedProductId && prodRes.products[0]) {
        setSelectedProductId(prodRes.products[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load AI Studio.');
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAskCopilot = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 3) return;
    setAsking(true);
    setError(null);
    setMessage(null);

    try {
      const res = await apiFetch<{
        facts: string[];
        suggestion: string;
        createdProposals: AiProposalRecord[];
        metricsSnapshot: CopilotFactsBundle;
      }>('/api/admin/ai/copilot', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });

      setExchanges((prev) => [
        { question: trimmed, facts: res.facts, suggestion: res.suggestion },
        ...prev,
      ]);
      setMetrics(res.metricsSnapshot);
      setQuestion('');

      if (res.createdProposals.length > 0) {
        setProposals((prev) => [...res.createdProposals, ...prev]);
        setMessage(
          `${res.createdProposals.length} pending proposal card(s) added below for your approval.`,
        );
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to query AI Copilot.',
      );
    } finally {
      setAsking(false);
    }
  };

  const handleResolveProposal = async (
    id: string,
    action: 'approve' | 'dismiss',
  ) => {
    setResolvingId(id);
    setError(null);
    setMessage(null);

    try {
      await apiFetch(`/api/admin/ai/proposals/${id}/${action}`, {
        method: 'POST',
      });
      await loadAll();
      onMutated();
      setMessage(
        action === 'approve'
          ? 'Proposal approved and live changes applied to PostgreSQL.'
          : 'Proposal dismissed without modifying storefront data.',
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to update proposal.',
      );
    } finally {
      setResolvingId(null);
    }
  };

  const handleGenerateWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return;
    setGeneratingPromo(true);
    setError(null);
    setCopied(false);

    try {
      const res = await apiFetch<{
        promo: {
          englishMessage: string;
          teluguMessage: string;
          combinedMessage: string;
        };
      }>('/api/admin/ai/whatsapp-promo', {
        method: 'POST',
        body: JSON.stringify({
          productId: selectedProductId,
          occasionNote: occasionNote.trim() || undefined,
        }),
      });
      setPromoDraft(res.promo);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to generate WhatsApp VIP promo.',
      );
    } finally {
      setGeneratingPromo(false);
    }
  };

  const copyBroadcast = async () => {
    if (!promoDraft) return;
    await navigator.clipboard.writeText(promoDraft.combinedMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[34px] font-normal text-ink">
            AI Business Copilot &amp; Proposals
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Admin-only Gemini assistant grounded in verified PostgreSQL analytics.
            No storefront changes happen without your approval.
          </p>
        </div>
        <span className="border border-gold/60 bg-white px-3 py-1.5 text-[10px] font-semibold tracking-[0.16em] text-maroon uppercase">
          {aiStatus?.aiConfigured
            ? `GEMINI CONNECTED · ${aiStatus.model}`
            : 'GEMINI API KEY PENDING'}
        </span>
      </div>

      {aiStatus && !aiStatus.aiConfigured && (
        <div
          role="status"
          className="border border-gold bg-ivory px-5 py-4 text-[12px] leading-relaxed text-ink"
        >
          <p className="font-semibold tracking-[0.08em] text-maroon uppercase">
            Configure Backend Gemini API Key to Activate Generative Copilot
          </p>
          <p className="mt-1 text-muted">
            Add <code className="font-mono text-maroon">GEMINI_API_KEY</code> to
            your root <code className="font-mono">.env</code> (or Render
            Environment Variables) and restart the server. Verified telemetry facts
            and proposal approvals below continue working immediately.
          </p>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="border border-sage/40 bg-white px-4 py-3 text-[12px] text-sage"
        >
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="border border-maroon/40 bg-white px-4 py-3 text-[12px] text-maroon"
        >
          {error}
        </div>
      )}

      {/* Live Parameterized DB Telemetry Snapshot */}
      {metrics && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="border border-hairline bg-white p-4">
            <p className="text-[9px] font-semibold tracking-[0.16em] text-muted uppercase">
              ZERO-RESULT SEARCHES
            </p>
            <p className="mt-1.5 font-serif text-[28px] text-ink">
              {metrics.storeSummary.zeroResultSearches}
            </p>
            <p className="text-[11px] text-muted">
              of {metrics.storeSummary.totalSearches} total searches
            </p>
          </div>
          <div className="border border-hairline bg-white p-4">
            <p className="text-[9px] font-semibold tracking-[0.16em] text-muted uppercase">
              3D DRAPE SESSIONS
            </p>
            <p className="mt-1.5 font-serif text-[28px] text-ink">
              {metrics.storeSummary.total3DEngagements}
            </p>
            <p className="text-[11px] text-muted">
              {metrics.storeSummary.totalProductViews} product views
            </p>
          </div>
          <div className="border border-hairline bg-white p-4">
            <p className="text-[9px] font-semibold tracking-[0.16em] text-muted uppercase">
              CHECKOUT FUNNEL
            </p>
            <p className="mt-1.5 font-serif text-[28px] text-ink">
              {metrics.storeSummary.checkoutStartedCount}
            </p>
            <p className="text-[11px] text-muted">
              {metrics.storeSummary.checkoutAbandonedCount} abandoned
            </p>
          </div>
          <div className="border border-hairline bg-white p-4">
            <p className="text-[9px] font-semibold tracking-[0.16em] text-muted uppercase">
              SLOW-MOVING SKUS
            </p>
            <p className="mt-1.5 font-serif text-[28px] text-ink">
              {metrics.slowMovingStock.slowMovingCount}
            </p>
            <p className="text-[11px] text-muted">stock ≥ 3 · ≤ 1 order (30d)</p>
          </div>
          <div className="border border-hairline bg-white p-4">
            <p className="text-[9px] font-semibold tracking-[0.16em] text-muted uppercase">
              30D REVENUE
            </p>
            <p className="mt-1.5 font-serif text-[28px] text-maroon">
              {formatInr(metrics.storeSummary.revenueLast30DaysInr)}
            </p>
            <p className="text-[11px] text-muted">
              {metrics.storeSummary.totalOrders} total orders
            </p>
          </div>
        </div>
      )}

      {/* Copilot Chat + Proposal Queue */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.2fr_0.9fr]">
        {/* Left: AI Business Copilot */}
        <section className="space-y-4 border border-hairline bg-white p-6">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-gold" />
            <h2 className="font-serif text-[24px] text-ink">
              Executive Store Copilot
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESET_QUESTIONS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={asking}
                onClick={() => void handleAskCopilot(preset)}
                className="cursor-pointer border border-hairline bg-ivory px-3 py-1.5 text-left text-[11px] text-ink transition-colors hover:border-maroon hover:text-maroon disabled:opacity-50"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskCopilot(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about search gaps, 3D viewer engagement, stock promos…"
              className="h-11 flex-1 border border-hairline px-3.5 text-[12px] focus:border-maroon focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking || question.trim().length < 3}
              className="vasanthi-btn-primary inline-flex cursor-pointer items-center gap-2 disabled:opacity-50"
            >
              <Send size={13} />
              {asking ? 'ANALYZING…' : 'ASK COPILOT'}
            </button>
          </form>

          {exchanges.length > 0 && (
            <div className="space-y-4 border-t border-hairline pt-4">
              {exchanges.map((ex, idx) => (
                <article
                  key={`${ex.question}-${idx}`}
                  className="space-y-3 border border-hairline bg-ivory/70 p-4"
                >
                  <p className="text-[12px] font-semibold text-maroon">
                    Q: {ex.question}
                  </p>
                  <div>
                    <p className="text-[9px] font-semibold tracking-[0.16em] text-gold uppercase">
                      EXACT FACTS FIRST (POSTGRESQL)
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[12px] text-ink">
                      {ex.facts.map((fact, fIdx) => (
                        <li key={fIdx}>{fact}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="border-t border-hairline/70 pt-2.5">
                    <p className="text-[9px] font-semibold tracking-[0.16em] text-sage uppercase">
                      SUGGESTION SECOND
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink">
                      {ex.suggestion}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Right: Human-in-the-Loop Action Cards */}
        <section className="space-y-4 border border-hairline bg-white p-6">
          <div>
            <h2 className="font-serif text-[24px] text-ink">
              Action Proposals ({proposals.filter((p) => p.status === 'PENDING').length}{' '}
              Pending)
            </h2>
            <p className="mt-0.5 text-[12px] text-muted">
              Changes execute on the live storefront only when you click Approve.
            </p>
          </div>

          {proposals.length === 0 ? (
            <p className="border border-dashed border-hairline py-10 text-center text-[12px] text-muted">
              No AI action proposals yet. Ask the Copilot above to generate catalog or
              promo recommendations.
            </p>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {proposals.map((prop) => {
                const isPending = prop.status === 'PENDING';
                return (
                  <div
                    key={prop.id}
                    className={`border p-4 ${
                      isPending
                        ? 'border-gold/70 bg-ivory/70'
                        : 'border-hairline bg-white opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] font-semibold tracking-[0.15em] text-maroon uppercase">
                        {prop.type.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[9px] font-semibold uppercase ${
                          prop.status === 'APPROVED'
                            ? 'bg-sage/15 text-sage'
                            : prop.status === 'DISMISSED'
                              ? 'bg-hairline text-muted'
                              : 'bg-gold/20 text-ink'
                        }`}
                      >
                        {prop.status}
                      </span>
                    </div>

                    <p className="mt-1.5 font-medium text-[13px] text-ink">
                      {prop.title}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-muted">
                      {prop.summary}
                    </p>

                    {isPending && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          disabled={resolvingId === prop.id}
                          onClick={() =>
                            void handleResolveProposal(prop.id, 'approve')
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 bg-maroon px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-ivory uppercase hover:bg-maroon-hover disabled:opacity-50"
                        >
                          <Check size={12} />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === prop.id}
                          onClick={() =>
                            void handleResolveProposal(prop.id, 'dismiss')
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 border border-hairline bg-white px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase hover:border-maroon hover:text-maroon disabled:opacity-50"
                        >
                          <X size={12} />
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* One-Click WhatsApp VIP Promo Generator (English + Telugu) */}
      <section className="border border-hairline bg-white p-6">
        <div className="flex items-center gap-2">
          <MessageCircle size={17} className="text-sage" />
          <h2 className="font-serif text-[24px] text-ink">
            One-Click WhatsApp VIP Promo Generator (English + తెలుగు)
          </h2>
        </div>
        <p className="mt-1 text-[12px] text-muted">
          Generate ready-to-send bilingual VIP broadcast messages for new arrivals or
          popular 3D sarees.
        </p>

        <form
          onSubmit={handleGenerateWhatsapp}
          className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1.2fr_1fr_auto]"
        >
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            aria-label="Select saree for WhatsApp VIP promo"
            className="h-11 border border-hairline bg-white px-3 text-[12px]"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({formatInr(p.priceInr)})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={occasionNote}
            onChange={(e) => setOccasionNote(e.target.value)}
            placeholder="Optional note (e.g. Limited Ugadi bridal release)"
            className="h-11 border border-hairline px-3 text-[12px]"
          />

          <button
            type="submit"
            disabled={generatingPromo || !selectedProductId}
            className="vasanthi-btn-primary cursor-pointer disabled:opacity-50"
          >
            {generatingPromo ? 'DRAFTING…' : 'GENERATE EN + TE PROMO'}
          </button>
        </form>

        {promoDraft && (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-hairline pt-5 lg:grid-cols-2">
            <div className="border border-hairline bg-ivory p-4">
              <p className="text-[9px] font-semibold tracking-[0.16em] text-gold uppercase">
                ENGLISH MESSAGE
              </p>
              <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-ink">
                {promoDraft.englishMessage}
              </p>
            </div>
            <div className="border border-hairline bg-ivory p-4">
              <p className="text-[9px] font-semibold tracking-[0.16em] text-gold uppercase">
                TELUGU MESSAGE (తెలుగు)
              </p>
              <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-ink">
                {promoDraft.teluguMessage}
              </p>
            </div>
            <div className="border border-maroon/30 bg-beige-surface/60 p-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[9px] font-semibold tracking-[0.16em] text-maroon uppercase">
                  COMBINED WHATSAPP BROADCAST
                </p>
                <button
                  type="button"
                  onClick={() => void copyBroadcast()}
                  className="inline-flex cursor-pointer items-center gap-1.5 border border-maroon bg-maroon px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-ivory uppercase"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'COPIED TO CLIPBOARD' : 'COPY BROADCAST'}
                </button>
              </div>
              <p className="mt-2 whitespace-pre-line text-[12px] leading-relaxed text-ink">
                {promoDraft.combinedMessage}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
