(async () => {
  const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTW8lWeNmtIAfPtzFrzTsNxHrFcjFVyoMx4sqCB0x62Da94R9lafkEO63ljjc6cQrvnv16zXxh0OPQR/pub?gid=950716992&single=true&output=csv";

  const res = await fetch(CSV_URL, { cache: "no-store" });
  const text = await res.text();
  const rows = text.trim().split(/\r?\n/).map(r => r.split(","));
  const data = rows.slice(1); // skip header

  const TZ = "America/Toronto";
  const q = new URLSearchParams(location.search);

  // --- Simulator controls (via URL params) ---
  const simDate = q.get("simDate");    // e.g. 2025-11-01
  const simHour = q.get("simHour");    // e.g. 21
  const forceTomorrow = q.get("forceTomorrow") === "1";
  const THRESH = Number(q.get("thresh") || 22); // rollover hour (default 22 = 10pm)

  // build a Cambridge "now"
  function cambridgeNow() {
    if (simDate) {
      // Use simulated date in Cambridge, optionally override hour
      const [Y,M,D] = simDate.split("-").map(Number);
      const h = simHour != null ? Number(simHour) : 12; // noon default
      // Create a Date in Cambridge by formatting then parsing
      const base = new Date(Date.UTC(Y, (M-1), D, h, 0, 0));
      return new Date(base.toLocaleString("en-US", { timeZone: TZ }));
    }
    const realNow = new Date();
    return new Date(realNow.toLocaleString("en-US", { timeZone: TZ }));
  }

  let tzNow = cambridgeNow();

  // Rollover logic
  const shouldRoll = forceTomorrow || tzNow.getHours() >= THRESH;
  if (shouldRoll) tzNow.setDate(tzNow.getDate() + 1);

  const d = tzNow.getDate();
  const m = tzNow.getMonth() + 1;
  const y = tzNow.getFullYear();

  // Column indexes (adjust if your order changes)
  const IDX = {
    day: 0, fajrBeg: 1, fajrIq: 2, sunrise: 3, zuhrBeg: 4, zuhrIq: 5,
    asrBeg: 6, asrIq: 7, maghrib: 8, ishaBeg: 9, ishaIq: 10,
    j1Iq: 11, j2Iq: 12, month: 13, year: 14
  };

  const row = data.find(r =>
    Number(r[IDX.day]) === d &&
    Number(r[IDX.month]) === m &&
    Number(r[IDX.year]) === y
  );
  if (!row) { console.warn("No matching row for", {d,m,y}); return; }

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = (v ?? "").toString().trim() || "—"; };

  // Fill times
  set("fajr-begins",   row[IDX.fajrBeg]);
  set("fajr-adhan",    "10 min before Iqama");
  set("fajr-iqama",    row[IDX.fajrIq]);
  set("sunrise",       row[IDX.sunrise]);
  set("zuhr-begins",   row[IDX.zuhrBeg]);
  set("zuhr-adhan",    "10 min before Iqama");
  set("zuhr-iqama",    row[IDX.zuhrIq]);
  set("asr-begins",    row[IDX.asrBeg]);
  set("asr-adhan",     "10 min before Iqama");
  set("asr-iqama",     row[IDX.asrIq]);
  set("maghrib",       row[IDX.maghrib]);
  set("isha-begins",   row[IDX.ishaBeg]);
  set("isha-adhan",    "10 min before Iqama");
  set("isha-iqama",    row[IDX.ishaIq]);

  // Jumu'ah begins = Zuhr begins
  set("jumuah1-begins", row[IDX.zuhrBeg]);
  set("jumuah1-iqama",  row[IDX.j1Iq]);
  set("jumuah2-begins", row[IDX.zuhrBeg]);
  set("jumuah2-iqama",  row[IDX.j2Iq]);

  // Header labels (weekday from computed tzNow; month/year displayed from CSV if you want)
  const weekdayLong = tzNow.toLocaleDateString("en-CA", { weekday: "long", timeZone: TZ });
  const monthName   = new Date(y, m-1, 1).toLocaleDateString("en-CA", { month: "long" });
  set("weekday-long", weekdayLong);
  set("day-number",   String(d));
  set("month-name",   monthName);
  set("year-num",     String(y));
  set("prayer-date",  `${weekdayLong}, ${monthName} ${d}, ${y}`);

  // Optional banner when simulating / rolled
  const label = document.getElementById("display-label");
  if (label) {
    const simActive = !!(simDate || simHour || forceTomorrow || q.get("thresh"));
    label.textContent = simActive
      ? `Sim mode ${simDate || ''} ${simHour!=null?('H'+simHour):''} • THRESH=${THRESH}` 
      : (shouldRoll ? "Showing tomorrow’s times (after rollover)" : "");
  }
})();
