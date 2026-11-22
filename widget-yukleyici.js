// Barış'ın Havası — yükleyici. Bir kez yapıştır; güncellemeler kendiliğinden gelir.
const fm = FileManager.local(), yol = fm.joinPath(fm.documentsDirectory(), "baris-hava-kod.js");
let kod;
try { kod = await new Request("https://raw.githubusercontent.com/baris-ogretmen/hava-durumu/main/widget-scriptable.js?t=" + Date.now()).loadString(); fm.writeString(yol, kod); }
catch (e) { kod = fm.readString(yol); }
await new (Object.getPrototypeOf(async function () {}).constructor)(kod)();
