import dayjs from "dayjs";
import { AlertTriangle, Printer as PrinterIcon, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { deletePrinter, fetchDashboard, fetchSupplyHistory } from "../lib/api";
import type { Printer, Supply, SupplyHistoryPoint } from "../lib/types";
import { AddPrinterForm } from "./AddPrinterForm";
import { PrinterCard } from "./PrinterCard";
import { SupplyBurnDownChart } from "./SupplyBurnDownChart";

type DetailState = {
  printerId: string;
  printerName: string;
  supply: Supply;
};

export function Dashboard() {
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [history, setHistory] = useState<SupplyHistoryPoint[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [deletingPrinterId, setDeletingPrinterId] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchDashboard();
      setPrinters(data.printers);
      setGeneratedAt(data.generatedAt);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const totals = useMemo(() => {
    const totalPrinters = printers.length;
    const atRisk = printers.filter((printer) => printer.printerCriticality <= 20).length;
    const offline = printers.filter((printer) => printer.status === "OFFLINE").length;

    return { totalPrinters, atRisk, offline };
  }, [printers]);

  const openDetail = async (payload: { printerId: string; supply: Supply }) => {
    const printer = printers.find((item) => item.id === payload.printerId);
    if (!printer) {
      return;
    }

    setDetail({ printerId: payload.printerId, supply: payload.supply, printerName: printer.name });
    setHistoryLoading(true);

    try {
      const points = await fetchSupplyHistory(payload.printerId, payload.supply.id);
      setHistory(points);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const removePrinter = async (printer: Printer): Promise<void> => {
    const confirmed = window.confirm(`Delete printer "${printer.name}" (${printer.ipAddress})? This cannot be undone.`);
    if (!confirmed) {
      return;
    }

    setDeletingPrinterId(printer.id);
    setError(null);

    try {
      await deletePrinter(printer.id);

      if (detail?.printerId === printer.id) {
        setDetail(null);
        setHistory([]);
      }

      await loadDashboard();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete printer");
    } finally {
      setDeletingPrinterId(null);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <section className="mb-7 rounded-3xl border border-slate-200/70 bg-white/80 p-6 shadow-soft backdrop-blur">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 inline-flex items-center gap-2 text-sm font-semibold text-slate-500">
              <PrinterIcon size={15} /> Smart Printer Supply Monitor
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Fleet Consumable Forecast</h1>
            <p className="mt-1 text-sm text-slate-600">
              Last sync: {generatedAt ? dayjs(generatedAt).format("MMM D, YYYY h:mm A") : "Not available"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <p className="text-sm text-slate-500">Total Printers</p>
            <p className="text-2xl font-bold text-slate-900">{totals.totalPrinters}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4">
            <p className="text-sm text-amber-700">At Risk (≤20%)</p>
            <p className="text-2xl font-bold text-amber-800">{totals.atRisk}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4">
            <p className="text-sm text-rose-700">Offline</p>
            <p className="text-2xl font-bold text-rose-800">{totals.offline}</p>
          </div>
        </div>
      </section>

      <AddPrinterForm onCreated={loadDashboard} />

      {error ? (
        <section className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-700">
          <p className="inline-flex items-center gap-2 font-semibold">
            <AlertTriangle size={16} /> {error}
          </p>
        </section>
      ) : null}

      {loading ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 shadow-soft">Loading printers...</section>
      ) : (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
          {printers.map((printer) => (
            <PrinterCard
              key={printer.id}
              printer={printer}
              onOpenDetail={openDetail}
              onDeletePrinter={removePrinter}
              isDeleting={deletingPrinterId === printer.id}
            />
          ))}
        </section>
      )}

      {detail ? (
        <section className="mt-7 rounded-3xl border border-slate-200/80 bg-white/80 p-6 shadow-soft">
          <h2 className="text-xl font-bold text-slate-900">
            {detail.printerName} · {detail.supply.label}
          </h2>
          <p className="mb-4 mt-1 text-sm text-slate-500">
            Predicted empty date: {detail.supply.estimatedDepletionDate ? dayjs(detail.supply.estimatedDepletionDate).format("MMMM D, YYYY") : "Unknown"}
          </p>
          {historyLoading ? <p className="text-sm text-slate-500">Loading burn-down history...</p> : <SupplyBurnDownChart points={history} />}
        </section>
      ) : null}
    </main>
  );
}
