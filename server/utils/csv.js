const FORMULA = /^[=+\-@\t\r]/;

const cell = (v) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (typeof v === "string" && FORMULA.test(s)) s = "'" + s; // neutralise formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

exports.toCsv = (headers, rows) =>
  [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
