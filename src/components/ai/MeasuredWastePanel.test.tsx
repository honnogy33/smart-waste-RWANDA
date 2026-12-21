import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import MeasuredWastePanel from "@/components/ai/MeasuredWastePanel";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

let container: HTMLDivElement;
let root: Root;

const renderPanel = async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<MeasuredWastePanel />);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

afterEach(() => {
  if (root) act(() => root.unmount());
  container?.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("MeasuredWastePanel", () => {
  it("shows the explicit empty state when no real measurements are stored", async () => {
    localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, "test-measurement-reader");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "NO_MEASURED_WASTE_DATA",
        dataQuality: "UNKNOWN",
        summary: { measurementCount: 0, totalQuantity: null, unit: null, firstMeasurementAt: null, latestMeasurementAt: null },
        filters: {},
        measurements: [],
        pagination: { limit: 100, offset: 0, hasMore: false },
      }),
    }));

    await renderPanel();

    expect(container.textContent).toContain("NO MEASURED WASTE DATA");
    expect(container.textContent).toContain("Pickup requests and simulated telemetry are not measurements.");
    expect(container.textContent).not.toContain("kg");
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/waste-measurements?limit=100",
      expect.objectContaining({ headers: { authorization: "Bearer test-measurement-reader" } }),
    );
  });

  it("renders values and lineage only from persisted measurement data", async () => {
    localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, "test-measurement-reader");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "MEASURED",
        dataQuality: "MEASURED",
        summary: {
          measurementCount: 1,
          totalQuantity: 12.5,
          unit: "kg",
          firstMeasurementAt: "2026-10-01T09:00:00.000Z",
          latestMeasurementAt: "2026-10-01T09:00:00.000Z",
        },
        measurements: [{
          measurementId: "measurement-test",
          timestamp: "2026-10-01T09:00:00.000Z",
          wasteType: "Plastic",
          quantity: 12.5,
          unit: "kg",
          locationType: "sector",
          locationId: "Kimironko",
          location: { province: "Kigali City", district: "Gasabo", sector: "Kimironko" },
          source: "MANUAL_ENTRY",
          sourceNote: "Certified floor scale ticket",
          wasteRequestId: "request-test",
          createdBy: "admin-test",
          createdAt: "2026-10-01T09:02:00.000Z",
          dataQuality: "MEASURED",
        }],
        pagination: { limit: 100, offset: 0, hasMore: false },
      }),
    }));

    await renderPanel();

    expect(container.textContent).toContain("12.5 kg");
    expect(container.textContent).toContain("MANUAL_ENTRY: Certified floor scale ticket");
    expect(container.textContent).toContain("request-test");
  });
});