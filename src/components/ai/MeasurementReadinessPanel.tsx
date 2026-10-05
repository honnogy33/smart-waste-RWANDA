import { useEffect, useState } from "react";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

interface ReadinessResult {
  status: "INSUFFICIENT_DATA" | "READY_FOR_BASELINE" | "READY_FOR_QUANTITY_FORECAST";
  readinessState: string;
  reasons: string[];
  summary: {
    totalMeasurementCount: number;
    totalMeasuredQuantityKg: number;
    firstMeasuredAt: string | null;
    latestMeasuredAt: string | null;
    activeMeasurementDays: number;
    calendarDayCoverage: number;
    weeklyCoverage: number;
    dailyCoverage: number;
    linkedRequestCount: number;
    unlinkedMeasurementCount: number;
  };
  qualityChecks: Array<{ name: string; status: string; details: string; severity: string }>;
  qualitySummary: { warningCount: number; errorCount: number };
  metadata: { source: string; quantityUnit: string; thresholdConfig: Record<string, number> };
}

const MeasurementReadinessPanel = () => {
  const [result, setResult] = useState<ReadinessResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator analytics access is required.");
      setLoading(false);
      return () => controller.abort();
    }

    fetch("/api/v1/waste-measurements/readiness", {
      headers: { authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({ error: "Unable to evaluate measurement readiness." }));
        if (!response.ok) throw new Error(payload.error || "Unable to evaluate measurement readiness.");
        return payload as ReadinessResult;
      })
      .then((payload) => {
        setResult(payload);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "Unable to evaluate measurement readiness.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-labelledby="measurement-readiness-heading">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="measurement-readiness-heading" className="text-lg font-semibold text-slate-900">Measurement readiness</h2>
          <p className="mt-1 text-sm text-slate-600">Recorded data only. This layer does not create forecasts when the measured history is insufficient.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{result?.status || (loading ? "LOADING" : "UNAVAILABLE")}</span>
      </div>

      {error && <div role="alert" className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      {loading && <div className="mt-4 text-sm text-slate-500" role="status">Loading measurement readiness...</div>}

      {!loading && result && !error && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Current readiness</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">{result.status}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Total measurements</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">{result.summary.totalMeasurementCount}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Total measured kg</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">{result.summary.totalMeasuredQuantityKg.toFixed(2)} kg</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Active measurement days</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">{result.summary.activeMeasurementDays}</div>
            </div>
          </div>

          <div className="mt-4 grid gap-x-6 gap-y-2 text-xs text-slate-600 sm:grid-cols-2">
            <div><span className="font-medium text-slate-800">First measurement:</span> {result.summary.firstMeasuredAt ? new Date(result.summary.firstMeasuredAt).toLocaleString() : "Not available"}</div>
            <div><span className="font-medium text-slate-800">Latest measurement:</span> {result.summary.latestMeasuredAt ? new Date(result.summary.latestMeasuredAt).toLocaleString() : "Not available"}</div>
            <div><span className="font-medium text-slate-800">Calendar coverage:</span> {result.summary.calendarDayCoverage} days</div>
            <div><span className="font-medium text-slate-800">Weekly coverage:</span> {result.summary.weeklyCoverage}%</div>
            <div><span className="font-medium text-slate-800">Linked requests:</span> {result.summary.linkedRequestCount}</div>
            <div><span className="font-medium text-slate-800">Unlinked measurements:</span> {result.summary.unlinkedMeasurementCount}</div>
          </div>

          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <div className="font-semibold text-slate-900">Forecast readiness explanation</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {result.reasons.map((reason) => <li key={reason}>{reason}</li>)}
            </ul>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm font-semibold text-slate-900">Data quality checks</div>
              <ul className="mt-2 space-y-2 text-xs text-slate-700">
                {result.qualityChecks.map((item) => (
                  <li key={item.name} className="rounded border border-slate-200 bg-white p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800">{item.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-700">{item.status}</span>
                    </div>
                    <div className="mt-1">{item.details}</div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-sm font-semibold text-slate-900">Quantity forecast readiness</div>
              <p className="mt-2 text-sm text-slate-700">
                {result.status === "INSUFFICIENT_DATA"
                  ? "Insufficient measured history for quantity forecasting. No forecast quantity will be displayed until actual historical data meets the documented threshold."
                  : result.status === "READY_FOR_BASELINE"
                    ? "Readiness is sufficient for a deterministic baseline, but not yet a full quantity forecast."
                    : "Measured historical data is sufficient for a deterministic quantity baseline and forecast-ready evaluation."}
              </p>
              <div className="mt-3 text-xs text-slate-600">
                Warning count: {result.qualitySummary.warningCount} • Error count: {result.qualitySummary.errorCount}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

export default MeasurementReadinessPanel;
