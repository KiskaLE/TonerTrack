import dayjs from "dayjs";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { SupplyHistoryPoint } from "../lib/types";

type SupplyBurnDownChartProps = {
  points: SupplyHistoryPoint[];
};

export function SupplyBurnDownChart({ points }: SupplyBurnDownChartProps) {
  const data = points.map((point) => ({
    timeLabel: dayjs(point.collectedAt).format("MMM D"),
    levelPct: Number(point.levelPct.toFixed(2))
  }));

  return (
    <div className="h-56 w-full rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-soft">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: -8 }}>
          <defs>
            <linearGradient id="supplyGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.5} />
              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" vertical={false} />
          <XAxis dataKey="timeLabel" tick={{ fill: "#334155", fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fill: "#334155", fontSize: 12 }} unit="%" />
          <Tooltip
            formatter={(value: number) => [`${value.toFixed(1)}%`, "Level"]}
            labelFormatter={(label) => `Date: ${label}`}
            contentStyle={{ borderRadius: 12, borderColor: "#cbd5e1" }}
          />
          <Area type="monotone" dataKey="levelPct" stroke="#0891b2" fill="url(#supplyGradient)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
