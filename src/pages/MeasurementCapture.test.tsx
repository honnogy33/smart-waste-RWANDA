import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import MeasurementCapturePage from "@/pages/MeasurementCapture";
import { LOCAL_ADMIN_TOKEN_KEY } from "@/lib/localAdminAuth";

let container: HTMLDivElement;
let root: Root;

const renderPage = async () => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MeasurementCapturePage />
      </MemoryRouter>,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

afterEach(() => {
  if (root) act(() => root.unmount());
  container?.remove();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("MeasurementCapturePage", () => {
  it("renders the measurement workflow and submits a valid manual entry", async () => {
    localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, "admin-measurement-token");

    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/requests") {
        return Promise.resolve({
          ok: true,
          json: async () => [{
            id: "WR-1001",
            fullName: "Alice Nib",
            status: "Completed",
            province: "Kigali City",
            district: "Gasabo",
            sector: "Kimironko",
            cell: "Bibare",
            village: "Ruhanga",
            wasteTypes: ["Organic"],
          }],
        } as Response);
      }
      if (url === "/api/v1/waste-measurements?limit=10") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ measurements: [] }),
        } as Response);
      }
      if (url === "/api/v1/waste-measurements") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            measurementId: "WM-2001",
            quantity: 42.5,
            unit: "kg",
            wasteType: "Organic",
            timestamp: "2026-10-02T10:00:00.000Z",
            source: "MANUAL_ENTRY",
            locationType: "sector",
            locationId: "Kimironko",
          }),
        } as Response);
      }
      return Promise.resolve({ ok: true, json: async () => ({}) } as Response);
    });

    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    const quantityInput = container.querySelector("#quantity") as HTMLInputElement;
    quantityInput.value = "42.5";
    quantityInput.dispatchEvent(new Event("input", { bubbles: true }));

    const provinceInput = Array.from(container.querySelectorAll("input")).find((input) => (input as HTMLInputElement).placeholder === "Province") as HTMLInputElement;
    const districtInput = Array.from(container.querySelectorAll("input")).find((input) => (input as HTMLInputElement).placeholder === "District") as HTMLInputElement;
    const sectorInput = Array.from(container.querySelectorAll("input")).find((input) => (input as HTMLInputElement).placeholder === "Sector") as HTMLInputElement;

    provinceInput.value = "Kigali City";
    provinceInput.dispatchEvent(new Event("input", { bubbles: true }));
    districtInput.value = "Gasabo";
    districtInput.dispatchEvent(new Event("input", { bubbles: true }));
    sectorInput.value = "Kimironko";
    sectorInput.dispatchEvent(new Event("input", { bubbles: true }));

    await act(async () => {
      const form = container.querySelector("form");
      if (!form) return;
      form.dispatchEvent(new Event("submit", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain("Record measured waste");
    expect(container.textContent).toContain("Latest measurement");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/waste-measurements",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
