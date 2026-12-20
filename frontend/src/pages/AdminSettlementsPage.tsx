import { ArrowLeft, Copy, Gift, RefreshCw, Save, Ticket } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { apiRequest, jsonBody } from "../api/client";
import { PageLoader } from "../components/Loading";
import { Notice } from "../components/Notice";
import { formatSettlementTickets, settlementCategoryMeta, settlementCategoryOrder } from "../lib/settlement";
import type { SettlementCategoryKey, SettlementSettings, SettlementTicketHolder } from "../types";

type TicketResults = Record<SettlementCategoryKey, SettlementTicketHolder[]>;

function TicketResultsCard() {
  const [results, setResults] = useState<TicketResults | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [copying, setCopying] = useState(false);
  const [feedback, setFeedback] = useState<{ label: string; fallback?: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setResults(null);
    setError("");
    setFeedback(null);
    apiRequest<TicketResults>("/admin/settlements/tickets", { signal: controller.signal })
      .then(setResults)
      .catch((caught) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "추첨권 결과를 불러오지 못했습니다.");
        }
      });
    return () => controller.abort();
  }, [attempt]);

  const copyTickets = async (category: SettlementCategoryKey) => {
    if (!results?.[category].length || copying) return;
    const label = settlementCategoryMeta[category].label;
    const text = formatSettlementTickets(results[category]);
    setCopying(true);
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ label });
    } catch {
      setFeedback({ label, fallback: text });
    } finally {
      setCopying(false);
    }
  };

  const loading = !results && !error;
  return (
    <section className="settlement-settings-card settlement-tickets card">
      <div className="section-heading">
        <span className="section-icon section-icon--blue"><Ticket size={22} /></span>
        <h2>추첨권 결과</h2>
        <button
          className="icon-button"
          type="button"
          aria-label="추첨권 결과 새로고침"
          disabled={loading || copying}
          onClick={() => setAttempt((value) => value + 1)}
        >
          <RefreshCw size={17} />
        </button>
      </div>
      {loading && <p role="status">추첨권 결과를 불러오는 중입니다.</p>}
      {error && <Notice>{error}</Notice>}
      {results && settlementCategoryOrder.map((category) => {
        const holders = results[category];
        const total = holders.reduce((sum, holder) => sum + holder.tickets, 0);
        const label = settlementCategoryMeta[category].label;
        return (
          <div className="settlement-ticket-row" key={category}>
            <div>
              <strong>{label} 부문</strong>
              <small>{total ? `${holders.length}명 · 총 ${total}장` : "추첨권 없음"}</small>
            </div>
            <button
              type="button"
              className="secondary-button"
              aria-label={`${label} 부문 추첨권 결과 복사`}
              disabled={!total || copying}
              onClick={() => void copyTickets(category)}
            >
              <Copy size={16} /> 복사
            </button>
          </div>
        );
      })}
      {feedback && (feedback.fallback ? (
        <label className="field">
          {feedback.label} 부문 자동 복사에 실패했습니다. 아래 내용을 직접 복사해 주세요.
          <input readOnly value={feedback.fallback} onFocus={(event) => event.target.select()} />
        </label>
      ) : (
        <Notice tone="success">{`${feedback.label} 부문 추첨권 결과를 복사했습니다.`}</Notice>
      ))}
    </section>
  );
}

export function AdminSettlementsPage() {
  const [settings, setSettings] = useState<SettlementSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await apiRequest<SettlementSettings>("/admin/settlements/settings");
      setSettings(loaded);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "정산 설정을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!settings || saving) return;

    const prizes: SettlementSettings["prizes"] = {
      matches: settings.prizes.matches.trim(),
      wins: settings.prizes.wins.trim(),
      losses: settings.prizes.losses.trim(),
    };
    if (Object.values(prizes).some((prize) => !prize)) {
      setError("모든 부문의 상품을 입력해 주세요.");
      setSuccess("");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const updated = await apiRequest<SettlementSettings>("/admin/settlements/settings", {
        method: "PATCH",
        body: jsonBody({ prizes }),
      });
      setSettings(updated);
      setSuccess("정산 설정을 저장했습니다. 선수 정산 화면에 바로 반영됩니다.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "정산 설정을 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="page">
      <Link className="back-link" to="/">
        <ArrowLeft size={18} /> 홈
      </Link>
      <header className="admin-page-heading">
        <div>
          <h1>정산 설정</h1>
          <p>부문별 상품을 관리하고 추첨권 결과를 이름*장수 형식으로 복사합니다.</p>
        </div>
      </header>

      {error && <Notice>{error}</Notice>}
      {!settings && (
        <button className="secondary-button" type="button" onClick={() => void load()}>
          <RefreshCw size={17} /> 다시 불러오기
        </button>
      )}

      {settings && (
        <form className="settlement-settings-form" onSubmit={submit}>
          <section className="settlement-settings-card card">
            <div className="section-heading">
              <span className="section-icon section-icon--blue"><Gift size={22} /></span>
              <div><h2>부문별 상품</h2></div>
            </div>
            <div className="settlement-prize-fields">
              {settlementCategoryOrder.map((category) => (
                <label className="field" key={category}>
                  <span>{settlementCategoryMeta[category].label} 부문</span>
                  <input
                    value={settings.prizes[category]}
                    disabled={saving}
                    maxLength={200}
                    onChange={(event) => {
                      setSettings({
                        ...settings,
                        prizes: { ...settings.prizes, [category]: event.target.value },
                      });
                      setSuccess("");
                    }}
                    required
                  />
                </label>
              ))}
            </div>
          </section>

          {success && <Notice tone="success">{success}</Notice>}
          <button className="primary-button primary-button--large" disabled={saving}>
            <Save size={18} /> {saving ? "저장하는 중" : "변경사항 저장"}
          </button>
        </form>
      )}
      <TicketResultsCard />
    </div>
  );
}
