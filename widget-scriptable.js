// Barış'ın Havası — iPhone ana ekran widget'ı (Scriptable uygulaması için)
// Kurulum: App Store → "Scriptable" (ücretsiz) → + → bu metnin tamamını yapıştır → adı "Barışın Havası"
// Ana ekran → boş yere basılı tut → + → Scriptable → Orta (veya Küçük) widget → widget'a dokun → Script: "Barışın Havası"
// v2 · 2026-11-23

const CIKIS = 8.5;   // evden çıkış (08:30)
const DONUS = 17;    // okuldan dönüş (17:00)
const ICLIK = 12;    // gömlek altı içlik: hissedilen bu dereceye ya da altına inerse (Barış çok üşüyor)
const ALT_ICLIK = 6; // pantolon altı içlik eşiği
const SAC = true;    // saç hassas: en hafif çisentide bile şemsiye
const SAYFA = "https://baris-ogretmen.github.io/hava-durumu/"; // widget'a dokununca açılan sayfa

const URL = "https://api.open-meteo.com/v1/forecast?latitude=41.0036,40.9826&longitude=28.9034,28.6400" +
  "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_gusts_10m" +
  "&timezone=Europe%2FIstanbul&forecast_days=2";

const karMi = k => (k >= 71 && k <= 77) || k === 85 || k === 86;
const yagisKodu = k => (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95 || karMi(k);
const ss = h => String(Math.floor(h)).padStart(2, "0") + ":" + (h % 1 ? String(Math.round(h % 1 * 60)).padStart(2, "0") : "00");

async function veriAl() {
  const fm = FileManager.local();
  const yol = fm.joinPath(fm.documentsDirectory(), "baris-hava.json");
  try {
    const j = await new Request(URL).loadJSON();
    const v = Array.isArray(j) ? j : [j, j];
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
    const H = o => ({ sic: o.hourly.temperature_2m[i], his: o.hourly.apparent_temperature[i], ol: o.hourly.precipitation_probability[i] || 0,
      mm: o.hourly.precipitation[i] || 0, kod: o.hourly.weather_code[i], hamle: o.hourly.wind_gusts_10m[i] });
    const e = H(ev), o = H(okul);
    const s = yolda ? { sic: Math.min(e.sic, o.sic), his: Math.min(e.his, o.his), ol: Math.max(e.ol, o.ol), mm: Math.max(e.mm, o.mm), kod: Math.max(e.kod, o.kod), hamle: Math.max(e.hamle, o.hamle) } : (okulda ? o : e);
    s.h = h; s.yolda = yolda; s.yagar = SAC ? (s.ol >= 40 && (s.mm >= 0.1 || yagisKodu(s.kod))) : (s.ol >= 50 && (s.mm >= 0.2 || yagisKodu(s.kod)));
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
  const mont = minHis <= 6 ? "🧥 Kalın mont" : (minHis <= 15 ? "🧥 Montunu al" : (minHis <= 20 ? "🧥 İnce mont" : "Mont gerekmez"));
  return { gun, sem, icl, mont, sabah, ogle, aksam, yagmurlu: yagan.length > 0 };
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
  const t1 = w.addText(R.sem); t1.font = Font.boldSystemFont(kucuk ? 13 : 15); t1.textColor = Color.white(); t1.minimumScaleFactor = 0.7; t1.lineLimit = 2;
  w.addSpacer(4);
  const t2 = w.addText(R.icl); t2.font = Font.boldSystemFont(kucuk ? 13 : 15); t2.textColor = Color.white(); t2.minimumScaleFactor = 0.7; t2.lineLimit = 2;
  w.addSpacer();
  const t3 = w.addText(R.mont + " · 🌡️ " + R.sabah + "° / " + R.ogle + "° / " + R.aksam + "°");
  t3.font = Font.mediumSystemFont(kucuk ? 10 : 12); t3.textColor = new Color("#d7e4ff"); t3.minimumScaleFactor = 0.6; t3.lineLimit = 1;

  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000); // ~30 dk'da bir yenile (iOS kendi takvimine göre)
  if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
}
await main();
