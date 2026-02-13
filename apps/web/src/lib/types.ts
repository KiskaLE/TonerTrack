export type Supply = {
  id: string;
  label: string;
  type: "TONER" | "DRUM" | "FUSER" | "BELT" | "WASTE";
  color: "CYAN" | "MAGENTA" | "YELLOW" | "BLACK" | "NONE";
  levelPct: number;
  estimatedDepletionDate: string | null;
  daysRemaining: number | null;
  averageDailyDropPct: number | null;
};

export type Printer = {
  id: string;
  name: string;
  ipAddress: string;
  vendor: "HP" | "OKI" | "OTHER";
  model: string | null;
  location: string | null;
  status: "ONLINE" | "OFFLINE" | "DEGRADED" | "UNKNOWN";
  printerCriticality: number;
  supplies: Supply[];
};

export type DashboardResponse = {
  generatedAt: string;
  printers: Printer[];
};

export type SupplyHistoryPoint = {
  collectedAt: string;
  levelPct: number;
};

export type CreatePrinterPayload = {
  name: string;
  ipAddress: string;
  vendor: "HP" | "OKI" | "OTHER";
  model?: string;
  location?: string;
  snmpCommunity?: string;
  snmpPort?: number;
  snmpVersion?: "1" | "2c";
  pollIntervalMinutes?: number;
};
