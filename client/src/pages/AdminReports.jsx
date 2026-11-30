import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../lib/api";
import { formatINR, formatPaise } from "../lib/format";
import { downloadFile } from "../lib/download";
import { divisions } from "../data/divisions";
import AdminNav from "../components/AdminNav";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";

const ACCENT = "#6ba37e";
const nameOf = (slug) => divisions.find((d) => d.slug === slug)?.name || slug;
const iso = (d) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);

const Stat = ({ label, value }) => (
  <div className="rounded-2xl border border-line bg-white/60 p-4">
    <p className="font-display text-xl sm:text-2xl font-bold">{value}</p>
    <p className="font-mono text-[11px] uppercase tracking-wider text-ink/60">
      {label}
    </p>
  </div>
);

export default function AdminReports() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(iso(new Date()));

  useEffect(() => {
    api
      .get("/admin/reports/summary", { params: { days } })
      .then((r) => {
        setData(r.data);
        setError("");
      })
      .catch(() => setError("Could not load reports"));
  }, [days]);

  const exportCsv = () =>
    downloadFile(
      `/admin/reports/export.csv?from=${from}&to=${to}`,
      `xero-sales-${from}_${to}.csv`,
    ).catch(() =>
      setError("Could not export. Check the dates (max one year)."),
    );

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <AdminNav />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
            § Admin · Reports
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">
            Orders &{" "}
            <span className="font-serif italic font-normal text-accent">
              revenue.
            </span>
          </h1>
        </div>
        <div role="group" aria-label="Date range" className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`cursor-pointer min-h-10 px-4 rounded-full border font-mono text-xs uppercase ${days === d ? "bg-ink text-cream border-ink" : "border-line hover:border-accent"}`}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {!data ? (
        <Loader2 size={24} className="mx-auto animate-spin text-accent-dark" />
      ) : (
        // <p className="mt-8 font-mono">Loading…</p>
        <>
          <div className="mt-6 grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Stat label="Orders" value={data.totals.orders} />
            <Stat
              label="Revenue (incl. GST)"
              value={formatPaise(data.totals.revenue)}
            />
            <Stat
              label="Revenue (ex GST, after discounts)"
              value={formatPaise(data.totals.net)}
            />
            <Stat label="GST collected" value={formatPaise(data.totals.gst)} />
            <Stat
              label="Average order"
              value={formatPaise(data.totals.avgOrder)}
            />
            <Stat
              label="Ready for production"
              value={data.totals.readyForProduction}
            />
          </div>

          <h2 className="mt-10 font-display text-xl font-bold">
            Revenue per day
          </h2>
          <div
            className="mt-3 h-64 rounded-2xl border border-line bg-white/60 p-3"
            role="img"
            aria-label="Bar chart of revenue per day"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.series.map((d) => ({
                  date: d.date.slice(5),
                  revenue: d.revenue / 100,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#d9d2c3" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11 }} width={50} />
                <Tooltip formatter={(v) => [formatINR(v), "Revenue"]} />
                <Bar dataKey="revenue" fill={ACCENT} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <h2 className="mt-10 font-display text-xl font-bold">
            Throughput by product family
          </h2>
          {data.byDivision.length === 0 ? (
            <p className="mt-3 text-ink/70">No orders in this period.</p>
          ) : (
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              <div
                className="h-64 rounded-2xl border border-line bg-white/60 p-3"
                role="img"
                aria-label="Bar chart of units by product family"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={data.byDivision.map((d) => ({
                      name: nameOf(d.division),
                      units: d.units,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#d9d2c3" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip formatter={(v) => [v, "Units"]} />
                    <Bar dataKey="units" fill={ACCENT} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-line bg-white/60">
                <table className="w-full text-sm">
                  <thead className="font-mono text-xs uppercase text-ink/60 text-left">
                    <tr>
                      <th className="p-3">Division</th>
                      <th className="p-3">Orders</th>
                      <th className="p-3">Units</th>
                      <th className="p-3">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.byDivision.map((d) => (
                      <tr key={d.division}>
                        <td className="p-3">{nameOf(d.division)}</td>
                        <td className="p-3">{d.orders}</td>
                        <td className="p-3">{d.units}</td>
                        <td className="p-3">{formatPaise(d.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <h2 className="mt-10 font-display text-xl font-bold">Pipeline now</h2>
          <ul className="mt-3 flex flex-wrap gap-3">
            {data.pipeline.map((p) => (
              <li
                key={p.status}
                className="rounded-full border border-line bg-white/60 px-4 py-2 font-mono text-xs uppercase"
              >
                {p.status} <b className="ml-1">{p.count}</b>
              </li>
            ))}
          </ul>

          <div className="mt-10 rounded-2xl border border-line bg-white/60 p-5">
            <p className="font-display text-lg font-bold">
              Accounting export (Xero-ready CSV)
            </p>
            <p className="text-sm text-ink/70 mt-1">
              One invoice line per order, with ex-GST unit price, discount %,
              account code and tax type.
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-4">
              <Input
                label="From"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
              <Input
                label="To"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
              <Button
                type="button"
                variant="dark"
                className="cursor-pointer"
                onClick={exportCsv}
              >
                <Download size={16} /> Export CSV
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
