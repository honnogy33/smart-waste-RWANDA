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
  it("renders the measurement workflow and loads the required admin data", async () => {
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
      return Promise.resolve({ ok: true, json: async () => ({}) } as Response);
    });

    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    expect(container.textContent).toContain("Record measured waste");
    expect(container.textContent).toContain("Latest measurement");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/requests",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer admin-measurement-token" }),
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/waste-measurements?limit=10",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer admin-measurement-token" }),
      }),
    );
  });
});
