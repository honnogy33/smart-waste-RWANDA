import { useEffect, useState } from "react";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

interface Recommendation {
  id: string;
  recommendationType: string;
  targetType: string;
  targetId: string;
  reason: string;
  status: string;
  approvalRequired: boolean;
  confidence: number;
  dataState: string;
  expectedImpact: string;
  supportingData: Record<string, unknown> | null;
  modelVersion: string;
  dataAsOf: string;
  createdAt: string;
  updatedAt: string;
}

export const RecommendationList = () => {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [canApproveRecommendations, setCanApproveRecommendations] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);

  const loadRecommendations = async () => {
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setRecommendations([]);
      setError("Administrator session required.");
      return;
    }

    try {
      const response = await fetch("/api/v1/recommendations", {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({ error: "Unable to load recommendations." }));
        throw new Error(payload.error || "Unable to load recommendations.");
      }
      const payload = await response.json();
      setRecommendations(Array.isArray(payload.recommendations) ? payload.recommendations : []);
      setCanApproveRecommendations(payload.permissions?.approveRecommendations === true);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load recommendations.");
      setRecommendations([]);
    }
  };

  useEffect(() => {
    void loadRecommendations();
  }, []);

  const handleAction = async (id: string, action: "approve" | "reject") => {
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator session required.");
      return;
    }

    setPendingActionId(id);
    try {
      const response = await fetch(`/api/v1/recommendations/${encodeURIComponent(id)}/${action}`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ reason: `${action === "approve" ? "Approved" : "Rejected"} through the admin dashboard.` }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || `Recommendation could not be ${action}d.`);
      }
      await loadRecommendations();
      setError(null);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed.");
    } finally {
      setPendingActionId(null);
    }
  };

  if (error) {
    return <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</div>;
  }

  if (!recommendations.length) {
    return <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No recommendations yet. The baseline recommendation engine will populate this view as data becomes available.</div>;
  }

  return (
    <div className="space-y-3">
      {recommendations.map((item) => (
        <div key={item.id} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="font-semibold text-slate-900">{item.recommendationType}</div>
              <div className="text-xs uppercase tracking-wide text-slate-500">{item.targetType}: {item.targetId}</div>
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">{item.status}</span>
          </div>

          <div className="mt-3 text-sm text-slate-600">{item.reason}</div>

          <div className="mt-3 grid gap-2 text-xs text-slate-600 md:grid-cols-3">
            <div><span className="font-medium text-slate-700">Data state:</span> {item.dataState || "SIMULATED"}</div>
            <div><span className="font-medium text-slate-700">Confidence (simulated):</span> {item.confidence > 0 ? `${Math.round(item.confidence * 100)}%` : "Not provided"}</div>
            <div><span className="font-medium text-slate-700">Expected impact:</span> {item.expectedImpact || "Not provided"}</div>
            <div><span className="font-medium text-slate-700">Model:</span> {item.modelVersion || "baseline-v1"}</div>
            <div><span className="font-medium text-slate-700">Created:</span> {item.createdAt ? new Date(item.createdAt).toLocaleString() : "—"}</div>
            <div><span className="font-medium text-slate-700">Data as of:</span> {item.dataAsOf ? new Date(item.dataAsOf).toLocaleString() : "Not available"}</div>
            <div><span className="font-medium text-slate-700">Approval required:</span> {item.approvalRequired ? "Yes" : "No"}</div>
          </div>

          {item.supportingData && Object.keys(item.supportingData).length > 0 && (
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              <div className="font-medium text-slate-700">Supporting data</div>
              <pre className="mt-2 whitespace-pre-wrap break-words text-[11px] text-slate-600">{JSON.stringify(item.supportingData, null, 2)}</pre>
            </div>
          )}

          {item.status === "PENDING_REVIEW" && canApproveRecommendations && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pendingActionId === item.id}
                onClick={() => void handleAction(item.id, "approve")}
                className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingActionId === item.id ? "Processing..." : "Approve"}
              </button>
              <button
                type="button"
                disabled={pendingActionId === item.id}
                onClick={() => void handleAction(item.id, "reject")}
                className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reject
              </button>
            </div>
          )}

          {item.status === "PENDING_REVIEW" && !canApproveRecommendations && (
            <div className="mt-4 text-xs text-slate-500">You have view access; recommendation approval permission is required to decide.</div>
          )}
          {item.status !== "PENDING_REVIEW" && (
            <div className="mt-4 text-xs text-slate-500">Decision recorded: {item.status}</div>
          )}
        </div>
      ))}
    </div>
  );
};
