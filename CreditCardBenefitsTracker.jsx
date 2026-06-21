import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  CreditCard, Plus, Check, X, ChevronDown, Copy,
  Sparkles, Trash2, Users, Pencil, ListChecks, LayoutGrid, Info,
  Wand2, AlertCircle, LogOut, PartyPopper,
} from "lucide-react";

/* ------------------------------------------------------------------ *
 * Credit Card Benefits Tracker — single-file React artifact
 * ------------------------------------------------------------------ */

/* ---------- tiny utils ---------- */
let _seq = 0;
const uid = () =>
  `${Date.now().toString(36)}${(_seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const money = (n) => {
  if (n == null || isNaN(n)) return "$0";
  const r = Math.round(n * 100) / 100;
  return (
    "$" +
    (Number.isInteger(r)
      ? r.toLocaleString()
      : r.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
  );
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const fmtDate = (d) =>
  d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function timeAgo(ts) {
  if (!ts) return "";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

/* ---------- cadence helpers ---------- */
function cadenceCount(c) {
  return { monthly: 12, quarterly: 4, semiannual: 2, annual: 1, perk: 0 }[c] ?? 0;
}
function cadenceLabel(c) {
  return (
    { monthly: "Monthly", quarterly: "Quarterly", semiannual: "Semi-annual", annual: "Annual", perk: "Perk" }[c] ||
    c
  );
}
function currentPeriodIndex(c, now) {
  const m = now.getMonth();
  if (c === "monthly") return m;
  if (c === "quarterly") return Math.floor(m / 3);
  if (c === "semiannual") return Math.floor(m / 6);
  return 0;
}
function renewLabel(card, now) {
  const y = now.getFullYear();
  if (card.reset === "anniversary") {
    if (!card.anniversaryDate) return "set date";
    const ann = new Date(card.anniversaryDate);
    const thisAnn = new Date(y, ann.getMonth(), ann.getDate());
    const next = now >= thisAnn ? new Date(y + 1, ann.getMonth(), ann.getDate()) : thisAnn;
    return fmtDate(next);
  }
  return `Jan 1, ${y + 1}`;
}
function periodLabel(card, c, i, now) {
  if (c === "monthly") return MONTHS[i];
  if (c === "quarterly") return "Q" + (i + 1);
  if (c === "semiannual") return i === 0 ? "H1" : "H2";
  if (c === "annual") return renewLabel(card, now);
  return "";
}
function cycleId(card, c, now) {
  if (c === "annual" && card.reset === "anniversary" && card.anniversaryDate) {
    const ann = new Date(card.anniversaryDate);
    const y = now.getFullYear();
    const thisAnn = new Date(y, ann.getMonth(), ann.getDate());
    const startYear = now >= thisAnn ? y : y - 1;
    return "cy" + startYear;
  }
  return "y" + now.getFullYear();
}
function buildPeriods(card, benefit, now, checks) {
  const count = cadenceCount(benefit.cadence);
  if (count === 0) return [];
  const cid = cycleId(card, benefit.cadence, now);
  const cur = currentPeriodIndex(benefit.cadence, now);
  const per = (benefit.value || 0) / count;
  const out = [];
  for (let i = 0; i < count; i++) {
    const key = `${card.id}|${benefit.id}|${cid}|${i}`;
    out.push({
      index: i,
      key,
      amount: per,
      label: periodLabel(card, benefit.cadence, i, now),
      isCurrent: i === cur,
      checked: !!checks[key],
      check: checks[key] || null,
    });
  }
  return out;
}
function periodContext(card, benefit, now) {
  const c = benefit.cadence;
  if (c === "monthly") return `${MONTHS[now.getMonth()]} • this month`;
  if (c === "quarterly") return `Q${Math.floor(now.getMonth() / 3) + 1} • this quarter`;
  if (c === "semiannual") return now.getMonth() < 6 ? "Jan–Jun • this half" : "Jul–Dec • this half";
  if (c === "annual") return `renews ${renewLabel(card, now)}`;
  return "";
}

/* ---------- card templates (verify amounts; card terms change) ---------- */
const TEMPLATES = [
  {
    key: "amex-biz-plat",
    name: "Amex Business Platinum",
    issuer: "American Express",
    accent: "#5b6b85",
    fee: 895,
    reset: "calendar",
    benefits: [
      { name: "Hotel Credit", value: 600, cadence: "semiannual", note: "$300 per half on prepaid hotels" },
      { name: "Indeed Credit", value: 360, cadence: "quarterly", note: "$90 per quarter on Indeed" },
      { name: "Hilton Credit", value: 200, cadence: "quarterly", note: "$50 per quarter on Hilton" },
      { name: "Wireless Credit", value: 120, cadence: "monthly", note: "$10/mo on U.S. wireless" },
      { name: "Airline Fee Credit", value: 200, cadence: "annual", note: "Select one qualifying airline" },
      { name: "CLEAR Plus", value: 209, cadence: "annual", note: "CLEAR Plus membership" },
      { name: "ChatGPT Business", value: 300, cadence: "annual", note: "OpenAI / ChatGPT Business" },
      { name: "Adobe Credit", value: 250, cadence: "annual", note: "Adobe subscriptions" },
      { name: "Dell Credit", value: 150, cadence: "annual", note: "Dell Technologies" },
      { name: "Global Entry / TSA PreCheck", value: 0, cadence: "perk", note: "Application fee credit" },
      { name: "Cell Phone Protection", value: 0, cadence: "perk", note: "Pay your bill with the card" },
    ],
  },
  {
    key: "amex-biz-gold",
    name: "Amex Business Gold",
    issuer: "American Express",
    accent: "#b08d4f",
    fee: 375,
    reset: "calendar",
    benefits: [
      { name: "FedEx / Grubhub / Office Supply", value: 240, cadence: "monthly", note: "$20/mo at select merchants" },
      { name: "Walmart+ Membership", value: 155, cadence: "monthly", note: "Monthly Walmart+ credit" },
      { name: "ChatGPT Business", value: 300, cadence: "annual", note: "OpenAI / ChatGPT Business" },
      { name: "Squarespace Credit", value: 150, cadence: "annual", note: "Squarespace purchases" },
      { name: "Cell Phone Protection", value: 0, cadence: "perk", note: "Pay your bill with the card" },
    ],
  },
  {
    key: "chase-ink-preferred",
    name: "Chase Ink Business Preferred",
    issuer: "Chase",
    accent: "#1f5fa8",
    fee: 95,
    reset: "anniversary",
    benefits: [
      { name: "Cell Phone Protection", value: 0, cadence: "perk", note: "Pay your bill with the card" },
      { name: "No Foreign Transaction Fees", value: 0, cadence: "perk", note: "Spend abroad fee-free" },
      { name: "Points Earner", value: 0, cadence: "perk", note: "No use-it-or-lose-it credits" },
    ],
  },
  {
    key: "chase-ink-premier",
    name: "Chase Ink Business Premier",
    issuer: "Chase",
    accent: "#0f3b66",
    fee: 195,
    reset: "anniversary",
    benefits: [
      { name: "5% Lyft", value: 0, cadence: "perk", note: "Through Sep 2027" },
      { name: "Cell Phone Protection", value: 0, cadence: "perk", note: "Pay your bill with the card" },
      { name: "No Foreign Transaction Fees", value: 0, cadence: "perk", note: "Spend abroad fee-free" },
    ],
  },
  {
    key: "capital-one-spark",
    name: "Capital One Spark Cash Plus",
    issuer: "Capital One",
    accent: "#b23a2e",
    fee: 150,
    reset: "anniversary",
    benefits: [
      { name: "Annual Fee Refund", value: 150, cadence: "annual", note: "Refunded if you spend $150k/yr" },
      { name: "5% Hotels & Cars", value: 0, cadence: "perk", note: "Via Capital One Travel" },
      { name: "No Foreign Transaction Fees", value: 0, cadence: "perk", note: "Spend abroad fee-free" },
    ],
  },
];

function instantiate(t, nameOverride) {
  return {
    id: uid(),
    name: nameOverride || t.name,
    issuer: t.issuer,
    accent: t.accent,
    fee: t.fee || 0,
    reset: t.reset || "calendar",
    anniversaryDate: t.anniversaryDate || null,
    benefits: (t.benefits || []).map((b) => ({
      id: uid(),
      name: b.name,
      value: b.value || 0,
      cadence: b.cadence,
      note: b.note || "",
      ai: !!b.ai,
    })),
  };
}
const seedCards = () => TEMPLATES.map((t) => instantiate(t));

/* ---------- storage (timeout-raced, try/catch, never blocks) ---------- */
const ST_TIMEOUT = 1500;
const KEY_ACTIVE = "cct_active_space";
const KEY_NAME = "cct_user_name";
const KEY_SPACE = (code) => `cct_space_${code}`;

function withTimeout(p, ms) {
  return Promise.race([
    Promise.resolve(p),
    new Promise((_, rej) => setTimeout(() => rej(new Error("storage timeout")), ms)),
  ]);
}
async function stGet(key, shared) {
  try {
    if (!(typeof window !== "undefined" && window.storage && window.storage.get)) return null;
    const raw = await withTimeout(window.storage.get(key, { shared }), ST_TIMEOUT);
    if (raw == null) return null;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return raw;
      }
    }
    // some bridges return { value }
    if (typeof raw === "object" && "value" in raw && Object.keys(raw).length <= 2) {
      const v = raw.value;
      if (typeof v === "string") {
        try {
          return JSON.parse(v);
        } catch {
          return v;
        }
      }
      return v;
    }
    return raw;
  } catch {
    return null;
  }
}
async function stSet(key, value, shared) {
  try {
    if (!(typeof window !== "undefined" && window.storage && window.storage.set)) return;
    await withTimeout(window.storage.set(key, JSON.stringify(value), { shared }), ST_TIMEOUT);
  } catch {
    /* ignore */
  }
}

/* ================================================================== *
 * Main component
 * ================================================================== */
export default function CreditCardBenefitsTracker() {
  const now = useMemo(() => new Date(), []);
  const [phase, setPhase] = useState("loading"); // loading | gate | app
  const [spaceCode, setSpaceCode] = useState(null);
  const [userName, setUserName] = useState("");
  const [cards, setCards] = useState(seedCards);
  const [checks, setChecks] = useState({});
  const hydrated = useRef(false);

  const [view, setView] = useState("todo"); // todo | cards
  const [expanded, setExpanded] = useState({}); // cardId -> bool
  const [modal, setModal] = useState(null); // null | 'add' | 'share' | {type:'edit', id}
  const [toast, setToast] = useState(null);

  /* ----- hydrate (background, bounded) ----- */
  useEffect(() => {
    let done = false;
    const safety = setTimeout(() => {
      if (!done) {
        hydrated.current = true;
        setPhase((p) => (p === "loading" ? "gate" : p));
      }
    }, 1700);

    (async () => {
      const [code, name] = await Promise.all([stGet(KEY_ACTIVE, false), stGet(KEY_NAME, false)]);
      if (name) setUserName(name);
      if (code) {
        const data = await stGet(KEY_SPACE(code), true);
        setSpaceCode(code);
        if (data && Array.isArray(data.cards)) {
          setCards(data.cards);
          setChecks(data.checks || {});
        } else {
          const seeded = seedCards();
          setCards(seeded);
          setChecks({});
          stSet(KEY_SPACE(code), { cards: seeded, checks: {} }, true);
        }
        done = true;
        hydrated.current = true;
        clearTimeout(safety);
        setPhase("app");
        return;
      }
      done = true;
      hydrated.current = true;
      clearTimeout(safety);
      setPhase("gate");
    })();

    return () => clearTimeout(safety);
  }, []);

  /* ----- persist space data (debounced) ----- */
  const saveRef = useRef(null);
  useEffect(() => {
    if (!hydrated.current || phase !== "app" || !spaceCode) return;
    clearTimeout(saveRef.current);
    saveRef.current = setTimeout(() => {
      stSet(KEY_SPACE(spaceCode), { cards, checks, updatedAt: Date.now() }, true);
    }, 350);
    return () => clearTimeout(saveRef.current);
  }, [cards, checks, spaceCode, phase]);

  const flash = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1900);
  };

  /* ----- space actions ----- */
  function createSpace(name) {
    const code = makeCode();
    const seeded = seedCards();
    setUserName(name || "You");
    stSet(KEY_NAME, name || "You", false);
    setSpaceCode(code);
    setCards(seeded);
    setChecks({});
    hydrated.current = true;
    stSet(KEY_ACTIVE, code, false);
    stSet(KEY_SPACE(code), { cards: seeded, checks: {} }, true);
    setPhase("app");
    setModal("share");
  }
  async function joinSpace(code, name) {
    const clean = (code || "").trim().toUpperCase();
    if (clean.length < 4) {
      flash("Enter a valid code");
      return;
    }
    setUserName(name || "You");
    stSet(KEY_NAME, name || "You", false);
    const data = await stGet(KEY_SPACE(clean), true);
    setSpaceCode(clean);
    if (data && Array.isArray(data.cards)) {
      setCards(data.cards);
      setChecks(data.checks || {});
    } else {
      const seeded = seedCards();
      setCards(seeded);
      setChecks({});
      stSet(KEY_SPACE(clean), { cards: seeded, checks: {} }, true);
    }
    hydrated.current = true;
    stSet(KEY_ACTIVE, clean, false);
    setPhase("app");
    flash("Joined " + clean);
  }
  function switchSpace() {
    setModal(null);
    setPhase("gate");
  }

  /* ----- check toggling ----- */
  function toggle(key) {
    setChecks((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = { by: userName || "You", at: Date.now() };
      return next;
    });
  }

  /* ----- card CRUD ----- */
  function addCards(newCards) {
    setCards((prev) => [...prev, ...newCards]);
  }
  function updateCard(card) {
    setCards((prev) => prev.map((c) => (c.id === card.id ? card : c)));
  }
  function deleteCard(id) {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setChecks((prev) => {
      const next = {};
      for (const k of Object.keys(prev)) if (!k.startsWith(id + "|")) next[k] = prev[k];
      return next;
    });
  }

  /* ----- stats ----- */
  const stats = useMemo(() => {
    let available = 0,
      captured = 0,
      potential = 0,
      fees = 0;
    for (const card of cards) {
      fees += card.fee || 0;
      for (const b of card.benefits) {
        if (b.cadence === "perk") continue;
        potential += b.value || 0;
        const periods = buildPeriods(card, b, now, checks);
        for (const p of periods) {
          if (p.checked) captured += p.amount;
          if (p.isCurrent && !p.checked) available += p.amount;
        }
      }
    }
    return { available, captured, potential, fees, net: captured - fees };
  }, [cards, checks, now]);

  /* ----- to-do items ----- */
  const todoData = useMemo(() => {
    const open = [];
    const done = [];
    for (const card of cards) {
      for (const b of card.benefits) {
        if (b.cadence === "perk") continue;
        const periods = buildPeriods(card, b, now, checks);
        const cur = periods.find((p) => p.isCurrent);
        if (!cur) continue;
        const item = {
          card,
          benefit: b,
          period: cur,
          context: periodContext(card, b, now),
        };
        if (cur.checked) done.push(item);
        else open.push(item);
      }
    }
    open.sort((a, b) => b.period.amount - a.period.amount);
    done.sort((a, b) => (b.period.check?.at || 0) - (a.period.check?.at || 0));
    return { open, done };
  }, [cards, checks, now]);

  /* ================= RENDER ================= */
  const bg = {
    minHeight: "100vh",
    background:
      "radial-gradient(1200px 600px at 50% -10%, #f3f4f6 0%, #e9eaee 38%, #dfe1e6 100%)",
  };

  if (phase === "loading") {
    return (
      <div style={bg} className="flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div
            className="flex items-center justify-center rounded-2xl"
            style={{
              width: 56,
              height: 56,
              background: "linear-gradient(145deg,#2a2d34,#0f1012)",
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            }}
          >
            <CreditCard size={26} color="#fff" />
          </div>
          <div className="text-gray-500 text-sm font-medium">Loading your benefits…</div>
        </div>
      </div>
    );
  }

  if (phase === "gate") {
    return (
      <div style={bg}>
        {renderGate()}
      </div>
    );
  }

  return (
    <div style={bg}>
      <div className="mx-auto" style={{ maxWidth: 720, paddingBottom: 48 }}>
        {/* header */}
        <div className="flex items-center justify-between px-4 pt-5 pb-2">
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center rounded-xl"
              style={{ width: 38, height: 38, background: "linear-gradient(145deg,#2a2d34,#0f1012)" }}
            >
              <CreditCard size={20} color="#fff" />
            </div>
            <div>
              <div className="font-semibold text-gray-900" style={{ fontSize: 17, lineHeight: 1.1 }}>
                Benefits
              </div>
              <div className="text-gray-500" style={{ fontSize: 12 }}>
                {userName ? userName + " · " : ""}
                {cards.length} card{cards.length === 1 ? "" : "s"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModal("share")}
              className="flex items-center gap-1 rounded-full font-medium text-gray-700"
              style={{ padding: "8px 12px", background: "rgba(255,255,255,0.8)", fontSize: 13, boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }}
            >
              <Users size={15} />
              {spaceCode}
            </button>
            <button
              onClick={() => openAdd()}
              className="flex items-center justify-center rounded-full text-white"
              style={{ width: 38, height: 38, background: "linear-gradient(145deg,#2a2d34,#0f1012)", boxShadow: "0 4px 14px rgba(0,0,0,0.2)" }}
              aria-label="Add card"
            >
              <Plus size={20} />
            </button>
          </div>
        </div>

        {/* hero */}
        <div className="px-4">{renderHero()}</div>

        {/* segmented */}
        <div className="px-4 pt-4">{renderSegmented()}</div>

        {/* content */}
        <div className="px-4 pt-3">{view === "todo" ? renderTodo() : renderAllCards()}</div>
      </div>

      {modal === "add" && renderAddModal()}
      {modal === "share" && renderShareModal()}
      {modal && modal.type === "edit" && renderEditModal()}

      {toast && (
        <div
          className="fixed left-0 right-0 flex justify-center"
          style={{ bottom: 24, zIndex: 60, pointerEvents: "none" }}
        >
          <div
            className="text-white rounded-full font-medium"
            style={{ padding: "10px 18px", background: "rgba(20,20,22,0.92)", fontSize: 13, boxShadow: "0 8px 24px rgba(0,0,0,0.3)" }}
          >
            {toast}
          </div>
        </div>
      )}
    </div>
  );

  /* ---------------- render helpers ---------------- */

  function renderGate() {
    return <SpaceGate onCreate={createSpace} onJoin={joinSpace} initialName={userName} current={spaceCode} />;
  }

  function renderHero() {
    const pct = stats.potential > 0 ? Math.min(100, (stats.captured / stats.potential) * 100) : 0;
    return (
      <div
        className="rounded-3xl text-white"
        style={{
          padding: 22,
          background: "linear-gradient(150deg,#33363d 0%,#23252b 50%,#111214 100%)",
          boxShadow: "0 18px 45px rgba(0,0,0,0.28)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -60,
            right: -40,
            width: 220,
            height: 220,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,0.08), rgba(255,255,255,0))",
            pointerEvents: "none",
          }}
        />
        <div style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, letterSpacing: 0.4, textTransform: "uppercase", fontWeight: 600 }}>
          Available to claim now
        </div>
        <div className="font-semibold" style={{ fontSize: 44, lineHeight: 1.05, marginTop: 4 }}>
          {money(stats.available)}
        </div>

        {/* progress */}
        <div style={{ marginTop: 16 }}>
          <div className="flex justify-between" style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", marginBottom: 6 }}>
            <span>{money(stats.captured)} captured</span>
            <span>{money(stats.potential)} potential</span>
          </div>
          <div style={{ height: 8, borderRadius: 999, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
            <div
              style={{
                width: pct + "%",
                height: "100%",
                borderRadius: 999,
                background: "linear-gradient(90deg,#9fb4d8,#cfe0ff)",
                transition: "width .4s ease",
              }}
            />
          </div>
        </div>

        {/* stat grid */}
        <div className="flex" style={{ marginTop: 18, gap: 10 }}>
          {[
            { l: "Captured", v: money(stats.captured) },
            { l: "Annual fees", v: money(stats.fees) },
            { l: "Net", v: (stats.net >= 0 ? "+" : "−") + money(Math.abs(stats.net)), pos: stats.net >= 0 },
          ].map((s, i) => (
            <div
              key={i}
              className="flex-1 rounded-2xl"
              style={{ padding: "10px 12px", background: "rgba(255,255,255,0.07)" }}
            >
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)" }}>{s.l}</div>
              <div
                className="font-semibold"
                style={{ fontSize: 16, marginTop: 2, color: s.pos === false ? "#f3a6a0" : s.pos ? "#a8e0b8" : "#fff" }}
              >
                {s.v}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function renderSegmented() {
    const Tab = ({ id, icon, label }) => {
      const active = view === id;
      return (
        <button
          onClick={() => setView(id)}
          className="flex-1 flex items-center justify-center gap-2 rounded-full font-medium"
          style={{
            padding: "9px 0",
            fontSize: 14,
            color: active ? "#111" : "#6b7280",
            background: active ? "#fff" : "transparent",
            boxShadow: active ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
            transition: "all .18s",
          }}
        >
          {icon}
          {label}
        </button>
      );
    };
    return (
      <div className="flex rounded-full" style={{ padding: 4, background: "rgba(0,0,0,0.06)", gap: 4 }}>
        <Tab id="todo" icon={<ListChecks size={16} />} label="To-Do" />
        <Tab id="cards" icon={<LayoutGrid size={16} />} label="All Cards" />
      </div>
    );
  }

  function renderTodo() {
    const { open, done } = todoData;
    return (
      <div>
        {open.length === 0 && done.length === 0 && (
          <EmptyState
            icon={<PartyPopper size={28} color="#9aa1ad" />}
            title="Nothing to claim right now"
            sub="Add a card with recurring credits to start tracking."
          />
        )}

        {open.length > 0 && (
          <div className="rounded-2xl" style={{ background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.07)", overflow: "hidden" }}>
            {open.map((it, idx) => (
              <TodoRow
                key={it.period.key}
                item={it}
                last={idx === open.length - 1}
                onToggle={() => toggle(it.period.key)}
              />
            ))}
          </div>
        )}

        {open.length > 0 && (
          <div className="flex items-center justify-between" style={{ marginTop: 10, marginBottom: 6, padding: "0 4px" }}>
            <span className="text-gray-500" style={{ fontSize: 12.5 }}>
              {open.length} to claim · {money(open.reduce((s, i) => s + i.period.amount, 0))}
            </span>
          </div>
        )}

        {done.length > 0 && (
          <div style={{ marginTop: open.length ? 14 : 0 }}>
            <div className="flex items-center gap-2 text-gray-500" style={{ padding: "0 4px 8px", fontSize: 12.5, fontWeight: 600 }}>
              <Check size={14} /> Done this period · {done.length}
            </div>
            <div className="rounded-2xl" style={{ background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.07)", overflow: "hidden" }}>
              {done.map((it, idx) => (
                <TodoRow
                  key={it.period.key}
                  item={it}
                  done
                  last={idx === done.length - 1}
                  onToggle={() => toggle(it.period.key)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderAllCards() {
    if (cards.length === 0)
      return (
        <EmptyState
          icon={<CreditCard size={28} color="#9aa1ad" />}
          title="No cards yet"
          sub="Tap + to add from a template or build a custom card."
        />
      );
    return (
      <div className="flex flex-col" style={{ gap: 12 }}>
        {cards.map((card) => (
          <CardRow
            key={card.id}
            card={card}
            now={now}
            checks={checks}
            open={!!expanded[card.id]}
            onToggleOpen={() => setExpanded((e) => ({ ...e, [card.id]: !e[card.id] }))}
            onToggleCheck={toggle}
            onEdit={() => setModal({ type: "edit", id: card.id })}
          />
        ))}
      </div>
    );
  }

  /* ----- modals ----- */
  function openAdd() {
    setModal("add");
  }

  function renderAddModal() {
    return (
      <AddCardModal
        existing={cards}
        onClose={() => setModal(null)}
        onAdd={(newCards) => {
          addCards(newCards);
          setModal(null);
          setView("cards");
          flash(newCards.length > 1 ? `${newCards.length} cards added` : "Card added");
        }}
      />
    );
  }

  function renderEditModal() {
    const card = cards.find((c) => c.id === modal.id);
    if (!card) return null;
    return (
      <CardFormModal
        title="Edit card"
        initial={card}
        onClose={() => setModal(null)}
        onSave={(c) => {
          updateCard(c);
          setModal(null);
          flash("Saved");
        }}
        onDelete={() => {
          deleteCard(card.id);
          setModal(null);
          flash("Card deleted");
        }}
      />
    );
  }

  function renderShareModal() {
    return (
      <SharePanel
        code={spaceCode}
        name={userName}
        onClose={() => setModal(null)}
        onName={(n) => {
          setUserName(n);
          stSet(KEY_NAME, n, false);
        }}
        onCopy={() => flash("Code copied")}
        onSwitch={switchSpace}
      />
    );
  }
}

/* ================================================================== *
 * Presentational components (defined outside to preserve input focus)
 * ================================================================== */

function EmptyState({ icon, title, sub }) {
  return (
    <div
      className="rounded-2xl flex flex-col items-center text-center"
      style={{ background: "#fff", padding: "40px 24px", boxShadow: "0 1px 3px rgba(0,0,0,0.07)" }}
    >
      <div className="flex items-center justify-center rounded-2xl" style={{ width: 56, height: 56, background: "#f1f2f4", marginBottom: 14 }}>
        {icon}
      </div>
      <div className="font-semibold text-gray-800" style={{ fontSize: 15 }}>{title}</div>
      <div className="text-gray-500" style={{ fontSize: 13, marginTop: 4, maxWidth: 280 }}>{sub}</div>
    </div>
  );
}

function CheckCircle({ checked, accent, onClick, size = 26 }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        border: checked ? "none" : "2px solid #d4d6db",
        background: checked ? accent : "transparent",
        transition: "all .15s",
      }}
      aria-label={checked ? "Uncheck" : "Check"}
    >
      {checked && <Check size={Math.round(size * 0.58)} color="#fff" strokeWidth={3} />}
    </button>
  );
}

function TodoRow({ item, onToggle, done, last }) {
  const { card, benefit, period, context } = item;
  return (
    <div
      className="flex items-center"
      style={{
        padding: "13px 14px",
        gap: 13,
        borderBottom: last ? "none" : "1px solid #f0f1f3",
      }}
    >
      <CheckCircle checked={!!done} accent={card.accent} onClick={onToggle} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          className="font-medium"
          style={{ fontSize: 14.5, color: done ? "#9aa1ad" : "#111", textDecoration: done ? "line-through" : "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
        >
          {benefit.name}
        </div>
        <div className="flex items-center" style={{ gap: 6, marginTop: 2 }}>
          <span
            className="rounded-full"
            style={{ width: 7, height: 7, background: card.accent, flexShrink: 0 }}
          />
          <span className="text-gray-500" style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {card.name} · {context}
            {benefit.ai && " · verify"}
          </span>
        </div>
        {done && period.check && (
          <div className="text-gray-400" style={{ fontSize: 11.5, marginTop: 2 }}>
            {period.check.by} · {timeAgo(period.check.at)}
          </div>
        )}
      </div>
      <div className="font-semibold" style={{ fontSize: 14.5, color: done ? "#b3b8c0" : "#111", flexShrink: 0 }}>
        {money(period.amount)}
      </div>
    </div>
  );
}

function CardRow({ card, now, checks, open, onToggleOpen, onToggleCheck, onEdit }) {
  const nonPerk = card.benefits.filter((b) => b.cadence !== "perk");
  const perks = card.benefits.filter((b) => b.cadence === "perk");

  let available = 0;
  for (const b of nonPerk) {
    const periods = buildPeriods(card, b, now, checks);
    const cur = periods.find((p) => p.isCurrent);
    if (cur && !cur.checked) available += cur.amount;
  }
  const needsDate = card.reset === "anniversary" && !card.anniversaryDate;

  return (
    <div className="rounded-2xl" style={{ background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.07)", overflow: "hidden" }}>
      {/* header */}
      <div className="flex items-center" style={{ padding: "14px", gap: 12, cursor: "pointer" }} onClick={onToggleOpen}>
        <div
          className="rounded-xl"
          style={{ width: 8, alignSelf: "stretch", minHeight: 38, background: card.accent, flexShrink: 0 }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="font-semibold text-gray-900" style={{ fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {card.name}
          </div>
          <div className="text-gray-500" style={{ fontSize: 12, marginTop: 1 }}>
            {card.issuer} · {money(card.fee)}/yr ·{" "}
            {card.reset === "calendar" ? "Calendar year" : "Anniversary"}
          </div>
        </div>
        {available > 0 && (
          <div
            className="rounded-full font-semibold"
            style={{ padding: "4px 10px", fontSize: 12.5, color: card.accent, background: hexA(card.accent, 0.12) }}
          >
            {money(available)}
          </div>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className="flex items-center justify-center rounded-full text-gray-400"
          style={{ width: 30, height: 30 }}
          aria-label="Edit"
        >
          <Pencil size={15} />
        </button>
        <ChevronDown
          size={18}
          color="#b3b8c0"
          style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .2s", flexShrink: 0 }}
        />
      </div>

      {/* expanded grid */}
      {open && (
        <div style={{ padding: "2px 14px 16px", borderTop: "1px solid #f0f1f3" }}>
          {needsDate && (
            <div
              className="flex items-center gap-2 rounded-xl"
              style={{ margin: "12px 0 4px", padding: "9px 12px", background: "#fff7ed", color: "#b45309", fontSize: 12.5 }}
            >
              <AlertCircle size={15} /> Set a reset date so annual credits track correctly.
            </div>
          )}
          {nonPerk.map((b) => {
            const periods = buildPeriods(card, b, now, checks);
            const used = periods.filter((p) => p.checked).length;
            const per = (b.value || 0) / cadenceCount(b.cadence);
            return (
              <div key={b.id} style={{ paddingTop: 14 }}>
                <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="font-medium text-gray-800" style={{ fontSize: 13.5 }}>
                      {b.name}{" "}
                      {b.ai && (
                        <span style={{ fontSize: 10.5, color: "#9333ea", fontWeight: 600 }}>· verify</span>
                      )}
                    </div>
                    <div className="text-gray-400" style={{ fontSize: 11.5 }}>
                      {cadenceLabel(b.cadence)} · {money(per)}
                      {b.cadence === "monthly" ? "/mo" : b.cadence === "quarterly" ? "/qtr" : b.cadence === "semiannual" ? "/half" : ""}
                      {b.cadence === "annual" && card.anniversaryDate ? ` · renews ${renewLabel(card, now)}` : ""}
                    </div>
                  </div>
                  <div className="text-gray-500 font-medium" style={{ fontSize: 12, flexShrink: 0 }}>
                    {used}/{periods.length}
                  </div>
                </div>
                <div className="flex" style={{ gap: 7, flexWrap: "wrap" }}>
                  {periods.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => onToggleCheck(p.key)}
                      className="flex flex-col items-center justify-center rounded-xl"
                      title={p.label}
                      style={{
                        width: b.cadence === "monthly" ? 46 : b.cadence === "quarterly" ? 60 : b.cadence === "semiannual" ? 92 : 120,
                        height: 44,
                        background: p.checked ? card.accent : "#f3f4f6",
                        border: p.isCurrent && !p.checked ? `2px solid ${card.accent}` : "2px solid transparent",
                        transition: "all .15s",
                      }}
                    >
                      <span style={{ fontSize: 11, fontWeight: 600, color: p.checked ? "#fff" : p.isCurrent ? card.accent : "#9aa1ad" }}>
                        {p.label}
                      </span>
                      {p.checked && <Check size={13} color="#fff" strokeWidth={3} />}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          {perks.length > 0 && (
            <div style={{ paddingTop: 16 }}>
              <div className="text-gray-400" style={{ fontSize: 11.5, fontWeight: 600, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.3 }}>
                Perks
              </div>
              <div className="flex flex-col" style={{ gap: 8 }}>
                {perks.map((p) => (
                  <div key={p.id} className="flex items-start gap-2">
                    <Info size={14} color="#9aa1ad" style={{ marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <span className="text-gray-700" style={{ fontSize: 13 }}>{p.name}</span>
                      {p.note && <span className="text-gray-400" style={{ fontSize: 12.5 }}> · {p.note}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ----- Space gate ----- */
function SpaceGate({ onCreate, onJoin, initialName, current }) {
  const [name, setName] = useState(initialName || "");
  const [code, setCode] = useState("");
  return (
    <div className="mx-auto flex flex-col" style={{ maxWidth: 440, padding: "0 20px", minHeight: "100vh", justifyContent: "center" }}>
      <div className="flex flex-col items-center" style={{ marginBottom: 22 }}>
        <div
          className="flex items-center justify-center rounded-2xl"
          style={{ width: 60, height: 60, background: "linear-gradient(145deg,#2a2d34,#0f1012)", boxShadow: "0 12px 30px rgba(0,0,0,0.25)", marginBottom: 14 }}
        >
          <CreditCard size={28} color="#fff" />
        </div>
        <div className="font-semibold text-gray-900" style={{ fontSize: 22 }}>Benefits Tracker</div>
        <div className="text-gray-500 text-center" style={{ fontSize: 13.5, marginTop: 4 }}>
          Track every recurring card credit you and your partner can claim.
        </div>
      </div>

      <div className="rounded-3xl" style={{ background: "#fff", padding: 20, boxShadow: "0 8px 30px rgba(0,0,0,0.1)" }}>
        <label className="text-gray-600 font-medium" style={{ fontSize: 12.5 }}>Your name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Sam"
          className="w-full rounded-xl"
          style={{ marginTop: 6, padding: "11px 13px", background: "#f3f4f6", fontSize: 14, border: "none", outline: "none" }}
        />

        <button
          onClick={() => onCreate(name)}
          className="w-full rounded-xl text-white font-semibold flex items-center justify-center gap-2"
          style={{ marginTop: 16, padding: "13px", background: "linear-gradient(145deg,#2a2d34,#0f1012)", fontSize: 15 }}
        >
          <Sparkles size={17} /> Create a new space
        </button>

        <div className="flex items-center" style={{ margin: "16px 0", gap: 10 }}>
          <div style={{ flex: 1, height: 1, background: "#eceef1" }} />
          <span className="text-gray-400" style={{ fontSize: 12 }}>or join your partner</span>
          <div style={{ flex: 1, height: 1, background: "#eceef1" }} />
        </div>

        <div className="flex" style={{ gap: 8 }}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="SPACE CODE"
            className="flex-1 rounded-xl font-semibold"
            style={{ padding: "11px 13px", background: "#f3f4f6", fontSize: 14, border: "none", outline: "none", letterSpacing: 2 }}
            maxLength={8}
          />
          <button
            onClick={() => onJoin(code, name)}
            className="rounded-xl font-semibold text-gray-800"
            style={{ padding: "0 18px", background: "#e9eaee", fontSize: 14 }}
          >
            Join
          </button>
        </div>
        {current && (
          <div className="text-gray-400 text-center" style={{ fontSize: 12, marginTop: 14 }}>
            Currently in space {current}
          </div>
        )}
      </div>
      <div className="text-gray-400 text-center" style={{ fontSize: 11.5, marginTop: 16, lineHeight: 1.5 }}>
        Everyone in the same space shares cards & check-offs. Amounts are estimates —
        verify with your issuer.
      </div>
    </div>
  );
}

/* ----- Share panel ----- */
function SharePanel({ code, name, onClose, onName, onCopy, onSwitch }) {
  const [n, setN] = useState(name || "");
  function copy() {
    try {
      navigator.clipboard?.writeText(code);
    } catch {}
    onCopy();
  }
  return (
    <Sheet onClose={onClose} title="Share this space">
      <div className="text-gray-500" style={{ fontSize: 13.5, marginBottom: 14 }}>
        Your partner enters this code to sync the same cards and check-offs.
      </div>
      <div
        className="rounded-2xl flex flex-col items-center"
        style={{ background: "#f3f4f6", padding: "22px 16px", marginBottom: 14 }}
      >
        <div className="text-gray-400" style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: 0.4, textTransform: "uppercase" }}>
          Space code
        </div>
        <div className="font-semibold text-gray-900" style={{ fontSize: 36, letterSpacing: 6, marginTop: 4 }}>
          {code}
        </div>
        <button
          onClick={copy}
          className="flex items-center gap-2 rounded-full text-white font-medium"
          style={{ marginTop: 14, padding: "9px 18px", background: "linear-gradient(145deg,#2a2d34,#0f1012)", fontSize: 13.5 }}
        >
          <Copy size={15} /> Copy code
        </button>
      </div>

      <label className="text-gray-600 font-medium" style={{ fontSize: 12.5 }}>Your name</label>
      <div className="flex" style={{ gap: 8, marginTop: 6, marginBottom: 18 }}>
        <input
          value={n}
          onChange={(e) => setN(e.target.value)}
          onBlur={() => onName(n || "You")}
          className="flex-1 rounded-xl"
          style={{ padding: "11px 13px", background: "#f3f4f6", fontSize: 14, border: "none", outline: "none" }}
        />
      </div>

      <button
        onClick={onSwitch}
        className="w-full flex items-center justify-center gap-2 rounded-xl font-medium text-gray-700"
        style={{ padding: "12px", background: "#f3f4f6", fontSize: 14 }}
      >
        <LogOut size={16} /> Switch / create another space
      </button>
    </Sheet>
  );
}

/* ----- Add card modal (templates / quantity / custom) ----- */
function AddCardModal({ existing, onClose, onAdd }) {
  const [tplKey, setTplKey] = useState(TEMPLATES[0].key);
  const [qty, setQty] = useState(1);

  function addTemplate() {
    const t = TEMPLATES.find((x) => x.key === tplKey);
    if (!t) return;
    const base = t.name;
    const priorCount = existing.filter((c) => c.name === base || c.name.startsWith(base + " #")).length;
    const willHaveMultiple = priorCount + qty > 1;
    const out = [];
    for (let i = 0; i < qty; i++) {
      const num = priorCount + i + 1;
      const nm = willHaveMultiple ? `${base} #${num}` : base;
      out.push(instantiate(t, nm));
    }
    onAdd(out);
  }

  return (
    <Sheet onClose={onClose} title="Add a card">
      <div className="text-gray-500" style={{ fontSize: 13, marginBottom: 14 }}>
        Pick a template and quantity, or build a fully custom card.
      </div>

      <div className="flex flex-col" style={{ gap: 8 }}>
        {TEMPLATES.map((t) => {
          const sel = t.key === tplKey;
          return (
            <button
              key={t.key}
              onClick={() => setTplKey(t.key)}
              className="flex items-center rounded-2xl text-left"
              style={{
                padding: "12px 13px",
                gap: 12,
                background: sel ? hexA(t.accent, 0.08) : "#f6f7f8",
                border: sel ? `2px solid ${t.accent}` : "2px solid transparent",
              }}
            >
              <div className="rounded-lg" style={{ width: 8, height: 36, background: t.accent, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="font-semibold text-gray-900" style={{ fontSize: 14 }}>{t.name}</div>
                <div className="text-gray-500" style={{ fontSize: 12 }}>
                  {money(t.fee)}/yr · {t.benefits.filter((b) => b.cadence !== "perk").length} credits
                </div>
              </div>
              {sel && <Check size={18} color={t.accent} />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between" style={{ marginTop: 16 }}>
        <span className="text-gray-700 font-medium" style={{ fontSize: 14 }}>How many?</span>
        <div className="flex items-center" style={{ gap: 12 }}>
          <Stepper value={qty} setValue={setQty} min={1} max={10} />
        </div>
      </div>

      <button
        onClick={addTemplate}
        className="w-full rounded-xl text-white font-semibold"
        style={{ marginTop: 18, padding: "13px", background: "linear-gradient(145deg,#2a2d34,#0f1012)", fontSize: 15 }}
      >
        Add {qty > 1 ? `${qty} cards` : "card"}
      </button>

      <CustomLauncher onAdd={onAdd} existing={existing} />
    </Sheet>
  );
}

function CustomLauncher({ onAdd }) {
  const [openForm, setOpenForm] = useState(false);
  if (openForm) {
    return (
      <CardFormModal
        title="Custom card"
        initial={blankCard()}
        showResearch
        onClose={() => setOpenForm(false)}
        onSave={(c) => {
          onAdd([c]);
        }}
      />
    );
  }
  return (
    <button
      onClick={() => setOpenForm(true)}
      className="w-full flex items-center justify-center gap-2 rounded-xl font-medium text-gray-700"
      style={{ marginTop: 10, padding: "12px", background: "#f3f4f6", fontSize: 14 }}
    >
      <Plus size={16} /> Build a custom card
    </button>
  );
}

function blankCard() {
  return {
    id: uid(),
    name: "",
    issuer: "",
    accent: "#5b6b85",
    fee: 0,
    reset: "calendar",
    anniversaryDate: null,
    benefits: [],
  };
}

const ACCENTS = ["#5b6b85", "#b08d4f", "#1f5fa8", "#0f3b66", "#b23a2e", "#2f8f6b", "#7a3ea8", "#c2683a"];

/* ----- Card form (custom add + edit) ----- */
function CardFormModal({ title, initial, onClose, onSave, onDelete, showResearch }) {
  const [c, setC] = useState(() => ({
    ...initial,
    benefits: initial.benefits.map((b) => ({ ...b })),
  }));
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  const set = (patch) => setC((p) => ({ ...p, ...patch }));
  const setBenefit = (id, patch) =>
    setC((p) => ({ ...p, benefits: p.benefits.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  const addBenefit = () =>
    setC((p) => ({ ...p, benefits: [...p.benefits, { id: uid(), name: "", value: 0, cadence: "monthly", note: "", ai: false }] }));
  const removeBenefit = (id) => setC((p) => ({ ...p, benefits: p.benefits.filter((b) => b.id !== id) }));

  async function research() {
    if (!c.name.trim()) {
      setAiError("Enter the card name first");
      return;
    }
    setAiError(null);
    setAiLoading(true);
    try {
      const prompt =
        `You are a credit card benefits expert. For the credit card named "${c.name.trim()}", ` +
        `return ONLY a JSON array of its recurring statement credits and notable benefits. ` +
        `Each item: {"name": string, "value": number (annual USD value, 0 for non-dollar perks), ` +
        `"cadence": one of "monthly"|"quarterly"|"semiannual"|"annual"|"perk", "note": short string}. ` +
        `Use "perk" for benefits that are not a recurring dollar credit. ` +
        `Return only the raw JSON array with no markdown, no commentary.`;
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      const text = (data?.content?.[0]?.text || "").trim();
      const match = text.match(/\[[\s\S]*\]/);
      if (!match) throw new Error("no json");
      const arr = JSON.parse(match[0]);
      const cleaned = arr
        .filter((b) => b && b.name)
        .map((b) => ({
          id: uid(),
          name: String(b.name),
          value: Number(b.value) || 0,
          cadence: ["monthly", "quarterly", "semiannual", "annual", "perk"].includes(b.cadence) ? b.cadence : "annual",
          note: b.note ? String(b.note) : "",
          ai: true,
        }));
      if (cleaned.length === 0) throw new Error("empty");
      setC((p) => ({ ...p, benefits: [...p.benefits, ...cleaned] }));
    } catch (e) {
      setAiError("Couldn't fetch benefits — try again or add them manually.");
    } finally {
      setAiLoading(false);
    }
  }

  function save() {
    const clean = {
      ...c,
      name: c.name.trim() || "Untitled card",
      fee: Number(c.fee) || 0,
      anniversaryDate: c.reset === "anniversary" ? c.anniversaryDate || null : null,
      benefits: c.benefits.map((b) => ({ ...b, value: Number(b.value) || 0 })),
    };
    onSave(clean);
  }

  return (
    <Sheet onClose={onClose} title={title}>
      {/* basics */}
      <Field label="Card name">
        <input
          value={c.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="e.g. Amex Gold"
          className="w-full rounded-xl"
          style={inputStyle}
        />
      </Field>

      <div className="flex" style={{ gap: 10 }}>
        <Field label="Issuer" flex>
          <input value={c.issuer} onChange={(e) => set({ issuer: e.target.value })} placeholder="e.g. Amex" className="w-full rounded-xl" style={inputStyle} />
        </Field>
        <Field label="Annual fee" flex>
          <input
            type="number"
            value={c.fee}
            onChange={(e) => set({ fee: e.target.value })}
            className="w-full rounded-xl"
            style={inputStyle}
          />
        </Field>
      </div>

      <Field label="Accent color">
        <div className="flex" style={{ gap: 8, flexWrap: "wrap" }}>
          {ACCENTS.map((a) => (
            <button
              key={a}
              onClick={() => set({ accent: a })}
              className="rounded-full"
              style={{
                width: 30,
                height: 30,
                background: a,
                border: c.accent === a ? "3px solid #111" : "3px solid transparent",
                boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
              }}
              aria-label="color"
            />
          ))}
        </div>
      </Field>

      <Field label="Resets on">
        <div className="flex rounded-xl" style={{ background: "#f3f4f6", padding: 4, gap: 4 }}>
          {[
            { id: "calendar", label: "Calendar year" },
            { id: "anniversary", label: "Card anniversary" },
          ].map((o) => (
            <button
              key={o.id}
              onClick={() => set({ reset: o.id })}
              className="flex-1 rounded-lg font-medium"
              style={{
                padding: "8px 0",
                fontSize: 13,
                background: c.reset === o.id ? "#fff" : "transparent",
                color: c.reset === o.id ? "#111" : "#6b7280",
                boxShadow: c.reset === o.id ? "0 1px 2px rgba(0,0,0,0.1)" : "none",
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
        {c.reset === "anniversary" && (
          <input
            type="date"
            value={c.anniversaryDate ? c.anniversaryDate.slice(0, 10) : ""}
            onChange={(e) => set({ anniversaryDate: e.target.value ? new Date(e.target.value).toISOString() : null })}
            className="w-full rounded-xl"
            style={{ ...inputStyle, marginTop: 8 }}
          />
        )}
      </Field>

      {/* AI research */}
      {showResearch && (
        <div style={{ marginBottom: 6 }}>
          <button
            onClick={research}
            disabled={aiLoading}
            className="w-full flex items-center justify-center gap-2 rounded-xl font-medium"
            style={{
              padding: "11px",
              fontSize: 13.5,
              color: "#7c3aed",
              background: "#f5f0ff",
              opacity: aiLoading ? 0.7 : 1,
            }}
          >
            <Wand2 size={16} />
            {aiLoading ? "Researching benefits…" : "Research benefits with AI"}
          </button>
          {aiError && (
            <div className="flex items-center gap-1 text-red-500" style={{ fontSize: 12, marginTop: 6 }}>
              <AlertCircle size={13} /> {aiError}
            </div>
          )}
          <div className="text-gray-400" style={{ fontSize: 11.5, marginTop: 6 }}>
            AI results are marked “verify” — confirm amounts with your issuer.
          </div>
        </div>
      )}

      {/* benefits */}
      <div className="flex items-center justify-between" style={{ marginTop: 14, marginBottom: 8 }}>
        <span className="font-semibold text-gray-800" style={{ fontSize: 14 }}>Benefits</span>
        <button onClick={addBenefit} className="flex items-center gap-1 text-gray-600" style={{ fontSize: 13, fontWeight: 500 }}>
          <Plus size={15} /> Add
        </button>
      </div>

      {c.benefits.length === 0 && (
        <div className="text-gray-400 rounded-xl" style={{ fontSize: 13, padding: "14px", background: "#f6f7f8", textAlign: "center" }}>
          No benefits yet. Add credits & perks above.
        </div>
      )}

      <div className="flex flex-col" style={{ gap: 10 }}>
        {c.benefits.map((b) => (
          <div key={b.id} className="rounded-2xl" style={{ background: "#f6f7f8", padding: 11 }}>
            <div className="flex items-center" style={{ gap: 8 }}>
              <input
                value={b.name}
                onChange={(e) => setBenefit(b.id, { name: e.target.value })}
                placeholder="Benefit name"
                className="flex-1 rounded-lg"
                style={{ ...inputStyle, background: "#fff", padding: "9px 11px" }}
              />
              <button onClick={() => removeBenefit(b.id)} className="flex items-center justify-center text-gray-400" style={{ width: 28, height: 28, flexShrink: 0 }}>
                <Trash2 size={15} />
              </button>
            </div>
            <div className="flex" style={{ gap: 8, marginTop: 8 }}>
              <select
                value={b.cadence}
                onChange={(e) => setBenefit(b.id, { cadence: e.target.value })}
                className="rounded-lg"
                style={{ ...inputStyle, background: "#fff", padding: "9px 10px", flex: 1 }}
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="semiannual">Semi-annual</option>
                <option value="annual">Annual</option>
                <option value="perk">Perk (info)</option>
              </select>
              {b.cadence !== "perk" && (
                <div className="flex items-center rounded-lg" style={{ background: "#fff", padding: "0 10px", width: 110 }}>
                  <span className="text-gray-400" style={{ fontSize: 14 }}>$</span>
                  <input
                    type="number"
                    value={b.value}
                    onChange={(e) => setBenefit(b.id, { value: e.target.value })}
                    placeholder="0"
                    className="w-full"
                    style={{ border: "none", outline: "none", background: "transparent", fontSize: 14, padding: "9px 4px" }}
                  />
                  <span className="text-gray-400" style={{ fontSize: 11 }}>/yr</span>
                </div>
              )}
            </div>
            <input
              value={b.note}
              onChange={(e) => setBenefit(b.id, { note: e.target.value })}
              placeholder="Note (optional)"
              className="w-full rounded-lg"
              style={{ ...inputStyle, background: "#fff", padding: "8px 11px", marginTop: 8, fontSize: 13 }}
            />
            {b.ai && (
              <div style={{ fontSize: 11, color: "#9333ea", fontWeight: 600, marginTop: 6 }}>AI · verify</div>
            )}
          </div>
        ))}
      </div>

      {/* actions */}
      <button
        onClick={save}
        className="w-full rounded-xl text-white font-semibold"
        style={{ marginTop: 18, padding: "13px", background: "linear-gradient(145deg,#2a2d34,#0f1012)", fontSize: 15 }}
      >
        Save card
      </button>
      {onDelete && (
        <button
          onClick={onDelete}
          className="w-full flex items-center justify-center gap-2 rounded-xl font-medium text-red-500"
          style={{ marginTop: 10, padding: "12px", background: "#fef2f2", fontSize: 14 }}
        >
          <Trash2 size={16} /> Delete card
        </button>
      )}
    </Sheet>
  );
}

/* ----- small form bits ----- */
const inputStyle = {
  padding: "11px 13px",
  background: "#f3f4f6",
  fontSize: 14,
  border: "none",
  outline: "none",
  color: "#111",
};
function Field({ label, children, flex }) {
  return (
    <div style={{ marginBottom: 14, flex: flex ? 1 : undefined, minWidth: 0 }}>
      <label className="text-gray-600 font-medium" style={{ fontSize: 12.5, display: "block", marginBottom: 6 }}>
        {label}
      </label>
      {children}
    </div>
  );
}
function Stepper({ value, setValue, min = 1, max = 10 }) {
  return (
    <div className="flex items-center rounded-full" style={{ background: "#f3f4f6", gap: 2 }}>
      <button
        onClick={() => setValue(Math.max(min, value - 1))}
        className="flex items-center justify-center rounded-full text-gray-700 font-semibold"
        style={{ width: 34, height: 34, fontSize: 18 }}
      >
        −
      </button>
      <span className="font-semibold text-gray-900" style={{ width: 28, textAlign: "center", fontSize: 15 }}>
        {value}
      </span>
      <button
        onClick={() => setValue(Math.min(max, value + 1))}
        className="flex items-center justify-center rounded-full text-gray-700 font-semibold"
        style={{ width: 34, height: 34, fontSize: 18 }}
      >
        +
      </button>
    </div>
  );
}

/* ----- bottom sheet / modal shell ----- */
function Sheet({ title, children, onClose }) {
  return (
    <div
      className="fixed inset-0 flex justify-center"
      style={{ background: "rgba(0,0,0,0.42)", zIndex: 50, alignItems: "flex-end", padding: 0 }}
      onClick={onClose}
    >
      <div
        className="w-full"
        style={{
          maxWidth: 560,
          background: "#fff",
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          maxHeight: "92vh",
          overflowY: "auto",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.25)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between"
          style={{ padding: "16px 18px 12px", position: "sticky", top: 0, background: "#fff", zIndex: 2 }}
        >
          <div className="font-semibold text-gray-900" style={{ fontSize: 17 }}>{title}</div>
          <button onClick={onClose} className="flex items-center justify-center rounded-full text-gray-500" style={{ width: 32, height: 32, background: "#f3f4f6" }}>
            <X size={17} />
          </button>
        </div>
        <div style={{ padding: "0 18px 26px" }}>{children}</div>
      </div>
    </div>
  );
}

/* ----- color helper ----- */
function hexA(hex, a) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
