import { Loader2, Plus, Server } from "lucide-react";
import { FormEvent, useState } from "react";

import { createPrinter } from "../lib/api";
import type { CreatePrinterPayload } from "../lib/types";

type AddPrinterFormProps = {
  onCreated: () => Promise<void> | void;
};

const initialForm: Required<CreatePrinterPayload> = {
  name: "",
  ipAddress: "",
  vendor: "HP",
  model: "",
  location: "",
  snmpCommunity: "public",
  snmpPort: 161,
  snmpVersion: "2c",
  pollIntervalMinutes: 60
};

export function AddPrinterForm({ onCreated }: AddPrinterFormProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]): void => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      await createPrinter({
        name: form.name,
        ipAddress: form.ipAddress,
        vendor: form.vendor,
        model: form.model || undefined,
        location: form.location || undefined,
        snmpCommunity: form.snmpCommunity,
        snmpPort: Number(form.snmpPort),
        snmpVersion: form.snmpVersion,
        pollIntervalMinutes: Number(form.pollIntervalMinutes)
      });

      await onCreated();
      setSuccess("Printer added successfully.");
      setForm(initialForm);
      setOpen(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Failed to add printer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mb-7 rounded-3xl border border-slate-200/80 bg-white/85 p-5 shadow-soft backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
            <Server size={14} /> Fleet Setup
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-900">Add Network Printer</h2>
        </div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-500"
        >
          <Plus size={14} /> {open ? "Close" : "Add Printer"}
        </button>
      </div>

      {error ? <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">{error}</p> : null}
      {success ? <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">{success}</p> : null}

      {open ? (
        <form onSubmit={(event) => void submit(event)} className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Printer Name</span>
            <input
              required
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
              placeholder="Main Office HP MFP"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">IP Address</span>
            <input
              required
              value={form.ipAddress}
              onChange={(event) => updateField("ipAddress", event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
              placeholder="192.168.1.44"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Vendor</span>
            <select
              value={form.vendor}
              onChange={(event) => updateField("vendor", event.target.value as CreatePrinterPayload["vendor"])}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
            >
              <option value="HP">HP</option>
              <option value="OKI">Oki</option>
              <option value="OTHER">Other</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Model (Optional)</span>
            <input
              value={form.model}
              onChange={(event) => updateField("model", event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
              placeholder="Color LaserJet Enterprise"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Location (Optional)</span>
            <input
              value={form.location}
              onChange={(event) => updateField("location", event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
              placeholder="HQ - 2nd Floor"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">SNMP Community</span>
            <input
              required
              value={form.snmpCommunity}
              onChange={(event) => updateField("snmpCommunity", event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
              placeholder="public"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">SNMP Port</span>
            <input
              required
              type="number"
              min={1}
              max={65535}
              value={form.snmpPort}
              onChange={(event) => updateField("snmpPort", Number(event.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">SNMP Version</span>
            <select
              value={form.snmpVersion}
              onChange={(event) => updateField("snmpVersion", event.target.value as "1" | "2c")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
            >
              <option value="2c">2c</option>
              <option value="1">1</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">Poll Interval (minutes)</span>
            <input
              required
              type="number"
              min={5}
              max={1440}
              value={form.pollIntervalMinutes}
              onChange={(event) => updateField("pollIntervalMinutes", Number(event.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-brand-500 transition focus:ring-2"
            />
          </label>

          <div className="md:col-span-2 mt-1 flex items-center justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Save Printer
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
