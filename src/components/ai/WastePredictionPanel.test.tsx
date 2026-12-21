import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import WastePredictionPanel from "@/components/ai/WastePredictionPanel";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

let container: HTMLDivElement;
let root: Root;

const renderPanel = async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<WastePredictionPanel />);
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

describe("WastePredictionPanel", () => {
  it("labels insufficient history without displaying a forecast or confidence", async () => {
    localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, "test-session-token");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        predictionId: "pred-test",
        locationScope: { type: "national", id: "RW" },
        locationType: "national",
        locationId: "RW",
        wasteType: null,
        forecastDate: "2026-10-09",
        forecastHorizon: "7d",
        predictedQuantity: null,
        baselineDailyAverage: null,
        unit: "reports",
        modelVersion: "daily-report-moving-average-v1",
        dataAsOf: null,
        trainingWindow: {
          startDate: null,
          endDate: null,
          calendarDays: 0,
          activeDays: 0,
          minimumCalendarDays: 28,
          minimumActiveDays: 8,
          averageWindowDays: 7,
        },
        confidence: null,
        status: "INSUFFICIENT_DATA",
        source: "local_sqlite.waste_requests",
        dataState: "DERIVED_FROM_REPORTED_REQUESTS",
        freshness: { ageDays: null, status: "UNKNOWN" },
        history: [],
        availableFilters: { locations: [{ locationType: "district", locationId: "Gasabo" }], wasteTypes: ["Plastic"] },
        generatedAt: "2026-10-02T09:00:00.000Z",
        note: "Insufficient history for a 7d baseline.",
      }),
    }));

    await renderPanel();

    expect(container.textContent).toContain("Insufficient historical data");
    expect(container.textContent).toContain("INSUFFICIENT_DATA");
    expect(container.textContent).toContain("No forecast quantity or confidence is available for this selection.");
    expect(container.textContent).toContain("confidence not computed");
    expect(container.textContent).toContain("Data as ofNot available");
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/predictions?horizon=7d",
      expect.objectContaining({ headers: { authorization: "Bearer test-session-token" } }),
    );
  });

  it("requires an authenticated local session", async () => {
    vi.stubGlobal("fetch", vi.fn());
    await renderPanel();

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Administrator prediction access is required.");
    expect(fetch).not.toHaveBeenCalled();
  });
});