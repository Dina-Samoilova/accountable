// Shared sample figures and small helpers for the three mockups.
// Today is Dec 4, 2026. Figures are consistent with each other.

const TODAY = new Date(2026, 11, 4);

const STAGES = [
  { key: "new", name: "New", color: "#06D6A0", tint: "#DDF8F0", ink: "#073B4C", prob: 5 },
  { key: "qualified", name: "Qualified", color: "#FFC145", tint: "#FFF4DA", ink: "#073B4C", prob: 20 },
  { key: "proposal", name: "Proposal", color: "#F78C6B", tint: "#FEE9E2", ink: "#073B4C", prob: 50 },
  { key: "negotiation", name: "Negotiation", color: "#118AB2", tint: "#DCEEF4", ink: "#FFFFFF", prob: 70 },
  { key: "won", name: "Won", color: "#073B4C", tint: "#DCE3E6", ink: "#FFFFFF", prob: 100 },
  { key: "lost", name: "Lost", color: "#8FA5AC", tint: "#ECF0F1", ink: "#073B4C", prob: 0 },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REVENUE_BY_MONTH = [8500, 0, 14000, 0, 6200, 18500, 0, 21300, 9800, 16000, 27400, 12500];
const WON_BY_MONTH = [1, 0, 1, 0, 1, 1, 0, 2, 1, 1, 2, 1];

// Value that reached each stage, deals created in the last 12 months.
const FUNNEL = [
  { stage: "New", value: 351200, color: "#06D6A0" },
  { stage: "Qualified", value: 308200, color: "#FFC145" },
  { stage: "Proposal", value: 252700, color: "#F78C6B" },
  { stage: "Negotiation", value: 186700, color: "#118AB2" },
  { stage: "Won", value: 134200, color: "#073B4C" },
];

const D = (y, m, d) => new Date(y, m - 1, d);

const DEALS = {
  new: [
    { name: "Data audit", org: "Vantage Labs", contact: "Tom Okafor", value: 6500, close: D(2027, 1, 22) },
    { name: "HR onboarding portal", org: "Pinecrest HR", contact: "Lena Fischer", value: 12000, close: D(2027, 2, 10) },
    { name: "Analytics dashboard", org: "Orbital Finance", contact: "Elena Petrova", value: 9500, close: D(2027, 1, 15) },
    { name: "Support retainer", org: "Riverbend Clinics", contact: null, value: 10000, close: D(2027, 3, 3) },
  ],
  qualified: [
    { name: "POS rollout", org: "Brightline Retail", contact: "Sam Ortiz", value: 18000, close: D(2027, 1, 30) },
    { name: "ERP integration", org: "Copperfield Manufacturing", contact: "Grace Kim", value: 14500, close: D(2027, 2, 18) },
    { name: "CMS migration", org: "Kestrel Media", contact: "Noah Patel", value: 8000, close: D(2026, 11, 28) },
    { name: "Fleet dashboard", org: "Northwind Logistics", contact: "Priya Raman", value: 6000, close: D(2026, 12, 20) },
  ],
  proposal: [
    { name: "Patient app", org: "Halcyon Health", contact: "Amara Cole", value: 16000, close: D(2026, 12, 18) },
    { name: "Document portal", org: "Summit Legal", contact: "David Moreau", value: 11000, close: D(2027, 1, 8) },
    { name: "Intranet refresh", org: "Acme Corp", contact: "Jane Smith", value: 15500, close: D(2026, 12, 1) },
    { name: "ML pilot", org: "Vantage Labs", contact: "Tom Okafor", value: 9500, close: D(2027, 1, 26) },
  ],
  negotiation: [
    { name: "Health portal", org: "Halcyon Health", contact: "Amara Cole", value: 19500, close: D(2026, 12, 12) },
    { name: "Logistics renewal", org: "Northwind Logistics", contact: "Priya Raman", value: 12000, close: D(2026, 11, 30) },
    { name: "Payroll sync", org: "Pinecrest HR", contact: "Lena Fischer", value: 10000, close: D(2026, 12, 22) },
  ],
  won: [
    { name: "Website rebuild", org: "Acme Corp", contact: "Jane Smith", value: 12500, close: D(2026, 12, 2) },
    { name: "Client onboarding", org: "Orbital Finance", contact: "Elena Petrova", value: 14200, close: D(2026, 11, 20) },
    { name: "Brand site", org: "Kestrel Media", contact: "Noah Patel", value: 13200, close: D(2026, 11, 6) },
    { name: "Intake forms", org: "Summit Legal", contact: "David Moreau", value: 16000, close: D(2026, 10, 14) },
    { name: "Help desk setup", org: "Riverbend Clinics", contact: "Marcus Lee", value: 9800, close: D(2026, 9, 19) },
  ],
  lost: [
    { name: "Sensor pilot", org: "Copperfield Manufacturing", contact: "Grace Kim", value: 11000, close: D(2026, 11, 12) },
    { name: "Loyalty app", org: "Brightline Retail", contact: "Sam Ortiz", value: 9000, close: D(2026, 10, 2) },
  ],
};

// Won and Lost columns show the last 90 days, but count every deal.
const CLOSED_TOTALS = { won: { count: 11, value: 134200 }, lost: { count: 4, value: 39000 } };

const FOLLOW_UPS = [
  { text: "Call about renewal terms", on: "Logistics renewal", kind: "deal", due: -6, type: "call" },
  { text: "Send revised proposal", on: "Health portal", kind: "deal", due: -2, type: "email" },
  { text: "Check in after the demo", on: "Marcus Lee", kind: "contact", due: 0, type: "call" },
  { text: "Confirm security review date", on: "POS rollout", kind: "deal", due: 3, type: "email" },
  { text: "Intro call with the new CFO", on: "Elena Petrova", kind: "contact", due: 6, type: "call" },
  { text: "Prepare quarterly review", on: "ERP integration", kind: "deal", due: 11, type: "note" },
];

const RECENT = [
  { text: "Moved from Proposal to Negotiation", on: "Health portal", date: "Dec 3, 2026", auto: true },
  { text: "Talked through pricing tiers", on: "Marcus Lee", date: "Dec 3, 2026", type: "call" },
  { text: "Status changed from Qualified to Customer (Website rebuild won)", on: "Jane Smith", date: "Dec 2, 2026", auto: true },
  { text: "Moved from Negotiation to Won", on: "Website rebuild", date: "Dec 2, 2026", auto: true },
  { text: "Sent the onboarding checklist", on: "Analytics dashboard", date: "Dec 1, 2026", type: "email" },
  { text: "Budget approved for next quarter", on: "POS rollout", date: "Nov 30, 2026", type: "note" },
];

// ---------- helpers ----------

const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const moneyShort = (n) => (n >= 1000000 ? "$" + (n / 1e6).toFixed(1) + "M" : n >= 1000 ? "$" + (n / 1000).toFixed(n % 1000 ? 1 : 0) + "k" : "$" + n);
const fmtDate = (d) => MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
const isLate = (d, stage) => stage !== "won" && stage !== "lost" && d < TODAY;
const dueLabel = (n) => (n < 0 ? "Overdue by " + -n + (n === -1 ? " day" : " days") : n === 0 ? "Due today" : "Due in " + n + (n === 1 ? " day" : " days"));

function stageTotals(key) {
  if (CLOSED_TOTALS[key]) return { count: CLOSED_TOTALS[key].count, value: CLOSED_TOTALS[key].value, expected: key === "won" ? CLOSED_TOTALS[key].value : 0 };
  const s = STAGES.find((x) => x.key === key);
  const value = DEALS[key].reduce((a, d) => a + d.value, 0);
  return { count: DEALS[key].length, value, expected: (value * s.prob) / 100 };
}

function openTotals() {
  let value = 0, expected = 0, count = 0;
  for (const k of ["new", "qualified", "proposal", "negotiation"]) {
    const t = stageTotals(k);
    value += t.value; expected += t.expected; count += t.count;
  }
  return { value, expected, count };
}

// Line chart as an SVG string. Hover targets carry <title> tooltips.
function lineChart({ w, h, values, labels, max, ticks, stroke, fill, grid = "#E3EAEC", axis = "#5A7682", font = "JetBrains Mono", pad = { l: 48, r: 16, t: 16, b: 28 }, fmt = moneyShort, endLabel = true }) {
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const x = (i) => pad.l + (i * iw) / (values.length - 1);
  const y = (v) => pad.t + ih - (v / max) * ih;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won by month">`;
  for (const t of ticks) s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}" stroke-width="1"/><text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" font-family="${font}" font-size="11" fill="${axis}">${fmt(t)}</text>`;
  labels.forEach((l, i) => (s += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" font-family="${font}" font-size="11" fill="${axis}">${l}</text>`));
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  if (fill) s += `<polygon points="${pad.l},${y(0)} ${pts} ${x(values.length - 1)},${y(0)}" fill="${fill}"/>`;
  s += `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  values.forEach((v, i) => {
    s += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${stroke}" stroke="#fff" stroke-width="2"/>`;
    s += `<rect x="${x(i) - iw / 22}" y="${pad.t}" width="${iw / 11}" height="${ih}" fill="transparent"><title>${labels[i]} 2026: ${money(v)}</title></rect>`;
  });
  if (endLabel) {
    const i = values.reduce((b, v, k) => (v > values[b] ? k : b), 0);
    s += `<text x="${x(i)}" y="${y(values[i]) - 12}" text-anchor="middle" font-family="${font}" font-size="11" font-weight="600" fill="#073B4C">${money(values[i])}</text>`;
  }
  return s + "</svg>";
}

// Bar chart as an SVG string, 4px rounded tops anchored to the baseline.
function barChart({ w, h, values, labels, max, ticks, color, grid = "#E3EAEC", axis = "#5A7682", font = "JetBrains Mono", pad = { l: 32, r: 12, t: 16, b: 28 }, unit = "deal" }) {
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const slot = iw / values.length, bw = Math.min(22, slot * 0.56);
  const y = (v) => pad.t + ih - (v / max) * ih;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won by month">`;
  for (const t of ticks) s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/><text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end" font-family="${font}" font-size="11" fill="${axis}">${t}</text>`;
  values.forEach((v, i) => {
    const cx = pad.l + slot * i + slot / 2;
    const bh = (v / max) * ih;
    if (v > 0) {
      const r = 4, x0 = cx - bw / 2, y0 = y(v);
      s += `<path d="M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${y(0)} Z" fill="${color}"/>`;
    }
    s += `<rect x="${cx - slot / 2}" y="${pad.t}" width="${slot}" height="${ih}" fill="transparent"><title>${labels[i]} 2026: ${v} ${unit}${v === 1 ? "" : "s"} won</title></rect>`;
    s += `<text x="${cx}" y="${h - 8}" text-anchor="middle" font-family="${font}" font-size="11" fill="${axis}">${labels[i]}</text>`;
  });
  return s + "</svg>";
}

const ICONS = {
  dashboard: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  org: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/></svg>',
  contacts: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  deals: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  pipeline: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="8" rx="1"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  call: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg>',
  email: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
  note: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M16 13H8M16 17H8"/></svg>',
  auto: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  more: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
};

const NAV = [
  { key: "dashboard", label: "Dashboard" },
  { key: "org", label: "Organizations" },
  { key: "contacts", label: "Contacts" },
  { key: "deals", label: "Deals" },
  { key: "pipeline", label: "Pipeline" },
];
