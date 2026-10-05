import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ClipboardList, Save, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

const WASTE_TYPES = ["Plastic", "Organic", "Mixed", "E-Waste", "Paper", "Glass"];
const SOURCE_TYPES = ["MANUAL_ENTRY"];
const DEFAULT_LOCATION_TYPE = "sector";

interface WasteRequestSummary {
  id: string;
  province: string;
  district: string;
  sector: string;
  cell?: string;
  village?: string;
  wasteTypes: string[];
  status: string;
  createdAt: string;
  fullName: string;
}

interface MeasurementFormState {
  requestId: string;
  wasteType: string;
  quantity: string;
  unit: string;
  timestamp: string;
  source: string;
  sourceNote: string;
  province: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  locationType: string;
}

const defaultFormState = (): MeasurementFormState => ({
  requestId: "",
  wasteType: "Organic",
  quantity: "",
  unit: "kg",
  timestamp: new Date().toISOString(),
  source: "MANUAL_ENTRY",
  sourceNote: "",
  province: "",
  district: "",
  sector: "",
  cell: "",
  village: "",
  locationType: DEFAULT_LOCATION_TYPE,
});

const buildLocation = (form: MeasurementFormState) => ({
  province: form.province.trim(),
  district: form.district.trim(),
  sector: form.sector.trim(),
  ...(form.cell.trim() ? { cell: form.cell.trim() } : {}),
  ...(form.village.trim() ? { village: form.village.trim() } : {}),
});

const MeasurementCapturePage = () => {
  const [requests, setRequests] = useState<WasteRequestSummary[]>([]);
  const [recentMeasurements, setRecentMeasurements] = useState<any[]>([]);
  const [form, setForm] = useState<MeasurementFormState>(defaultFormState());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedRequest = useMemo(
    () => requests.find((request) => request.id === form.requestId) ?? null,
    [form.requestId, requests],
  );

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator measurement access is required.");
      setIsLoading(false);
      return () => controller.abort();
    }

    const load = async () => {
      try {
        setIsLoading(true);
        const [requestResponse, measurementResponse] = await Promise.all([
          fetch("/api/requests", { headers: { authorization: `Bearer ${token}` }, signal: controller.signal }),
          fetch("/api/v1/waste-measurements?limit=10", { headers: { authorization: `Bearer ${token}` }, signal: controller.signal }),
        ]);

        if (!requestResponse.ok) throw new Error("Unable to load the waste request list.");
        if (!measurementResponse.ok) throw new Error("Unable to load recent measurements.");

        const requestPayload = await requestResponse.json().catch(() => []);
        const measurementPayload = await measurementResponse.json().catch(() => ({ measurements: [] }));

        setRequests(Array.isArray(requestPayload) ? requestPayload : []);
        setRecentMeasurements(Array.isArray(measurementPayload.measurements) ? measurementPayload.measurements : []);
        setError(null);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load measurement data.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedRequest) return;
    setForm((current) => ({
      ...current,
      wasteType: current.wasteType || selectedRequest.wasteTypes[0] || "Organic",
      province: current.province || selectedRequest.province,
      district: current.district || selectedRequest.district,
      sector: current.sector || selectedRequest.sector,
      cell: current.cell || selectedRequest.cell || "",
      village: current.village || selectedRequest.village || "",
      locationType: current.locationType || DEFAULT_LOCATION_TYPE,
    }));
  }, [selectedRequest]);

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    const quantity = Number(form.quantity);

    if (!form.wasteType || !WASTE_TYPES.includes(form.wasteType)) {
      nextErrors.wasteType = "Select a supported waste type.";
    }
    if (!Number.isFinite(quantity) || quantity < 0) {
      nextErrors.quantity = "Please enter a valid non-negative quantity.";
    }
    if (!form.unit || form.unit !== "kg") {
      nextErrors.unit = "Only kg is currently supported.";
    }
    if (!form.timestamp || Number.isNaN(Date.parse(form.timestamp))) {
      nextErrors.timestamp = "Enter a valid timestamp.";
    }
    if (!form.source || !SOURCE_TYPES.includes(form.source)) {
      nextErrors.source = "Only Manual Entry is currently available.";
    }
    if (!form.province.trim() || !form.district.trim() || !form.sector.trim()) {
      nextErrors.location = "Province, district, and sector are required for the measurement location.";
    }
    if (form.requestId && selectedRequest) {
      const requestMatches = selectedRequest.wasteTypes.includes(form.wasteType);
      if (!requestMatches) {
        nextErrors.requestId = "The selected request does not match the chosen waste type.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submitMeasurement = async () => {
    if (!validate()) return;
    setIsSubmitting(true);
    setSuccess(null);
    setError(null);

    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) {
      setError("Administrator measurement access is required.");
      setIsSubmitting(false);
      return;
    }

    const payload = {
      timestamp: form.timestamp,
      wasteType: form.wasteType,
      quantity: Number(form.quantity),
      unit: form.unit,
      locationType: form.locationType,
      location: buildLocation(form),
      source: form.source,
      sourceNote: form.sourceNote.trim(),
      wasteRequestId: form.requestId || undefined,
    };

    try {
      const response = await fetch("/api/v1/waste-measurements", {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          "idempotency-key": `measure-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to record the measurement.");
      }

      const nextMessage = `Measurement recorded successfully. ${data.quantity} ${data.unit} ${data.wasteType} at ${new Date(data.timestamp || form.timestamp).toLocaleString()}.`;
      setSuccess(nextMessage);
      setErrors({});
      setForm(defaultFormState());
      setRecentMeasurements((current) => [data, ...current].slice(0, 10));
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to record the measurement.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const refreshRecent = async () => {
    const token = localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
    if (!token) return;
    try {
      const response = await fetch("/api/v1/waste-measurements?limit=10", { headers: { authorization: `Bearer ${token}` } });
      const payload = await response.json().catch(() => ({ measurements: [] }));
      if (response.ok) setRecentMeasurements(Array.isArray(payload.measurements) ? payload.measurements : []);
    } catch {
      // no-op; UI keeps the current list
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/admin" className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-slate-900">
              <ArrowLeft className="h-4 w-4" />
              Back to admin
            </Link>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin measurement capture
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <ClipboardList className="h-5 w-5 text-emerald-600" />
              Record measured waste
            </CardTitle>
            <CardDescription>Manual measured quantity capture for authorized staff. This workflow records actual kilograms only and never converts request counts into measured waste.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <TriangleAlert className="mt-0.5 h-4 w-4" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4" />
                <span>{success}</span>
              </div>
            )}

            {isLoading ? (
              <div className="text-sm text-slate-500">Loading measurement workflow...</div>
            ) : (
              <form
                className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submitMeasurement();
                }}
              >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="request">Waste request context</Label>
                    <Select
                      value={form.requestId || "none"}
                      onValueChange={(value) => setForm((current) => ({ ...current, requestId: value === "none" ? "" : value }))}
                    >
                      <SelectTrigger id="request">
                        <SelectValue placeholder="Select a linked waste request (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No linked request</SelectItem>
                        {requests.map((request) => (
                          <SelectItem key={request.id} value={request.id}>
                            {request.id} • {request.province}/{request.district}/{request.sector}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedRequest && (
                      <p className="text-xs text-slate-500">
                        Linked request: {selectedRequest.id} • {selectedRequest.fullName} • {selectedRequest.status}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="wasteType">Waste type</Label>
                      <Select value={form.wasteType} onValueChange={(value) => setForm((current) => ({ ...current, wasteType: value }))}>
                        <SelectTrigger id="wasteType">
                          <SelectValue placeholder="Select waste type" />
                        </SelectTrigger>
                        <SelectContent>
                          {WASTE_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.wasteType && <p className="text-xs text-rose-600">{errors.wasteType}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="source">Source</Label>
                      <Select value={form.source} onValueChange={(value) => setForm((current) => ({ ...current, source: value }))}>
                        <SelectTrigger id="source">
                          <SelectValue placeholder="Measurement source" />
                        </SelectTrigger>
                        <SelectContent>
                          {SOURCE_TYPES.map((source) => (
                            <SelectItem key={source} value={source}>{source}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.source && <p className="text-xs text-rose-600">{errors.source}</p>}
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-[1.1fr_0.5fr]">
                    <div className="space-y-2">
                      <Label htmlFor="quantity">Measured quantity</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id="quantity"
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.quantity}
                          onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))}
                          placeholder="0.00"
                        />
                        <div className="min-w-[70px] rounded-md border border-slate-200 bg-slate-50 px-2 py-2 text-sm font-medium text-slate-700">
                          {form.unit}
                        </div>
                      </div>
                      {errors.quantity && <p className="text-xs text-rose-600">{errors.quantity}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="timestamp">Measurement timestamp</Label>
                      <Input
                        id="timestamp"
                        type="datetime-local"
                        value={form.timestamp ? form.timestamp.slice(0, 16) : ""}
                        onChange={(event) => setForm((current) => ({ ...current, timestamp: new Date(event.target.value).toISOString() }))}
                      />
                      {errors.timestamp && <p className="text-xs text-rose-600">{errors.timestamp}</p>}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sourceNote">Source note (optional)</Label>
                    <Input
                      id="sourceNote"
                      value={form.sourceNote}
                      onChange={(event) => setForm((current) => ({ ...current, sourceNote: event.target.value }))}
                      placeholder="Optional note from the operator or manual ticket"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Location</Label>
                    <div className="grid gap-3 md:grid-cols-2">
                      <Input value={form.province} onChange={(event) => setForm((current) => ({ ...current, province: event.target.value }))} placeholder="Province" />
                      <Input value={form.district} onChange={(event) => setForm((current) => ({ ...current, district: event.target.value }))} placeholder="District" />
                      <Input value={form.sector} onChange={(event) => setForm((current) => ({ ...current, sector: event.target.value }))} placeholder="Sector" />
                      <Input value={form.cell} onChange={(event) => setForm((current) => ({ ...current, cell: event.target.value }))} placeholder="Cell" />
                      <Input className="md:col-span-2" value={form.village} onChange={(event) => setForm((current) => ({ ...current, village: event.target.value }))} placeholder="Village" />
                    </div>
                    {errors.location && <p className="text-xs text-rose-600">{errors.location}</p>}
                  </div>

                  {errors.requestId && <p className="text-xs text-rose-600">{errors.requestId}</p>}

                  <div className="flex flex-wrap gap-3 pt-2">
                    <Button type="submit" disabled={isSubmitting} className="gap-2">
                      <Save className="h-4 w-4" />
                      {isSubmitting ? "Recording..." : "Record measurement"}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => { setForm(defaultFormState()); setErrors({}); setSuccess(null); }}>Reset form</Button>
                  </div>
                </div>

                <div className="space-y-4">
                  <Card className="border-slate-200 bg-slate-50">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Recent measured records</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {recentMeasurements.length === 0 ? (
                        <p className="text-sm text-slate-500">No measured records yet.</p>
                      ) : (
                        recentMeasurements.map((row) => (
                          <div key={row.measurementId || row.id} className="rounded-md border border-slate-200 bg-white p-3 text-sm">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900">{row.quantity} {row.unit}</span>
                              <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] uppercase tracking-wide text-emerald-700">{row.wasteType}</span>
                            </div>
                            <div className="mt-1 text-slate-600">{row.source} • {new Date(row.timestamp || row.measured_at).toLocaleString()}</div>
                            <div className="mt-1 text-xs text-slate-500">{row.locationType}: {row.locationId || row.location?.sector || "Unspecified"}</div>
                          </div>
                        ))
                      )}
                      <Button variant="outline" className="w-full" onClick={refreshRecent}>Refresh recent list</Button>
                    </CardContent>
                  </Card>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MeasurementCapturePage;
