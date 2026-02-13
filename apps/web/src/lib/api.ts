import type { CreatePrinterPayload, DashboardResponse, SupplyHistoryPoint } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export const fetchDashboard = async (): Promise<DashboardResponse> => {
  const response = await fetch(`${API_URL}/api/printers/dashboard`);
  if (!response.ok) {
    throw new Error("Could not load dashboard data");
  }
  return response.json();
};

export const fetchSupplyHistory = async (
  printerId: string,
  supplyItemId: string
): Promise<SupplyHistoryPoint[]> => {
  const response = await fetch(`${API_URL}/api/printers/${printerId}/supplies/${supplyItemId}/history`);
  if (!response.ok) {
    throw new Error("Could not load supply history");
  }

  const data = (await response.json()) as { history: SupplyHistoryPoint[] };
  return data.history;
};

export const createPrinter = async (payload: CreatePrinterPayload): Promise<void> => {
  const response = await fetch(`${API_URL}/api/printers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const message = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(message?.message ?? "Could not create printer");
  }
};

export const deletePrinter = async (printerId: string): Promise<void> => {
  const response = await fetch(`${API_URL}/api/printers/${printerId}`, {
    method: "DELETE"
  });

  if (!response.ok) {
    const message = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(message?.message ?? "Could not delete printer");
  }
};
