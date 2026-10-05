import { useEffect, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

interface LocationOption {
  locationType: string;
  locationId: string;
}

interface DailyHistory {
  date: string;
  reportCount: number;
}

interface PredictionResult {
  predictionId: string;
  locationScope: { type: string; id: string };
  locationType: string;
  locationId: string;
  wasteType: string | null;
  forecastDate: string;
  forecastHorizon: string;
  predictedQuantity: number | null;
  baselineDailyAverage: number | null;
  unit: string;
  modelVersion: string;
  dataAsOf: string | null;
  trainingWindow: {
    startDate: string | null;
    endDate: string | null;
    calendarDays: number;
    activeDays: number;
    minimumCalendarDays: number;
    minimumActiveDays: number;
    averageWindowDays: number;
  };
  confidence: number | null;
  status: "BASELINE" | "INSUFFICIENT_DATA";
  source: string;
  dataState: string;
  freshness: { ageDays: number | null; status: "CURRENT" | "STALE" | "UNKNOWN" };
  history: DailyHistory[];
  availableFilters: { locations: LocationOption[]; wasteTypes: string[] };
  generatedAt: string;
  note: string;
}

interface ChartPoint {
  date: string;
  recordedReports: number | null;
  baselineDailyAverage: number | null;
}

const locationKey = (location: LocationOption) => JSON.stringify([location.locationType, location.locationId]);

const WastePredictionPanel = () => {
  const [horizon, setHorizon] = useState("7d");
  const [wasteType, setWasteType] = useState("all");
  const [location, setLocation] = useState<LocationOption | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator prediction access is required.");
      setLoading(false);
      return () => controller.abort();
    }

    const query = new URLSearchParams({ horizon });
    if (wasteType !== "all") query.set("waste_type", wasteType);
    if (location) {
      query.set("location_type", location.locationType);
      query.set("location", location.locationId);
    }

    setLoading(true);
    fetch(`/api/v1/predictions?${query.toString()}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({ error: "Unable to load the forecast." }));
        if (!response.ok) throw new Error(payload.error || "Unable to load the forecast.");
        return payload as PredictionResult;
      })
      .then((payload) => {
        setPrediction(payload);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load the forecast.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [horizon, location, wasteType]);

  const chartData: ChartPoint[] = prediction?.history.slice(-30).map((entry) => ({
    date: entry.date,
    recordedReports: entry.reportCount,
    baselineDailyAverage: prediction.status === "BASELINE" ? prediction.baselineDailyAverage : null,
  })) ?? [];

  if (prediction?.status === "BASELINE" && prediction.baselineDailyAverage !== null) {
    chartData.push({
      date: prediction.forecastDate,
      recordedReports: null,
      baselineDailyAverage: prediction.baselineDailyAverage,
    });
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" aria-labelledby="waste-prediction-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="waste-prediction-heading" className="text-lg font-semibold text-slate-900">Waste Prediction</h2>
          <p className="mt-1 text-sm text-slate-600">Baseline forecast of reported pickup requests, not measured waste weight or volume.</p>
        </div>
        <span className="w-fit rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{prediction?.status || (loading ? "LOADING" : "UNAVAILABLE")}</span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Forecast horizon
          <select value={horizon} onChange={(event) => setHorizon(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="1d">1 day</option>
            <option value="7d">7 days</option>
            <option value="14d">14 days</option>
            <option value="30d">30 days</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Waste type
          <select value={wasteType} onChange={(event) => setWasteType(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="all">All recorded types</option>
            {prediction?.availableFilters.wasteTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">
          Location
          <select
            value={location ? locationKey(location) : "all"}
            onChange={(event) => setLocation(prediction?.availableFilters.locations.find((option) => locationKey(option) === event.target.value) ?? null)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
          >
            <option value="all">All available locations</option>
            {prediction?.availableFilters.locations.map((option) => (
              <option key={locationKey(option)} value={locationKey(option)}>{option.locationType}: {option.locationId}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <div role="alert" className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      {loading && <div className="mt-4 text-sm text-slate-500" role="status">Loading forecast data...</div>}

      {!loading && prediction && !error && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Baseline expected requests ({prediction.forecastHorizon})</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">
                {prediction.predictedQuantity === null ? "INSUFFICIENT_DATA" : `${prediction.predictedQuantity} ${prediction.unit}`}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Historical requests</div>
              <div className="mt-1 text-xl font-semibold text-slate-900">{prediction.history.reduce((total, point) => total + point.reportCount, 0)} reports</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Data as of</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{prediction.dataAsOf ? new Date(prediction.dataAsOf).toLocaleString() : "Not available"}</div>
              <div className="mt-1 text-xs text-slate-500">Freshness: {prediction.freshness.status}{prediction.freshness.ageDays === null ? "" : ` (${prediction.freshness.ageDays} days old)`}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Model / uncertainty</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">Baseline forecast</div>
              <div className="mt-1 text-xs text-slate-500">{prediction.modelVersion}; confidence not computed</div>
            </div>
          </div>

          <div className="mt-4 grid gap-x-6 gap-y-2 text-xs text-slate-600 sm:grid-cols-2">
            <div><span className="font-medium text-slate-800">Scope:</span> {prediction.locationType}: {prediction.locationId}</div>
            <div><span className="font-medium text-slate-800">Waste type:</span> {prediction.wasteType || "All recorded types"}</div>
            <div><span className="font-medium text-slate-800">Forecast date:</span> {prediction.forecastDate}</div>
            <div><span className="font-medium text-slate-800">Training window:</span> {prediction.trainingWindow.startDate || "No records"} to {prediction.trainingWindow.endDate || "No records"}</div>
            <div><span className="font-medium text-slate-800">History:</span> {prediction.trainingWindow.activeDays} active days of {prediction.trainingWindow.calendarDays}</div>
            <div><span className="font-medium text-slate-800">Source:</span> {prediction.source}</div>
          </div>

          {prediction.status === "INSUFFICIENT_DATA" && (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <div className="font-semibold">Insufficient historical data</div>
              <p className="mt-1">{prediction.note}</p>
              <p className="mt-1">No forecast quantity or confidence is available for this selection.</p>
            </div>
          )}

          {chartData.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 text-sm font-semibold text-slate-800">Recorded reports and baseline daily average</h3>
              <div className="h-56 w-full" aria-label="Daily reported request counts and baseline average chart">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="recordedReports" name="Recorded requests" fill="#0f766e" />
                    <Line dataKey="baselineDailyAverage" name="Baseline forecast daily average" stroke="#d97706" strokeWidth={2} dot={false} connectNulls />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <p className="mt-3 text-xs text-slate-500">{prediction.note} Source data state: {prediction.dataState}. Generated {new Date(prediction.generatedAt).toLocaleString()}.</p>
        </>
      )}
    </section>
  );
};

export default WastePredictionPanel;