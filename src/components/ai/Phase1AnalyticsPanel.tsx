import { useEffect, useState } from "react";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

interface Metric {
  name: string;
  value: number;
  state: string;
}

export const Phase1AnalyticsPanel = () => {
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator session required.");
      return;
    }

    fetch("/api/v1/analytics/overview", {
      headers: { authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) {
          const payload = await response.json().catch(() => ({ error: "Unable to load analytics." }));
          throw new Error(payload.error || "Unable to load analytics.");
        }
        return response.json();
      })
      .then((payload) => setMetrics(payload.metrics || []))
      .catch((loadError) => setError(loadError.message || "Unable to load analytics."));
  }, []);

  if (error) return <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</div>;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900">Phase 1 analytics</h3>
      {metrics.length === 0 ? (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">INSUFFICIENT_DATA</div>
      ) : <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {metrics.map((metric) => (
          <div key={metric.name} className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs uppercase tracking-wide text-slate-500">{metric.name}</div>
            <div className="mt-2 text-xl font-semibold text-slate-900">{metric.value}</div>
            <div className="mt-1 text-xs text-slate-500">{metric.state}</div>
          </div>
        ))}
      </div>}
    </div>
  );
};
