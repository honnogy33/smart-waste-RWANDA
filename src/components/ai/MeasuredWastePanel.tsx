import { useEffect, useState } from "react";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

interface Measurement {
  measurementId: string;
  timestamp: string;
  wasteType: string;
  quantity: number;
  unit: string;
  locationType: string;
  locationId: string;
  location: Record<string, string>;
  source: string;
  sourceNote: string;
  wasteRequestId: string | null;
  createdBy: string;
  createdAt: string;
  dataQuality: "MEASURED";
}

interface MeasurementResult {
  status: "MEASURED" | "NO_MEASURED_WASTE_DATA";
  dataQuality: "MEASURED" | "UNKNOWN";
  summary: {
    measurementCount: number;
    totalQuantity: number | null;
    unit: string | null;
    firstMeasurementAt: string | null;
    latestMeasurementAt: string | null;
  };
  measurements: Measurement[];
  pagination: { limit: number; offset: number; hasMore: boolean };
}

const MeasuredWastePanel = () => {
  const [result, setResult] = useState<MeasurementResult | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [wasteType, setWasteType] = useState("all");
  const [locationType, setLocationType] = useState("all");
  const [locationId, setLocationId] = useState("");
  const [source, setSource] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator measurement access is required.");
      setLoading(false);
      return () => controller.abort();
    }
    if (Boolean(from) !== Boolean(to)) {
      setError("Choose both a start and end date to filter measurements.");
      setLoading(false);
      return () => controller.abort();
    }
    if (locationType !== "all" && !locationId.trim()) {
      setError("Enter a location value with the selected location type.");
      setLoading(false);
      return () => controller.abort();
    }

    const query = new URLSearchParams({ limit: "100" });
    if (from && to) {
      query.set("from", from);
      query.set("to", to);
    }
    if (wasteType !== "all") query.set("waste_type", wasteType);
    if (locationType !== "all") {
      query.set("location_type", locationType);
      query.set("location", locationId.trim());
    }
    if (source !== "all") query.set("source", source);

    setLoading(true);
    fetch(`/api/v1/waste-measurements?${query.toString()}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({ error: "Unable to load measured waste data." }));
        if (!response.ok) throw new Error(payload.error || "Unable to load measured waste data.");
        return payload as MeasurementResult;
      })
      .then((payload) => {
        setResult(payload);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load measured waste data.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [from, locationId, locationType, source, to, wasteType]);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-labelledby="measured-waste-heading">
      <div>
        <h2 id="measured-waste-heading" className="text-lg font-semibold text-slate-900">Measured Waste</h2>
        <p className="mt-1 text-sm text-slate-600">Recorded quantities only. Pickup requests and simulated telemetry are not measurements.</p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          From
          <input aria-label="Measurement start date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          To
          <input aria-label="Measurement end date" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900" />
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Waste type
          <select aria-label="Measured waste type" value={wasteType} onChange={(event) => setWasteType(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="all">All types</option>
            {(["Plastic", "Organic", "Mixed", "E-Waste", "Paper", "Glass"]).map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Location type
          <select aria-label="Measured location type" value={locationType} onChange={(event) => setLocationType(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="all">All locations</option>
            {(["province", "district", "sector", "cell", "village"]).map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Source
          <select aria-label="Measurement source" value={source} onChange={(event) => setSource(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="all">All sources</option>
            <option value="MANUAL_ENTRY">Manual entry</option>
          </select>
        </label>
        {locationType !== "all" && (
          <label className="grid gap-1 text-xs font-medium text-slate-600 sm:col-span-2">
            Location value
            <input aria-label="Measured location value" value={locationId} onChange={(event) => setLocationId(event.target.value)} maxLength={120} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900" />
          </label>
        )}
      </div>

      {error && <div role="alert" className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      {loading && <div role="status" className="mt-4 text-sm text-slate-500">Loading measured waste...</div>}

      {!loading && result && !error && (
        result.status === "NO_MEASURED_WASTE_DATA" ? (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="font-semibold">NO MEASURED WASTE DATA</div>
            <p className="mt-1">No stored quantities match these filters. Reports and simulated device data are not converted into measured waste.</p>
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">Total measured quantity</div>
                <div className="mt-1 text-xl font-semibold text-slate-900">{result.summary.totalQuantity} {result.summary.unit}</div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">Measurement count</div>
                <div className="mt-1 text-xl font-semibold text-slate-900">{result.summary.measurementCount}</div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">Recorded date range</div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{result.summary.firstMeasurementAt} to {result.summary.latestMeasurementAt}</div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="text-xs text-slate-500">Latest measurement</div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{result.summary.latestMeasurementAt ? new Date(result.summary.latestMeasurementAt).toLocaleString() : "Not available"}</div>
                <div className="mt-1 text-xs text-slate-500">Data quality: MEASURED</div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr><th className="p-2">Timestamp</th><th className="p-2">Waste type</th><th className="p-2">Quantity</th><th className="p-2">Location</th><th className="p-2">Source</th><th className="p-2">Request</th></tr>
                </thead>
                <tbody>
                  {result.measurements.map((measurement) => (
                    <tr key={measurement.measurementId} className="border-b border-slate-100">
                      <td className="p-2">{new Date(measurement.timestamp).toLocaleString()}</td>
                      <td className="p-2">{measurement.wasteType}</td>
                      <td className="p-2">{measurement.quantity} {measurement.unit}</td>
                      <td className="p-2">{measurement.locationType}: {measurement.locationId}</td>
                      <td className="p-2">{measurement.source}{measurement.sourceNote ? `: ${measurement.sourceNote}` : ""}</td>
                      <td className="p-2">{measurement.wasteRequestId || "Not linked"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {result.pagination.hasMore && <p className="mt-2 text-xs text-slate-500">Showing the first {result.pagination.limit} records. Narrow the date range to view a smaller set.</p>}
            </div>
          </>
        )
      )}
    </section>
  );
};

export default MeasuredWastePanel;