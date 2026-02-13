import dayjs from "dayjs";
import { Activity, Loader2, Trash2, Wifi, WifiOff } from "lucide-react";

import type { Printer, Supply } from "../lib/types";

type PrinterCardProps = {
  printer: Printer;
  onOpenDetail: (payload: { printerId: string; supply: Supply }) => void;
  onDeletePrinter: (printer: Printer) => Promise<void> | void;
  isDeleting: boolean;
};

const progressColor = (supply: Supply): string => {
  switch (supply.color) {
    case "CYAN":
      return "bg-cyan-500";
    case "MAGENTA":
      return "bg-fuchsia-500";
    case "YELLOW":
      return "bg-amber-400";
    case "BLACK":
      return "bg-slate-900";
    default:
      return "bg-brand-500";
  }
};

const statusPill = (status: Printer["status"]): string => {
  switch (status) {
    case "ONLINE":
      return "bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200";
    case "OFFLINE":
      return "bg-rose-100 text-rose-700 ring-1 ring-rose-200";
    case "DEGRADED":
      return "bg-amber-100 text-amber-700 ring-1 ring-amber-200";
    default:
      return "bg-slate-200 text-slate-700 ring-1 ring-slate-300";
  }
};

export function PrinterCard({ printer, onOpenDetail, onDeletePrinter, isDeleting }: PrinterCardProps) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-soft backdrop-blur transition hover:-translate-y-0.5 hover:shadow-glow">
      <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-brand-100/70 blur-2xl" />
      <header className="relative flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-slate-900">{printer.name}</h3>
          <p className="text-sm text-slate-600">{printer.ipAddress}</p>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
            {printer.vendor} {printer.model ?? "Printer"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${statusPill(printer.status)}`}>
            {printer.status === "ONLINE" ? <Wifi size={14} /> : <WifiOff size={14} />}
            {printer.status}
          </div>
          <button
            type="button"
            onClick={() => void onDeletePrinter(printer)}
            disabled={isDeleting}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
            Delete
          </button>
        </div>
      </header>

      <div className="relative mt-4 space-y-3">
        {printer.supplies.map((supply) => {
          const depletionLabel = supply.estimatedDepletionDate
            ? dayjs(supply.estimatedDepletionDate).format("MMMM D")
            : "Insufficient history";

          return (
            <button
              key={supply.id}
              type="button"
              className="w-full rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-left transition hover:border-slate-300 hover:bg-white"
              onClick={() => onOpenDetail({ printerId: printer.id, supply })}
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="truncate text-sm font-semibold text-slate-700">{supply.label}</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Activity size={12} /> {supply.type}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div className={`h-full rounded-full ${progressColor(supply)}`} style={{ width: `${Math.max(0, Math.min(100, supply.levelPct))}%` }} />
              </div>

              <p className="mt-2 text-sm font-medium text-slate-700">
                {Math.round(supply.levelPct)}% <span className="text-slate-500">(Est. empty: {depletionLabel})</span>
              </p>
            </button>
          );
        })}
      </div>
    </article>
  );
}
