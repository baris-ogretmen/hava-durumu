// Barış'ın Havası — iPhone ana ekran widget'ı (Scriptable uygulaması için)
// Kurulum: App Store → "Scriptable" (ücretsiz) → + → bu metnin tamamını yapıştır → adı "Barışın Havası"
// Ana ekran → boş yere basılı tut → + → Scriptable → Orta (veya Küçük) widget → widget'a dokun → Script: "Barışın Havası"
// Sürüm 7 · 2026-12-05 · şemsiye türü (büyük/normal) · (önceki: Sürüm 6 2026-12-02) · 4 hava modelinin ortak kararı

const CIKIS = 8.5;   // evden çıkış (08:30)
const DONUS = 17;    // okuldan dönüş (17:00)
const ICLIK = 12;    // gömlek altı içlik: hissedilen bu dereceye ya da altına inerse (Barış çok üşüyor)
const ALT_ICLIK = 6; // pantolon altı içlik eşiği
const SAC = true;    // saç hassas: en hafif çisentide bile şemsiye
const SAYFA = "https://baris-ogretmen.github.io/hava-durumu/"; // widget'a dokununca açılan sayfa

const URL = "https://api.open-meteo.com/v1/forecast?latitude=41.0036,40.9826&longitude=28.9034,28.6400" +
  "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_gusts_10m,snowfall" +
  "&timezone=Europe%2FIstanbul&forecast_days=2";

const karMi = k => (k >= 71 && k <= 77) || k === 85 || k === 86;
const yagisKodu = k => (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95 || karMi(k);
const ss = h => String(Math.floor(h)).padStart(2, "0") + ":" + (h % 1 ? String(Math.round(h % 1 * 60)).padStart(2, "0") : "00");

const DEG = ["temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation", "weather_code", "wind_gusts_10m", "snowfall"];
function normalle(o) { // 4 modelin ortak kararı (uygulamayla aynı)
  const h = o.hourly; if (!h || h._n) return o;
  const ms = [...new Set(Object.keys(h).filter(k => k.startsWith("temperature_2m_")).map(k => k.slice(15)))];
  if (!ms.length) { h._n = 1; h._mm = (h.precipitation || []).map(v => [v || 0]); return o; }
  const med = a => { a = a.filter(v => v != null && !isNaN(v)).sort((x, y) => x - y); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const out = { time: h.time, _n: ms.length };
  DEG.forEach(v => { out[v] = h.time.map((_, i) => {
    if (v === "precipitation_probability") { const c = [h[v], ...ms.map(m => h[v + "_" + m])].filter(Array.isArray).map(x => x[i]).filter(x => x != null); return c.length ? Math.max(...c) : 0; }
    const vals = ms.map(m => Array.isArray(h[v + "_" + m]) ? h[v + "_" + m][i] : null).filter(x => x != null);
    if (v === "weather_code") { vals.sort((a, b) => a - b); return vals.length ? vals[vals.length >> 1] : 0; }
    return med(vals); }); });
  ["temperature_2m", "apparent_temperature", "wind_gusts_10m", "precipitation", "snowfall"].forEach(v => { let son = null; out[v] = out[v].map(x => x == null ? (son == null ? 0 : son) : (son = x)); });
  out._mm = h.time.map((_, i) => ms.map(m => Array.isArray(h["precipitation_" + m]) ? h["precipitation_" + m][i] : null).filter(x => x != null));
  o.hourly = out; return o;
}

async function veriAl() {
  const fm = FileManager.local();
  const yol = fm.joinPath(fm.documentsDirectory(), "baris-hava.json");
  try {
    let j = null;
    try { j = await new Request(URL + "&models=best_match,ecmwf_ifs025,icon_seamless,gfs_seamless").loadJSON(); const t = (Array.isArray(j) ? j[0] : j).hourly; if (!t || !Object.keys(t).some(k => k.startsWith("temperature_2m"))) j = null; } catch (e) { j = null; }
    if (!j) j = await new Request(URL).loadJSON();
    const v = (Array.isArray(j) ? j : [j, j]).map(normalle);
    fm.writeString(yol, JSON.stringify(v));
    return { v, eski: false };
  } catch (e) {
    if (fm.fileExists(yol)) return { v: JSON.parse(fm.readString(yol)), eski: true };
    throw e;
  }
}

function hesapla(v, gunIndex) {
  const [ev, okul] = v, t = ev.hourly.time, gun = t[gunIndex * 24].slice(0, 10);
  const sat = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i].slice(0, 10) !== gun) continue;
    const h = +t[i].slice(11, 13);
    const yolda = (h >= Math.floor(CIKIS) && h <= Math.ceil(CIKIS + 1)) || (h >= Math.floor(DONUS) && h <= Math.ceil(DONUS + 1.5));
    const okulda = !yolda && h > CIKIS && h < DONUS;
    const H = o => ({ mmArr: (o.hourly._mm && o.hourly._mm[i]) || [o.hourly.precipitation[i] || 0], sic: o.hourly.temperature_2m[i], his: o.hourly.apparent_temperature[i], ol: o.hourly.precipitation_probability[i] || 0,
      mm: o.hourly.precipitation[i] || 0, kod: o.hourly.weather_code[i], hamle: o.hourly.wind_gusts_10m[i] });
    const e = H(ev), o = H(okul);
    const thr = SAC ? 0.1 : 0.2;
    const s = yolda ? { mmArr: (e.mmArr.filter(x => x >= thr).length / (e.mmArr.length || 1) >= o.mmArr.filter(x => x >= thr).length / (o.mmArr.length || 1) ? e : o).mmArr, sic: Math.min(e.sic, o.sic), his: Math.min(e.his, o.his), ol: Math.max(e.ol, o.ol), mm: Math.max(e.mm, o.mm), kod: Math.max(e.kod, o.kod), hamle: Math.max(e.hamle, o.hamle) } : (okulda ? o : e);
    s.h = h; s.yolda = yolda; const n = s.mmArr.length, oy = s.mmArr.filter(x => x >= thr).length;
    s.yagar = n > 1 ? (oy * 2 >= n || (SAC && oy >= 1 && s.ol >= 40)) : (SAC ? (s.ol >= 40 && (s.mm >= 0.1 || yagisKodu(s.kod))) : (s.ol >= 50 && (s.mm >= 0.2 || yagisKodu(s.kod))));
    sat.push(s);
  }
  const disari = sat.filter(s => s.h >= Math.floor(CIKIS) && s.h <= Math.ceil(DONUS + 1.5));
  const yol = sat.filter(s => s.yolda);
  const yagan = disari.filter(s => s.yagar);
  const r = []; yagan.forEach(s => { const son = r[r.length - 1]; if (son && son[1] === s.h) son[1] = s.h + 1; else r.push([s.h, s.h + 1]); });
  const aralik = r.map(([a, b]) => ss(a) + "–" + ss(b)).join(", ");
  const mm = yagan.reduce((t, s) => t + s.mm, 0);
  const minHis = Math.round(Math.min(...yol.map(s => s.his)));
  const sabah = Math.round(sat.find(s => s.h === Math.floor(CIKIS)).sic);
  const ogle = Math.round(sat.find(s => s.h === 13).sic);
  const aksam = Math.round(sat.find(s => s.h === Math.floor(DONUS)).sic);
  let sem, icl;
  if (!yagan.length) sem = "🌂 Şemsiye almana gerek yok";
  else if (yagan.some(s => karMi(s.kod))) sem = "🌨️ Kar yağacak · " + aralik;
  else if (mm < 0.6 && !SAC) sem = "🧥 Hafif çisenti, kapüşon yeter · " + aralik;
  else if (!yagan.some(s => s.yolda) && !r.some(([a, b]) => b === Math.floor(DONUS) || a === Math.ceil(CIKIS + 1))) sem = "🏫 Yağmur okuldayken · " + aralik;
  else sem = "☂️ Şemsiyeni al · " + aralik;
  const ust = minHis <= ICLIK, alt = minHis <= ALT_ICLIK;
  if (ust && alt) icl = (minHis <= 0 ? "🥶 " : "🧣 ") + "Gömlek + pantolon altı içlik (" + minHis + "°)";
  else if (ust) icl = "🧣 Gömlek altı içlik, pantolon altı gerekmez (" + minHis + "°)";
  else icl = "👕 İçliğe gerek yok (" + minHis + "°)";
  const yolMm = yagan.filter(s => s.yolda).reduce((t, s) => t + (s.mm || 0), 0);
  const geceMm = sat.filter(s => s.h < Math.floor(CIKIS) && s.h >= Math.floor(CIKIS) - 8).reduce((t, s) => t + (s.mm || 0), 0);
  const okulMm = sat.filter(s => !s.yolda && s.h > CIKIS && s.h < DONUS && s.h >= Math.floor(DONUS) - 4).reduce((t, s) => t + (s.mm || 0), 0);
  const bot = yagan.some(s => s.yolda) || yolMm >= 1.5 || geceMm >= 1 || okulMm >= 1 || minHis <= 0;
  const mont = minHis <= 6 ? "🧥 Kalın mont" : (minHis <= 15 ? "🧥 Montunu al" : (minHis <= 20 ? "🧥 İnce mont" : "Mont gerekmez"));
  // Yağmur ihtimali (%): tahmin servisinin saatlik yağış olasılığı; dilimdeki en yüksek saat (uygulamayla aynı)
  const olMax = arr => arr.length ? Math.round(Math.max(...arr.map(s => s.ol || 0))) : 0;
  const ih = { gun: olMax(disari), sabah: olMax(sat.filter(s => s.yolda && s.h < 12)), donus: olMax(sat.filter(s => s.yolda && s.h >= 12)) };
  // Okul tatili olasılığı (uygulamayla aynı hesap): önceki akşam 18:00 → o gün 15:00 arası kar
  let tatil = 0; const gd = new Date(gun + "T12:00").getDay();
  if (gd !== 0 && gd !== 6) {
    const bas = Math.max(0, gunIndex * 24 - 6), son = Math.min(t.length, gunIndex * 24 + 16); let kar = 0, minS = 99, ham = 0;
    v.forEach(o => { const hh = o.hourly; let k = 0; for (let i = bas; i < son; i++) { k += (hh.snowfall && hh.snowfall[i]) || 0; minS = Math.min(minS, hh.temperature_2m[i]); ham = Math.max(ham, hh.wind_gusts_10m[i] || 0); } kar = Math.max(kar, k); });
    tatil = kar >= 20 ? 90 : kar >= 10 ? 75 : kar >= 5 ? 50 : kar >= 2 ? 25 : kar >= 0.5 ? 10 : 2;
    if (kar >= 2 && minS <= -2) tatil += 10; if (kar >= 2 && ham >= 50) tatil += 5; if (kar < 2 && ham >= 90) tatil = Math.max(tatil, 20); tatil = Math.min(95, tatil);
  }
  // Şemsiye türü (uygulamayla aynı): büyük-kaliteli mi, normal (katlanır) mı, gerek yok mu
  const yolYag = yagan.filter(s => s.yolda || s.h === Math.floor(DONUS) - 1 || s.h === Math.ceil(CIKIS + 1)), yolMm2 = yolYag.reduce((t, s) => t + (s.mm || 0), 0), yolEnMm = yolYag.length ? Math.max(...yolYag.map(s => s.mm || 0)) : 0;
  const hamleMax = Math.max(...disari.map(s => s.hamle || 0)), yolIh = Math.max(ih.sabah, ih.donus);
  const kar = yagan.some(s => karMi(s.kod));
  let semTur;
  if (!yagan.length) semTur = yolIh >= 30 ? "🌂 Normal şemsiye" : "";
  else if (!yolYag.length) semTur = "🌂 Normal şemsiye";
  else if (kar || yolEnMm >= 2 || hamleMax >= 40 || yolMm2 >= 3 || yolYag.length >= 3) semTur = "☂️ Büyük şemsiye";
  else semTur = "🌂 Normal şemsiye";
  return { gun, sem, icl, mont, bot, sabah, ogle, aksam, yagmurlu: yagan.length > 0, ih, tatil, semTur };
}

async function main() {
  const { v, eski } = await veriAl();
  const s = new Date(), saat = s.getHours() + s.getMinutes() / 60;
  const bugun = s.getFullYear() + "-" + String(s.getMonth() + 1).padStart(2, "0") + "-" + String(s.getDate()).padStart(2, "0");
  let gi = saat >= DONUS + 1 ? 1 : 0;
  if (v[0].hourly.time[0].slice(0, 10) !== bugun) { const i = v[0].hourly.time.findIndex(x => x.startsWith(bugun)); if (i > 0) gi = Math.min(1, i / 24 + gi); }
  const R = hesapla(v, gi);
  const kucuk = config.widgetFamily === "small";

  const w = new ListWidget();
  const g = new LinearGradient();
  g.colors = R.yagmurlu ? [new Color("#1b2535"), new Color("#3d5578")] : [new Color("#0a2257"), new Color("#1d58b8")];
  g.locations = [0, 1]; w.backgroundGradient = g;
  w.setPadding(12, 14, 12, 14);
  w.url = SAYFA;

  const ust = w.addText((gi ? "Yarın" : "Bugün") + " · Barış" + (eski ? " · (çevrimdışı)" : ""));
  ust.font = Font.semiboldSystemFont(11); ust.textColor = new Color("#a9bde0");
  w.addSpacer(6);
  const t1 = w.addText(R.sem + " · %" + R.ih.gun); t1.font = Font.boldSystemFont(kucuk ? 13 : 15); t1.textColor = Color.white(); t1.minimumScaleFactor = 0.7; t1.lineLimit = 2;
  const tY = w.addText("💧 " + (R.sem.startsWith("🌨️") ? "Kar/yağmur" : "Yağmur") + " ihtimali · sabah %" + R.ih.sabah + " · dönüş %" + R.ih.donus);
  tY.font = Font.semiboldSystemFont(kucuk ? 10 : 12); tY.textColor = new Color("#7cc7ff"); tY.minimumScaleFactor = 0.6; tY.lineLimit = 1;
  if (R.tatil >= 10) { const tT = w.addText("🏫 Okul tatili ihtimali %" + R.tatil); tT.font = Font.boldSystemFont(kucuk ? 11 : 13); tT.textColor = new Color(R.tatil >= 60 ? "#fca5a5" : "#fcd34d"); tT.minimumScaleFactor = 0.6; tT.lineLimit = 1; }
  w.addSpacer(4);
  const t2 = w.addText(R.icl); t2.font = Font.boldSystemFont(kucuk ? 13 : 15); t2.textColor = Color.white(); t2.minimumScaleFactor = 0.7; t2.lineLimit = 2;
  w.addSpacer();
  const t3 = w.addText((R.semTur ? R.semTur + " · " : "") + R.mont + (R.bot ? " · 🥾 Bot" : " · 👞 Ayakkabı") + " · 🌡️ " + R.sabah + "° / " + R.ogle + "° / " + R.aksam + "°");
  t3.font = Font.mediumSystemFont(kucuk ? 10 : 12); t3.textColor = new Color("#d7e4ff"); t3.minimumScaleFactor = 0.6; t3.lineLimit = 1;

  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000); // ~30 dk'da bir yenile (iOS kendi takvimine göre)
  if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
}
await main();
