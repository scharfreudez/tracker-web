import { html, render, useState, useEffect, useLayoutEffect, useRef, useMemo, useErrorBoundary } from "./vendor/preact-htm.js?v=6";

// Web fonts load without blocking the first paint (enabled here because CSP blocks inline handlers).
try { const f = document.getElementById("gfonts"); if (f) f.media = "all"; } catch {}

// Public settings only (no secrets).
const CFG = { api: "https://hxnfvmhtrwrfdevcrqus.supabase.co/functions/v1/tracker/api", bot: "SyapBos_bot", version: "42" };
const TG_HASH = (() => { try { return new URLSearchParams(location.hash.slice(1)).get("tgWebAppData") || ""; } catch { return ""; } })();
const tga = () => (window.Telegram && window.Telegram.WebApp) || null;
// Inside Telegram the in-app browser ignores <a download>. Use Telegram's own download (Bot API 8.0+),
// or open the file in the phone's browser on older Telegram versions.
function dlFile(e, path, name) {
  const w = tga();
  if (!w || !w.initData) return;
  const url = new URL(path, location.href).href;
  e.preventDefault();
  try {
    if (w.downloadFile && w.isVersionAtLeast && w.isVersionAtLeast("8.0")) { w.downloadFile({ url, file_name: name }); return; }
  } catch (_) { /* fall back below */ }
  if (w.openLink) w.openLink(url); else location.href = url;
}
const tgInitData = () => (tga() && tga().initData) || TG_HASH;

// ---------- storage (fails safely in private mode) ----------
// Telegram Web runs the app inside a third-party iframe, where browsers may block localStorage.
// Keep a copy in memory so the session survives for this visit either way.
const mem = {};
const store = {
  get(k) { let v = null; try { v = localStorage.getItem(k); } catch {} return v ?? (k in mem ? mem[k] : null); },
  set(k, v) { if (v == null) delete mem[k]; else mem[k] = v; try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

// ---------- time (Jakarta, UTC+7) ----------
const OFF = 7 * 3600e3;
const pad = (n) => String(n).padStart(2, "0");
const DAY = { id: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const MON = { id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"], en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] };
const sh = (v) => new Date(new Date(v).getTime() + OFF);
const gjump = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
const wibDate = (v = new Date()) => { const x = sh(v); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; };
const hm = (v, L) => { const x = sh(v); return `${pad(x.getUTCHours())}${L === "id" ? "." : ":"}${pad(x.getUTCMinutes())}`; };
const fmt = (v, L) => { if (!v) return L === "id" ? "Belum" : "Not yet"; const x = sh(v); return `${DAY[L][x.getUTCDay()]}, ${x.getUTCDate()} ${MON[L][x.getUTCMonth()]} ${hm(v, L)}`; };
const fmtD = (d, L) => { const x = new Date(`${d}T00:00:00Z`); return `${DAY[L][x.getUTCDay()]}, ${x.getUTCDate()} ${MON[L][x.getUTCMonth()]} ${x.getUTCFullYear()}`; };

// ---------- themes ----------
const P = (o) => o;
const THEMES = {
  professional: P({ n: ["Default - Profesional", "Default - Professional"], dark: 0, font: "'IBM Plex Sans',Inter,system-ui,sans-serif", hfont: "'IBM Plex Sans',Inter,sans-serif", r: 8, rc: 6,
    c: ["#F1F4F8", "#FFFFFF", "#DDE3EA", "#EEF1F5", "#0F172A", "#334155", "#475569", "#5B6B80", "#F7F9FB", "#94A3B8", "#FFFFFF", "#CBD5E1", "#1D4ED8", "#FFFFFF", "#EEF3FF", "#B42318", "#FDA29B", "#ECFDF3", "#ABEFC6", "#085D3A", "#FFFAEB", "#FEDF89", "#7A2E0E", "#F97066", "#0B1B33", "#0B1B33", "#FFFFFF", "#A9B8CF", "#0B1B33", "#7CA2FF", "#FFFFFF", "#0B1B33", "transparent", "#2D4466", "#E2E8F0"],
    p: ["#E9EEF4", "#334155", "#FEF0C7", "#7A2E0E", "#FEE4E2", "#912018", "#DCFAE6", "#085D3A", "#E0EAFF", "#1E3A8A"], sw: ["#0B1B33", "#7CA2FF"] }),
  clean: P({ n: ["Bersih", "Clean"], dark: 0, font: "Inter,system-ui,sans-serif", hfont: "Inter,system-ui,sans-serif", hw: 800, track: "-0.02em", r: 14, rc: 10,
    c: ["#FAFAFA", "#FFFFFF", "#E4E4E7", "#F0F0F2", "#18181B", "#3F3F46", "#52525B", "#5F5F68", "#F4F4F5", "#A1A1AA", "#FFFFFF", "#D4D4D8", "#18181B", "#FFFFFF", "#F0F0F2", "#B42318", "#F4B4AE", "#ECFDF3", "#ABEFC6", "#085D3A", "#FFFAEB", "#FEDF89", "#7A2E0E", "#18181B", "#FFFFFF", "#FFFFFF", "#18181B", "#52525B", "#E4E4E7", "#18181B", "#18181B", "#FFFFFF", "#F4F4F5", "#E4E4E7", "#3F3F46"],
    p: ["#F4F4F5", "#3F3F46", "#FEF0C7", "#7A2E0E", "#FEE4E2", "#912018", "#DCFAE6", "#085D3A", "#EEF2FF", "#3730A3"], sw: ["#FFFFFF", "#18181B"] }),
  dark: P({ n: ["Gelap", "Dark"], dark: 1, font: "Inter,system-ui,sans-serif", hfont: "Inter,system-ui,sans-serif", hw: 800, track: "-0.01em", r: 14, rc: 10,
    c: ["#0E1014", "#171A20", "#2A2F38", "#22262E", "#ECEEF2", "#C9CED6", "#A3AAB6", "#949BA7", "#1E2229", "#4A5160", "#0E1014", "#3A404B", "#8AB4FF", "#0B1220", "#1A2436", "#FF8A80", "#7A2A24", "#0F2E20", "#1F5A3D", "#75E0A7", "#3A2A0A", "#6B4E12", "#FEC84B", "#FF8A80", "#0E1014", "#0E1014", "#ECEEF2", "#A3AAB6", "#2A2F38", "#8AB4FF", "#8AB4FF", "#0B1220", "#171A20", "#2A2F38", "#C9CED6"],
    p: ["#262B34", "#D0D5DD", "#3A2A0A", "#FEC84B", "#3D1714", "#FDA29B", "#0F2E20", "#75E0A7", "#1B2840", "#BBD3FF"], sw: ["#0E1014", "#8AB4FF"],
    x: { "--ink": "#4A5262" } }),
  cute: P({ n: ["Imut", "Cute"], dark: 0, font: "'Nunito',system-ui,sans-serif", hfont: "'Fredoka','Nunito',sans-serif", r: 22, rc: 14,
    c: ["#FFF4F7", "#FFFFFF", "#F6D5E1", "#FBE7EE", "#3F2633", "#5C3B4C", "#7A5566", "#8E6677", "#FFF8FA", "#D99AB4", "#FFFFFF", "#EEC1D2", "#C2356F", "#FFFFFF", "#FDE8F0", "#C0262D", "#F4A6AB", "#E6F8EF", "#A9E4C6", "#1B6B45", "#FFF6DB", "#F7D98C", "#7A4A00", "#C2356F", "#FFFFFF", "#FFE3EC", "#3F2633", "#7A5566", "#F6D5E1", "#A3285A", "#C2356F", "#FFFFFF", "#FFFFFF", "#EEC1D2", "#5C3B4C"],
    p: ["#F3EAF8", "#5B3E73", "#FFF0CC", "#7A4A00", "#FFE3E6", "#9B1C23", "#D9F5E6", "#1B6B45", "#E4ECFF", "#2F3F8F"], sw: ["#FFE3EC", "#C2356F"] }),
  classic: P({ n: ["Klasik", "Classic"], dark: 0, font: "'Source Sans 3',system-ui,sans-serif", hfont: "'Playfair Display',Georgia,serif", r: 4, rc: 3,
    c: ["#F3EEE4", "#FFFDF7", "#D9CFBD", "#ECE5D8", "#2A241F", "#4A4037", "#5E5449", "#736759", "#F8F3EA", "#A8997F", "#FFFDF7", "#CDBFA8", "#1F3A5F", "#FFFDF7", "#E7EDF4", "#8E2424", "#D9A9A2", "#EAF1E6", "#BFD3B5", "#2E5527", "#F7EED8", "#E2CD9B", "#6A4A0C", "#E8C77A", "#1F3A5F", "#1F3A5F", "#FFFDF7", "#C9D3E0", "#1F3A5F", "#E8C77A", "#FFFDF7", "#1F3A5F", "transparent", "#4A6587", "#FFFDF7"],
    p: ["#ECE5D8", "#4A4037", "#F2E5C4", "#6A4A0C", "#F4E0DA", "#7A1F1F", "#E0EADA", "#2E5527", "#E7EDF4", "#1F3A5F"], sw: ["#1F3A5F", "#E8C77A"] }),
  hub: P({ n: ["Hub Biru", "Hub Blue"], dark: 0, font: "'Plus Jakarta Sans',system-ui,sans-serif", hfont: "'Plus Jakarta Sans',system-ui,sans-serif", hw: 700, track: "-0.01em", r: 14, rc: 999,
    c: ["#EDF4FC", "#FFFFFF", "#E0E9F3", "#EDF2F8", "#101828", "#344054", "#4B5768", "#5A6677", "#F6F9FD", "#98A7BA", "#FFFFFF", "#D3DEEB", "#0B6597", "#FFFFFF", "#E4F1FB", "#C4210F", "#F5B5AE", "#EEF1F5", "#D7DEE8", "#101828", "#EEF1F5", "#D7DEE8", "#101828", "#D92D20", "#FFFFFF", "#EDF4FC", "#101828", "#4B5768", "#E0E9F3", "#101828", "#111318", "#FFFFFF", "#FFFFFF", "#E0E9F3", "#344054"],
    p: ["#EEF2F7", "#344054", "#E4F1FB", "#0B5880", "#EEF2F7", "#101828", "#EEF2F7", "#475467", "#E4F1FB", "#0B5880"], sw: ["#0B6597", "#D92D20"],
    x: { "--ink": "#E0E9F3", "--btnbg": "#0B6597", "--btnfg": "#FFFFFF" } }),
  slate: P({ n: ["Hub Slate: putih + emas", "Hub Slate: white + gold"], dark: 0, font: "'Plus Jakarta Sans',system-ui,sans-serif", hfont: "'Plus Jakarta Sans',system-ui,sans-serif", hw: 700, track: "-0.01em", r: 14, rc: 999,
    c: ["#F5F5F5", "#FFFFFF", "#E1E5E5", "#EAEDED", "#2F4F4F", "#3B5A5A", "#4A6565", "#526D6D", "#F0F2F2", "#9AABAB", "#FFFFFF", "#CBD4D4", "#2F4F4F", "#FFFFFF", "#E5EAEA", "#2F4F4F", "#E3B505", "#EAEDED", "#D5DBDB", "#2F4F4F", "#EAEDED", "#D5DBDB", "#2F4F4F", "#E3B505", "#2F4F4F", "#F5F5F5", "#2F4F4F", "#526D6D", "#E1E5E5", "#2F4F4F", "#2F4F4F", "#FFFFFF", "#FFFFFF", "#E1E5E5", "#3B5A5A"],
    p: ["#EAEDED", "#3B5A5A", "#E1E7E7", "#2F4F4F", "#EAEDED", "#2F4F4F", "#F0F2F2", "#4A6565", "#E1E7E7", "#2F4F4F"], sw: ["#2F4F4F", "#E3B505"],
    x: { "--ink": "#E1E5E5", "--btnbg": "#2F4F4F", "--btnfg": "#FFFFFF" } })
};
const TKEYS = ["professional", "clean", "dark", "cute", "classic", "hub", "slate"];
// HUB is true while one of the two "Hub" themes is chosen. Every new layout and behaviour is gated on it.
let HUB = false, UI_L = "en";
const isHub = (k) => k === "hub" || k === "slate";
const say = (id, en) => (UI_L === "en" ? en : id);
const SLOW = 3; // Hub animation speed: raise = slower
const slow = () => (HUB ? SLOW : 1);
const Frag = (p) => p.children;
const acf = (k) => (HUB ? { "data-h": k, autocomplete: "off" } : {}); // Hub: text field with suggestions from history
const VARS = ["bg", "surface", "border", "line", "text", "text2", "muted", "subtle", "soft", "strongborder", "inputbg", "inputborder", "accent", "onaccent", "accentsoft", "danger", "dangerline", "successbg", "successline", "successtext", "warnbg", "warnline", "warntext", "badgebg", "badgetext", "hbg", "htext", "hmuted", "hborder", "haccent", "uselbg", "useltext", "ubg", "uborder", "utext"];
const PV = ["pt-bg", "pt-fg", "pd-bg", "pd-fg", "pr-bg", "pr-fg", "pc-bg", "pc-fg", "pi-bg", "pi-fg"];
function applyTheme(k) {
  const t = THEMES[k] || THEMES.professional, s = document.documentElement.style;
  VARS.forEach((v, i) => s.setProperty(`--${v}`, t.c[i]));
  PV.forEach((v, i) => s.setProperty(`--${v}`, t.p[i]));
  s.setProperty("--r", t.r + "px"); s.setProperty("--rc", t.rc + "px");
  s.setProperty("--font", t.font); s.setProperty("--hfont", t.hfont); s.setProperty("--htrack", t.track || "0"); s.setProperty("--hw", String(t.hw || 700));
  // Base look for every theme (from Lime): thick ink borders and hard offset shadows in the theme's own ink colour.
  const x = t.x || {}, ink = x["--ink"] || t.c[4];
  s.setProperty("--ink", ink); s.setProperty("--bw", "2px");
  s.setProperty("--shadow", `4px 5px 0 ${ink}`); s.setProperty("--bshadow", `3px 3px 0 ${ink}`);
  s.setProperty("--btnbg", x["--btnbg"] || t.c[12]); s.setProperty("--btnfg", x["--btnfg"] || t.c[13]);
  s.setProperty("color-scheme", t.dark ? "dark" : "light");
  document.documentElement.dataset.theme = k === "slate" ? "hub" : THEMES[k] ? k : "professional";
  document.documentElement.dataset.tone = k === "slate" ? "slate" : "";
  if (isHub(k)) { s.setProperty("--bw", "1px"); s.setProperty("--shadow", "none"); s.setProperty("--bshadow", "none"); }
}


// ---------- click animations: each kind of control reacts differently ----------
const FX_COLORS = ["var(--accent)", "var(--haccent)", "#F6DB5B", "#F06859", "#B7AEF3", "#5FD18A"];
const fxColors = () => (HUB ? ["var(--accent)", "#7FB7DA", "#C9D2DE", "#101828"] : FX_COLORS);
function fxClass(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); el.addEventListener("animationend", () => el.classList.remove(cls), { once: true }); }
function fxConfetti(el) {
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < 18; i++) {
    const b = document.createElement("i"), a = (Math.PI * 2 * i) / 18 + Math.random() * 0.4, d = 50 + Math.random() * 70;
    b.className = "fx-bit"; b.style.left = cx + "px"; b.style.top = cy + "px"; b.style.background = fxColors()[i % fxColors().length];
    b.style.setProperty("--dx", Math.cos(a) * d + "px"); b.style.setProperty("--dy", Math.sin(a) * d - 30 + "px"); b.style.setProperty("--rot", Math.random() * 540 + "deg");
    if (i % 3 === 0) b.style.borderRadius = "999px";
    document.body.appendChild(b); setTimeout(() => b.remove(), 1000 * slow());
  }
}
function fxStamp(el) {
  const r = el.getBoundingClientRect(), s = document.createElement("div");
  s.className = "fx-stamp"; s.textContent = "✓ OK"; s.style.left = r.left + r.width / 2 + "px"; s.style.top = r.top - 10 + "px";
  document.body.appendChild(s); setTimeout(() => s.remove(), 950 * slow());
}
function fxRipple(el, e) {
  const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, s = document.createElement("span");
  s.className = "fx-ripple"; s.style.width = s.style.height = d + "px";
  s.style.left = (e.clientX || r.left + r.width / 2) - r.left - d / 2 + "px"; s.style.top = (e.clientY || r.top + r.height / 2) - r.top - d / 2 + "px";
  el.appendChild(s); setTimeout(() => s.remove(), 600);
}
// Press feedback (scale .96) is CSS only; these are the extra effects per kind of control.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.addEventListener("click", (e) => {
  const el = e.target.closest && e.target.closest("button, summary, a.chip, a.btn");
  if (!el || el.disabled) return;
  const kind = el.dataset.fx;
  if (kind === "confetti") { fxConfetti(el); fxRipple(el, e); }
  else if (kind === "stamp") { fxStamp(el); fxRipple(el, e); }
  else if (kind === "shake") fxClass(el, "fx-shake");
  else if (el.classList.contains("fab")) fxClass(el, "fx-spin");
  else if (el.classList.contains("row")) fxClass(el, "fx-sweep");
  else if (el.classList.contains("btn")) fxRipple(el, e);
}, true);
// iOS (including Telegram's webview) only applies :active when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });

// ---------- enter: list items fade up one after another, 50 ms apart ----------
const EASE_OUT = "cubic-bezier(.23,1,.32,1)";
// Hub: whole cards enter, 50 ms apart.
function staggerHub(root) {
  if (!root || !root.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const picked = [...root.querySelectorAll(".card, .warn, .metrics, .ftabs, .kcard")].filter((el) => !el.parentElement.closest(".card") && !el.classList.contains("kcards") && el.getBoundingClientRect().top < innerHeight);
  picked.forEach((el, i) => el.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }],
    { duration: 260 * SLOW, delay: Math.min(i, 7) * 50 * SLOW, easing: EASE_OUT, fill: "backwards" }));
}
function staggerIn(root) {
  if (HUB) return staggerHub(root);
  if (!root || !root.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const picked = [];
  for (const el of root.querySelectorAll(".metric, .warn, .card, .row")) {
    if (el.classList.contains("card") && el.querySelector(".row, .metric")) continue; // its rows move instead
    if (picked.some((p) => p.contains(el))) continue;
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.bottom > 0 && r.top < innerHeight) picked.push(el);
  }
  // Only what is on screen moves; anything past the tenth item arrives with the tenth.
  picked.forEach((el, i) => el.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }],
    { duration: 240, delay: Math.min(i, 9) * 50, easing: EASE_OUT, fill: "backwards" }));
}

// ---------- text ----------
const T = {
  id: { app: "Tracker Tim Akunting", sHealth: "Kesehatan sistem", rTitle: "Pengingat", rMsg: "Pesan pengingat", rFor: "Untuk", rMe: "Saya sendiri", rRep: "Ulangi", rOnce: "Sekali", rDaily: "Tiap hari kerja", rWeekly: "Tiap minggu (hari tertentu)", rHint: "Pengingat dikirim lewat Telegram. Untuk orang lain perlu persetujuan atasannya, kecuali Anda atasannya.", rSave: "Simpan pengingat", rSaved: "Pengingat tersimpan.", rPend: "Tersimpan, menunggu persetujuan atasannya.", rApprove: "Menunggu persetujuan Anda", rMine: "Pengingat saya", rOthers: "Yang saya buat untuk orang lain", rNone: "Belum ada pengingat.", rCancel: "Batalkan", rCancelQ: "Batalkan pengingat ini?", rYes: "Setujui", rNo: "Tolak", rSt: { active: "Aktif", pending: "Menunggu persetujuan", done: "Terkirim", rejected: "Ditolak" }, rBy: "dari", rTo: "untuk", sBak: "Backup Google Drive", bakNote: "Snapshot lengkap semua data diambil tiap malam oleh Apps Script di akun Google Anda dan disimpan di Drive. Kunci hanya tampil sekali; simpan di Apps Script, jangan dikirim lewat chat.", bakLast: "Backup terakhir", bakNever: "Belum pernah", bakNew: "Buat kunci baru", bakRe: "Kunci lama langsung tidak berlaku. Lanjut?", bakKey: "Kunci backup (tampil sekali)", bakUrl: "Alamat ekspor", bakCopy: "Salin", bakOwner: "Hanya Acct Mgr yang bisa membuat kunci.", hQuota: "Kuota", hNote: "Pemakaian kuota gratis Supabase untuk aplikasi ini, diukur oleh aplikasi sendiri, dengan perkiraan akhir bulan. Peringatan Telegram otomatis kalau perkiraan lewat 70%.", hQ: { egress: "Egress (data keluar)", calls: "Panggilan fungsi", db: "Ukuran database" }, hUsed: "Terpakai bulan ini", hFc: "Perkiraan akhir bulan", hLimit: "Anggaran", hStat: { ok: "Aman", watch: "Pantau", act: "Tindak" }, hDbNote: "Per proyek, bukan per organisasi.", hGrowth: "Tumbuh per bulan", hRunway: "Bulan sampai 80% penuh", hNoGrowth: "Belum cukup data (butuh 7 hari)", hEg: "Data keluar per hari (30 hari)", hCalls: "Panggilan per hari (30 hari)", hActive: "Orang aktif per hari", hErr: "Error (14 hari terakhir)", hNoErr: "Tidak ada error.", hRough: "Data kurang dari 7 hari, perkiraan masih kasar.", hShare: "Porsi kuota organisasi untuk aplikasi ini", hShareNote: "Egress dan panggilan fungsi dibagi dengan proyek rmb-ops-portal. 0.5 = setengah.", hSince: "Diukur sejak", hHow: "Perkiraan = pemakaian bulan ini + rata-rata 14 hari terakhir × sisa hari di bulan ini.", loadingLog: "Memuat riwayat…", optMany: "Pilih orang (bisa lebih dari 1)", pickPeople: "Pilih satu orang atau lebih", needPeople: "Pilih minimal satu orang.", addPic: "Tambah orang", removePic: "Hapus orang", modeNow: "Mode", none2: "Tidak ada", sMaint: "Maintenance & rilis", gTasks: "Tugas", gTeam: "Tim", gCal: "Kalender & pengingat", gSys: "Sistem", maintNote: "Selama maintenance hanya admin yang bisa masuk (untuk menguji). Pengingat tetap terkirim. Tim tidak diberi tahu sebelumnya; mereka hanya melihat pesan perbaikan kalau membuka app atau bot saat itu. Anda mendapat pengingat Telegram di hari itu. Jadwal mulai dan selesai sendiri.", maintOn: "Maintenance aktif sampai", maintOff: "Tidak ada maintenance aktif.", maintStart: "Mulai sekarang (30 menit)", maintStop: "Akhiri maintenance", maintPlanned: "Terjadwal", maintPlan: "Jadwalkan", maintFrom: "Mulai", maintTo: "Selesai", maintCancel: "Batalkan jadwal", maintTitle: "Aplikasi sedang perbaikan", maintBody: "Coba lagi setelah jam di atas. Pengingat Telegram tetap terkirim.", maintUntil: "Sampai", maintAdmin: "Mode maintenance aktif sampai {t}. Hanya admin yang bisa masuk.", cMenu: "Data pribadi", cSubmit: "Simpan dan lanjutkan", cNeedAck: "Centang dulu bahwa Anda sudah membaca pemberitahuan.", cNeedChoice: "Pilih Setuju atau Tidak setuju untuk evaluasi akurasi.", cVer: "Versi", cChanged: "Pemberitahuan ini berubah sejak terakhir Anda baca. Baca lagi dan pilih ulang.", cStatus: "Status persetujuan Anda", cAt: "Dipilih", cAccOn: "Metrik akurasi boleh dipakai untuk evaluasi kinerja", cAccOff: "Metrik akurasi tidak dipakai untuk evaluasi kinerja", cSwitchOn: "Ubah jadi setuju", cSwitchOff: "Tarik persetujuan", cSwitchQ: "Ubah pilihan evaluasi akurasi? Berlaku sejak sekarang.", cExport: "Unduh data saya", cExportNote: "File JSON berisi semua data tentang Anda di aplikasi ini. Kalau tombol tidak jalan di Telegram, buka aplikasi di browser.", cRead: "Baca pemberitahuan lengkap", cHide: "Tutup pemberitahuan", sConsent: "Persetujuan data pribadi", cNone: "Belum memilih", cOld: "versi lama", cYes: "Setuju", cNo: "Tidak setuju", hAcc: "Setuju evaluasi", cAdminNote: "Untuk yang tidak setuju: metrik akurasinya tetap tercatat, tetapi jangan dipakai sebagai bahan evaluasi kinerjanya. Pilihan bisa berubah kapan saja; yang berlaku adalah pilihan terakhir.", cSaved: "Pilihan tersimpan.", pwMenu: "Username & password", pwTitle: "Username dan password", pwIntro: "Opsional. Untuk masuk dari browser mana pun tanpa Telegram. Masuk lewat Telegram tetap bisa.", fUser: "Username", fCur: "Password saat ini", fNew: "Password baru", fNew2: "Ulangi password baru", pwHint: "Minimal 10 karakter, tidak boleh mengandung username.", pwSave: "Simpan", pwSaved: "Tersimpan. Perangkat lain sudah dikeluarkan.", pwMismatch: "Dua password baru tidak sama.", pwErr: { username: "Username: 3–32 karakter, huruf kecil, angka, titik, strip atau garis bawah.", password_length: "Password harus 10–128 karakter.", password_has_username: "Password tidak boleh mengandung username.", current_password: "Password saat ini salah.", username_taken: "Username itu sudah dipakai." }, loginPw: "Atau masuk dengan username dan password", signIn: "Masuk", pwInvalid: "Username atau password salah.", pwLocked: "Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.", hLogin: "Login password", pwReset: "Reset password", pwNone: "Belum diatur", pwResetQ: "Reset password", back: "Kembali", eyebrow: "TIM AKUNTING", newTask: "Tugas", menu: "Menu", tlDone: "Dikerjakan", tlReturned: "Perlu koreksi", tlUndone: "Belum dikerjakan", tlClosed: "Ditutup", tlWait: "menunggu", tlNow: "sekarang", tToday: "Hari ini", tTasks: "Semua tugas", tMeet: "Rapat", tKpi: "KPI", tSet: "Pengaturan", theme: "Tema",
    mOver: "Terlambat", mToday: "Jatuh tempo hari ini", mCheck: "Menunggu cek saya", mMeet: "Rapat menunggu saya",
    gOver: "Terlambat", gToday: "Hari ini", gCheck: "Menunggu cek saya", gNext: "Mendatang", none: "Tidak ada.",
    st: { todo: "To Do", done: "Selesai, menunggu cek", returned: "Perlu revisi", checked: "Sudah dicek" }, changed: "Diubah",
    deadline: "Deadline", revDue: "Deadline revisi", checkedAt: "Dicek", late: "terlambat", onTime: "tepat waktu", checker: "Cek",
    detail: "Detail tugas", close: "Tutup detail", pic: "PIC", allMode: "semua wajib selesai", section: "Seksi", recurring: "Berulang", yes: "Ya", no: "Tidak",
    checks: "Pemeriksaan", noCheck: "Tanpa cek", times: "Waktu", kpiDue: "Deadline untuk KPI", firstDone: "Selesai pertama", revDone: "Selesai revisi", part: "Bagian",
    note: "Catatan", notePh: "Opsional. Wajib diisi saat mengembalikan tugas.", opt: "Opsional", retTime: "Jam deadline revisi", retHint: "Default 17.30. Kalau tersisa kurang dari 2 jam, deadline pindah ke hari kerja berikutnya pada jam yang sama.",
    markDone: "Tandai selesai", checkPass: "Setujui, teruskan", checkClose: "Setujui, tutup", giveBack: "Perlu koreksi", undone: "Belum dikerjakan", undoneConfirm: "Ya, tandai belum dikerjakan", undoneWarn: "Done pertama dibatalkan dan tugas dihitung terlambat untuk orang yang dipilih. Pakai ini hanya kalau pekerjaan harus dikerjakan ulang dari awal. Kalau cukup diperbaiki, pilih Perlu koreksi.", undoneWho: "Siapa yang belum mengerjakan?", fdRevert: "Ubah jadi koreksi", fdRevertQ: "Ubah penilaian ini menjadi koreksi? Done pertama dihitung tepat waktu lagi.", fdList: "Penilaian \"belum dikerjakan\"", tlRedo: "Pengerjaan ulang", direct: "Setujui langsung",
    waitFor: "Menunggu cek", closedTxt: "Tugas sudah ditutup.", viewOnly: "Hanya lihat. Tidak ada tindakan untuk Anda.", leave: "Pemeriksa yang belum aktif (belum Telegram atau password) dilewati; cek naik ke level berikutnya.", inactive: "nonaktif", swapFrom: "→",
    errs: { too_many: "Maksimal 50 pengingat aktif per orang.", message: "Isi pesan pengingat.", date: "Isi tanggal dan jam.", already_done: "Tugas ini sudah diproses (mungkin terketuk dua kali atau orang lain lebih dulu). Data sudah diperbarui.", not_workday: "Tanggal itu Sabtu, Minggu, atau hari libur. Pilih hari kerja.", past: "Waktu itu sudah lewat. Pilih waktu yang akan datang.", person: "Pengganti tidak valid untuk tugas ini.", has_history: "Orang ini sudah punya riwayat (login, tugas selesai, atau cuti), jadi tidak bisa dihapus. Pakai Nonaktifkan.", open_work: "Orang ini masih memegang tugas terbuka atau template rutin. Pilih pengganti dulu.", forbidden: "Anda tidak punya akses untuk tindakan ini.", busy: "Tunggu, permintaan sebelumnya masih diproses.", consent_required: "Baca dan jawab pemberitahuan data pribadi dulu.", consent_version: "Pemberitahuan sudah berubah. Muat ulang halaman.", consent_ack: "Centang dulu bahwa Anda sudah membaca pemberitahuan.", consent_choice: "Pilih Setuju atau Tidak setuju." },
    moveTo: "Pindahkan tugas ke", noMove: "— tanpa pengganti —", doDeact: "Nonaktifkan sekarang", delPerson: "Hapus", doDelete: "Hapus permanen", delQ: "Hapus permanen (tidak bisa dibatalkan)", cancel: "Batal", movedTxt: (n, m) => `Selesai. ${n} tugas dan ${m} template dipindahkan.`,
    notReady: "Pemeriksa belum aktif (belum Telegram atau password):", notReadyHint: "Sampai mereka aktif, cek mereka otomatis naik ke level berikutnya. Kirim tautan undangan dari tabel di bawah.", adminBadge: "admin",
    history: "Riwayat", system: "Sistem", editTitle: "Ubah tugas", newDl: "Deadline baru", newTime: "Jam (kosong = 17.30)", newPic: "Ganti PIC", keep: "Tidak diganti", save: "Simpan perubahan",
    calTitle: "Kalender", srcSO: "SO Meeting Training", srcTeam: "Rapat tim", srcEv: "Event tim", srcRule: "Pengingat",
    propose: "Ajukan rapat", flow: "Alur: pengusul, lalu Acct Spv, lalu Acct Mgr. Acct Mgr bisa langsung menyetujui. Yang menyetujui bisa mengusulkan waktu lain.",
    topic: "Topik", date: "Tanggal", time: "Jam", submit: "Kirim usulan", newDate: "Tanggal baru", newHour: "Jam baru",
    ms: { spv: "Menunggu Acct Spv", mgr: "Menunggu Acct Mgr", proposer: "Menunggu pengusul", scheduled: "Terjadwal", declined: "Ditolak" },
    ops: { approve: "Setujui", counter: "Usulkan waktu lain", decline: "Tolak", accept: "Terima" }, by: "Diusulkan oleh", noMeet: "Belum ada rapat.",
    kScopeOwn: "tugas saya", kScopeTeam: "tim yang saya lihat", kNote: "Dihitung dari tugas 35 hari terakhir. Angka harian disimpan otomatis pukul 23.50.",
    k1: "Tepat waktu, pengerjaan pertama", k2: "Revisi tepat waktu", k3: "Lolos cek pertama", k4: "Terlambat, belum selesai",
    f1: "Selesai pertama ≤ deadline ÷ tugas jatuh tempo", f2: "Revisi selesai ≤ deadline revisi ÷ revisi jatuh tempo", f3: "Dicek tanpa dikembalikan ÷ semua yang sudah dicek", f4: "Tugas terbuka melewati deadline", k5: "Perlu koreksi", f5: "Kali dikembalikan untuk diperbaiki (tetap tepat waktu)", k6: "Belum dikerjakan", f6: "Done dibatalkan pemeriksa, dihitung terlambat (35 hari)", hFix: "Koreksi", hFd: "Belum dikerjakan", hAb: "Di-approve lalu ditolak", pilot: "Masa pilot sampai {d}: koreksi dan belum dikerjakan dicatat, tetapi belum dipakai untuk evaluasi.",
    of: "dari", noData: "Belum ada data", people: "Per orang", hName: "Nama", hPos: "Posisi", hDue: "Jatuh tempo", hOn: "Tepat", hLate: "Terlambat", hOd: "Lewat, terbuka", hPct: "% tepat",
    tgOff: "Telegram belum terhubung", logout: "Keluar", loading: "Memuat…", retry: "Coba lagi", errLoad: "Data tidak bisa dimuat. Periksa koneksi lalu coba lagi.",
    loginTitle: "Masuk ke Tracker", loginTg: "Di HP: buka bot lalu tekan tombol Buka aplikasi.", loginPc: "Di komputer: kirim /login ke bot, lalu klik tautan yang dikirim. Tautan berlaku 15 menit.",
    openBot: "Buka bot Telegram", notLinked: "Akun Telegram ini belum terhubung. Buka tautan undangan dari Acct Mgr terlebih dahulu.", linkExpired: "Tautan masuk sudah tidak berlaku. Kirim /login lagi ke bot.",
    saved: "Tersimpan.", errGeneric: "Gagal menyimpan. Coba lagi.", needNote: "Tulis alasannya di catatan sebelum mengembalikan tugas.",
    // settings
    sPeople: "Orang dan posisi", posHint: "Mengganti posisi otomatis mengubah pemeriksa dan akses lihat orang tersebut.", hTg: "Telegram", tgYes: "Terhubung", invite: "Tautan undangan", copy: "Salin", copied: "Tersalin", newInvite: "Link undangan baru", deactivate: "Nonaktifkan",
    addPerson: "Tambah orang", fName: "Nama", fPos: "Posisi", sPos: "Daftar posisi", hHolder: "Diisi oleh", vacant: "Kosong", addPos: "Tambah posisi", fLevel: "Level", lvName: { 1: "Staff", 2: "Jr. Spv", 3: "Spv", 4: "Manager" },
    sTask: "Tasklist", taskNote: "Tugas rutin dibuat otomatis 7 hari ke depan, hanya pada hari kerja. Tugas sekali langsung dibuat.", hTitle: "Tugas", hTo: "Untuk", hSched: "Jadwal", hDl: "Jam", hCk: "Level cek", hMode: "Mode",
    freq: { once: "Sekali", d: "Harian", w: "Mingguan", m: "Bulanan" }, mode: { any: "Salah satu", all: "Semua" }, dom: "tanggal", addTask: "Tambah tugas", fTi: "Judul tugas", fTo: "Untuk", optPos: "Posisi", optPer: "Orang",
    fMode: "Mode jika lebih dari 1 orang", fFreq: "Frekuensi", fLv: "Level cek", lvOpt: ["Tanpa cek", "1 level", "2 level", "3 level"], del: "Hapus", fDateHint: "Sekali: tanggal deadline. Berulang: mulai tanggal ini. Kalau jatuh di Sabtu, Minggu atau hari libur, deadline dimajukan (ke tanggal lebih awal) ke hari kerja sebelumnya, dengan catatan.", fWd: "Tiap hari", fDom: "Tiap tanggal", fStart: "Mulai", domNote: "Tanggal 29–31: bulan yang lebih pendek memakai tanggal terakhirnya.", shifted: (dt) => `Dimajukan dari ${dt} karena hari libur`, rMonthly: "Tiap bulan (tanggal tertentu)", rWeeklyD: (dn) => `Tiap ${dn}`, rMonthlyD: (n) => `Tiap tanggal ${n}`,
    sXl: "Upload tasklist dari Excel", xlNote: "Unduh template, isi sheet Tasklist, lalu unggah. Pratinjau dan kesalahan per baris tampil sebelum disimpan.", dlTpl: "Unduh template Excel", upLabel: "Unggah file .xlsx",
    hRow: "Baris", hStatus: "Status", stOk: "Siap", beTitle: "Edit massal per jenis tugas", beHint: "Ubah semua tugas terbuka dengan judul yang sama: tambah atau hapus PIC, atau ganti deadline. Tiap tugas tetap dicek aturannya; yang gagal dilaporkan.", beTask: "Jenis tugas", beAdd: "Tambah PIC", beRem: "Hapus PIC", beDate: "Deadline baru", beGo: (n) => `Terapkan ke ${n} tugas`, notReadyDash: (n) => `Pemeriksa belum aktif: ${n}. Selama belum Telegram atau password, cek tugas melompati mereka ke atasan berikutnya.`, openTeam: "Buka Tim", cbTask: "Per tugas", cbPerson: "Per orang", cbPend: (n) => `belum Done (${n})`, cbOk: (n) => `Setujui (${n})`, cbAll: (n) => `Setujui semua (${n})`, plNew: "Tambah", plTask: "Tugas", plTaskH: "Tugas untuk tim", plEvent: "Event", plEventH: "Acara untuk orang atau seksi", plMeet: "Meeting", plMeetH: "Ajukan meeting ke atasan", plLeave: "Cuti", plLeaveH: "Ajukan cuti", plRem: "Pengingat", plRemH: "Pengingat Telegram untuk saya atau orang lain", impAll: (n) => `untuk ${n} orang`, stSkip: "Dilewati, baris contoh", impBtn: "Simpan baris yang siap", cancel: "Batal", impBad: "File tidak bisa dibaca. Pastikan memakai template .xlsx.", impSaved: "tugas disimpan.",
    sEv: "Event", hWhen: "Waktu", hEv: "Event", hAud: "Untuk", aud: { all: "Semua orang", AR: "Tim AR dan atasannya", INV: "Tim Inventory dan atasannya", GL: "Acct Spv dan Acct Mgr", AUDIT: "Tim Audit dan atasannya" }, addEv: "Tambah event",
    sRule: "Pengingat otomatis (Telegram)", ruleNote: "Dikirim pribadi ke Telegram tiap penerima. Tidak dikirim pada Sabtu, Minggu, libur nasional dan cuti bersama. Khusus pengingat sebelum hari libur: cuti bersama dihitung hari biasa.", when: { work: "Setiap hari kerja", pre: "1 hari sebelum Sabtu-Minggu atau tanggal merah (cuti bersama tidak dihitung)" }, builtin: "Bawaan", hMsg: "Pesan", hWho: "Penerima", addRule: "Tambah pengingat", fWhen: "Kapan",
    sHol: "Hari libur dan cuti bersama", holNote: "Sumber: SKB 3 Menteri 2026 dan 2027. Tugas dan pengingat tidak dibuat pada tanggal ini.", holType: { nat: "Libur nasional", cb: "Cuti bersama" }, hType: "Jenis", addHol: "Tambah tanggal",
    sApp: "Alamat aplikasi", appNote: "Alamat Cloudflare aplikasi ini. Dipakai untuk tombol di bot dan tautan masuk.", lang: "Bahasa" },
};
T.en = { ...T.id, app: "Accounting Team Tracker", sHealth: "System health", rTitle: "Reminders", rMsg: "Reminder text", rFor: "For", rMe: "Myself", rRep: "Repeat", rOnce: "Once", rDaily: "Every working day", rWeekly: "Every week (fixed day)", rHint: "Reminders arrive in Telegram. For someone else, their superior approves it first, unless you are their superior.", rSave: "Save reminder", rSaved: "Reminder saved.", rPend: "Saved, waiting for their superior to approve.", rApprove: "Waiting for your approval", rMine: "My reminders", rOthers: "Set by me for others", rNone: "No reminders yet.", rCancel: "Cancel", rCancelQ: "Cancel this reminder?", rYes: "Approve", rNo: "Decline", rSt: { active: "Active", pending: "Waiting for approval", done: "Sent", rejected: "Declined" }, rBy: "from", rTo: "for", sBak: "Google Drive backup", bakNote: "A full snapshot of all data is pulled every night by an Apps Script in your Google account and saved to Drive. The key is shown once; keep it in Apps Script, never send it by chat.", bakLast: "Last backup", bakNever: "Never", bakNew: "Create a new key", bakRe: "The old key stops working right away. Continue?", bakKey: "Backup key (shown once)", bakUrl: "Export address", bakCopy: "Copy", bakOwner: "Only the Acct Mgr can create the key.", hQuota: "Quota", hNote: "Use of the Supabase free quotas by this app, measured by the app itself, with a month-end forecast. A Telegram alert is sent automatically when a forecast passes 70%.", hQ: { egress: "Egress (data out)", calls: "Function calls", db: "Database size" }, hUsed: "Used this month", hFc: "Month-end forecast", hLimit: "Budget", hStat: { ok: "OK", watch: "Watch", act: "Act" }, hDbNote: "Per project, not per organisation.", hGrowth: "Growth per month", hRunway: "Months until 80% full", hNoGrowth: "Not enough data yet (needs 7 days)", hEg: "Data out per day (30 days)", hCalls: "Calls per day (30 days)", hActive: "People active per day", hErr: "Errors (last 14 days)", hNoErr: "No errors.", hRough: "Less than 7 days of data, the forecast is rough.", hShare: "Share of the organisation quota for this app", hShareNote: "Egress and function calls are shared with the rmb-ops-portal project. 0.5 = half.", hSince: "Measured since", hHow: "Forecast = used this month + average of the last 14 days × days left in the month.", loadingLog: "Loading history…", optMany: "Pick people (one or more)", pickPeople: "Pick one or more people", needPeople: "Pick at least one person.", addPic: "Add person", removePic: "Remove person", modeNow: "Mode", none2: "None", sMaint: "Maintenance & releases", gTasks: "Tasks", gTeam: "Team", gCal: "Calendar & reminders", gSys: "System", maintNote: "During maintenance only admins can sign in (to test). Reminders still go out. The team is not told in advance; they only see the notice if they open the app or bot during the window. You get a Telegram note that day. A planned window starts and ends by itself.", maintOn: "Maintenance on until", maintOff: "No maintenance running.", maintStart: "Start now (30 minutes)", maintStop: "End maintenance", maintPlanned: "Planned", maintPlan: "Schedule", maintFrom: "From", maintTo: "To", maintCancel: "Cancel plan", maintTitle: "The app is under maintenance", maintBody: "Please try again after the time above. Telegram reminders still go out.", maintUntil: "Until", maintAdmin: "Maintenance is on until {t}. Only admins can sign in.", cMenu: "Personal data", cSubmit: "Save and continue", cNeedAck: "Tick that you have read the notice first.", cNeedChoice: "Choose I agree or I do not agree for the accuracy evaluation.", cVer: "Version", cChanged: "This notice has changed since you last read it. Please read it and choose again.", cStatus: "Your consent status", cAt: "Chosen", cAccOn: "Accuracy metrics may be used for performance evaluation", cAccOff: "Accuracy metrics are not used for performance evaluation", cSwitchOn: "Change to agree", cSwitchOff: "Withdraw consent", cSwitchQ: "Change your accuracy-evaluation choice? It applies from now.", cExport: "Download my data", cExportNote: "A JSON file with all data about you in this app. If the button does not work inside Telegram, open the app in a browser.", cRead: "Read the full notice", cHide: "Hide the notice", sConsent: "Personal data consent", cNone: "Not chosen yet", cOld: "old version", cYes: "Agree", cNo: "Do not agree", hAcc: "Evaluation consent", cAdminNote: "For people who do not agree: their accuracy metrics are still recorded but must not be used to evaluate their performance. The choice can change at any time; the latest one applies.", cSaved: "Choice saved.", pwMenu: "Username & password", pwTitle: "Username and password", pwIntro: "Optional. Lets you sign in from any browser without Telegram. Telegram sign-in keeps working.", fUser: "Username", fCur: "Current password", fNew: "New password", fNew2: "Repeat new password", pwHint: "At least 10 characters, must not contain your username.", pwSave: "Save", pwSaved: "Saved. Your other devices were signed out.", pwMismatch: "The two new passwords are different.", pwErr: { username: "Username: 3–32 characters, lowercase letters, numbers, dot, dash or underscore.", password_length: "Password must be 10–128 characters.", password_has_username: "Password must not contain the username.", current_password: "Current password is wrong.", username_taken: "That username is already taken." }, loginPw: "Or sign in with username and password", signIn: "Sign in", pwInvalid: "Wrong username or password.", pwLocked: "Too many wrong attempts. Try again in 15 minutes.", hLogin: "Password login", pwReset: "Reset password", pwNone: "Not set", pwResetQ: "Reset password", back: "Back", eyebrow: "ACCOUNTING TEAM", newTask: "Task", menu: "Menu", tlDone: "Worked on", tlReturned: "Needs correction", tlUndone: "Not done", tlClosed: "Closed", tlWait: "waiting", tlNow: "now", tToday: "Today", tTasks: "All tasks", tMeet: "Meetings", tKpi: "KPI", tSet: "Settings", theme: "Theme",
  mOver: "Overdue", mToday: "Due today", mCheck: "Waiting for my check", mMeet: "Meetings waiting for me", gOver: "Overdue", gToday: "Today", gCheck: "Waiting for my check", gNext: "Upcoming", none: "None.",
  st: { todo: "To Do", done: "Done, waiting for check", returned: "Revision requested", checked: "Checked" }, changed: "Changed", revDue: "Revision deadline", checkedAt: "Checked", late: "late", onTime: "on time", checker: "Check",
  detail: "Task detail", close: "Close detail", pic: "Assignee", allMode: "everyone must finish", section: "Section", recurring: "Recurring", yes: "Yes", no: "No", checks: "Checks", noCheck: "No check", times: "Times",
  kpiDue: "Deadline for KPI", firstDone: "First done", revDone: "Revision done", part: "Part", note: "Note", notePh: "Optional. Required when sending a task back.", opt: "Optional", retTime: "Revision deadline time",
  retHint: "Default 17:30. If less than 2 hours are left, the deadline moves to the same time on the next working day.", markDone: "Mark done", checkPass: "Approve, pass on", checkClose: "Approve, close", giveBack: "Needs correction", undone: "Not done", undoneConfirm: "Yes, mark as not done", undoneWarn: "The first Done is voided and the task counts as late for the people chosen. Use this only when the work must be redone from scratch. If fixing is enough, choose Needs correction.", undoneWho: "Who did not do it?", fdRevert: "Change to correction", fdRevertQ: "Change this call to a correction? The first Done counts as on time again.", fdList: "\"Not done\" calls", tlRedo: "Redo", direct: "Approve directly",
  waitFor: "Waiting for check by", closedTxt: "This task is closed.", viewOnly: "View only. No action for you.", leave: "Checkers who are not active yet (no Telegram or password) are skipped; the check moves up a level.", inactive: "inactive", swapFrom: "→",
  errs: { too_many: "At most 50 active reminders per person.", message: "Write the reminder text.", date: "Fill in the date and time.", already_done: "This task was already handled (maybe a double tap, or someone else was first). Data refreshed.", not_workday: "That date is a weekend or holiday. Pick a working day.", past: "That time has passed. Pick a future time.", person: "Not a valid replacement for this task.", has_history: "This person already has history (sign-in, finished tasks or leave), so cannot be deleted. Use Deactivate.", open_work: "This person still has open tasks or routine templates. Choose a replacement first.", forbidden: "You do not have access to this action.", busy: "Please wait, the previous request is still running.", consent_required: "Read and answer the personal data notice first.", consent_version: "The notice has changed. Reload the page.", consent_ack: "Tick that you have read the notice first.", consent_choice: "Choose I agree or I do not agree." },
  moveTo: "Move tasks to", noMove: "— no replacement —", doDeact: "Deactivate now", delPerson: "Delete", doDelete: "Delete permanently", delQ: "Delete permanently (cannot be undone)", cancel: "Cancel", movedTxt: (n, m) => `Done. ${n} tasks and ${m} templates moved.`,
  notReady: "Checkers not active yet (no Telegram or password):", notReadyHint: "Until they are active, their checks move up a level automatically. Send the invite link from the table below.", adminBadge: "admin", history: "History", system: "System",
  editTitle: "Change task", newDl: "New deadline", newTime: "Time (empty = 17:30)", newPic: "Change assignee", keep: "No change", save: "Save changes", calTitle: "Calendar", srcTeam: "Team meeting", srcEv: "Team event", srcRule: "Reminder",
  propose: "Propose a meeting", flow: "Flow: proposer, then Acct Spv, then Acct Mgr. The Acct Mgr can approve directly. Approvers can suggest another time.", topic: "Topic", date: "Date", time: "Time", submit: "Send proposal", newDate: "New date", newHour: "New time",
  ms: { spv: "Waiting for Acct Spv", mgr: "Waiting for Acct Mgr", proposer: "Waiting for proposer", scheduled: "Scheduled", declined: "Declined" }, ops: { approve: "Approve", counter: "Suggest another time", decline: "Decline", accept: "Accept" },
  by: "Proposed by", noMeet: "No meetings yet.", kScopeOwn: "my tasks", kScopeTeam: "teams I can see", kNote: "Calculated from the last 35 days of tasks. Daily figures are saved automatically at 23:50.",
  k1: "On time, first attempt", k2: "Revisions on time", k3: "Passed first check", k4: "Overdue, still open", f1: "First done ≤ deadline ÷ tasks due", f2: "Revision done ≤ revision deadline ÷ revisions due", f3: "Checked without return ÷ all checked", f4: "Open tasks past deadline", k5: "Needs correction", f5: "Times sent back to fix (still on time)", k6: "Not done", f6: "Done voided by a checker, counted late (35 days)", hFix: "Corrections", hFd: "Not done", hAb: "Approved, then rejected", pilot: "Pilot until {d}: corrections and not-done calls are recorded but not yet used for evaluation.",
  of: "of", noData: "No data yet", people: "By person", hName: "Name", hPos: "Position", hDue: "Due", hOn: "On time", hLate: "Late", hOd: "Open overdue", hPct: "% on time", tgOff: "Telegram not connected", logout: "Sign out",
  loading: "Loading…", retry: "Try again", errLoad: "Data could not be loaded. Check the connection and try again.", loginTitle: "Sign in to Tracker", loginTg: "On your phone: open the bot and tap Open the app.",
  loginPc: "On a computer: send /login to the bot, then click the link it sends. The link is valid for 15 minutes.", openBot: "Open the Telegram bot", notLinked: "This Telegram account is not linked yet. Open the invite link from the Acct Mgr first.",
  linkExpired: "This sign-in link has expired. Send /login to the bot again.", saved: "Saved.", errGeneric: "Could not save. Try again.", needNote: "Write the reason in the note before sending the task back.",
  sPeople: "People and positions", posHint: "Changing a position also changes who checks that person and what they can see.", tgYes: "Connected", invite: "Invite link", copy: "Copy", copied: "Copied", newInvite: "New invite link", deactivate: "Deactivate",
  addPerson: "Add person", fName: "Name", fPos: "Position", sPos: "Positions", hHolder: "Held by", vacant: "Vacant", addPos: "Add position", sTask: "Task list", taskNote: "Recurring tasks are created 7 days ahead, on working days only. One-off tasks are created at once.",
  hTitle: "Task", hTo: "For", hSched: "Schedule", hDl: "Time", hCk: "Check level", freq: { once: "One-off", d: "Daily", w: "Weekly", m: "Monthly" }, mode: { any: "Anyone", all: "Everyone" }, dom: "day", addTask: "Add task", fTi: "Task title", fTo: "For",
  optPos: "Position", optPer: "Person", fMode: "Mode if more than one person", fFreq: "Frequency", fLv: "Check level", lvOpt: ["No check", "1 level", "2 levels", "3 levels"], del: "Delete",
  fDateHint: "One-off: deadline date. Repeating: starts on this date. If it lands on a Saturday, Sunday or holiday, the deadline moves earlier, to the working day before (with a note).", fWd: "Every", fDom: "Every month on day", fStart: "Starts", domNote: "Days 29–31: shorter months use their last day.", shifted: (dt) => `Moved earlier from ${dt} (holiday)`, rMonthly: "Every month (fixed date)", rWeeklyD: (dn) => `Every ${dn}`, rMonthlyD: (n) => `Every month on day ${n}`, sXl: "Upload a task list from Excel", xlNote: "Download the template, fill the Tasklist sheet, then upload it. You see a preview and errors per row before saving.",
  dlTpl: "Download Excel template", upLabel: "Upload .xlsx file", hRow: "Row", stOk: "Ready", beTitle: "Bulk edit by task kind", beHint: "Change every open task with the same title: add or remove a person, or move the deadline. Each task is still checked; failures are reported.", beTask: "Task kind", beAdd: "Add person", beRem: "Remove person", beDate: "New deadline", beGo: (n) => `Apply to ${n} tasks`, notReadyDash: (n) => `Checkers not active: ${n}. Until they have Telegram or a password, task checks skip them and go to the next superior.`, openTeam: "Open Team", cbTask: "By task", cbPerson: "By person", cbPend: (n) => `not Done yet (${n})`, cbOk: (n) => `Approve (${n})`, cbAll: (n) => `Approve all (${n})`, plNew: "Add", plTask: "Task", plTaskH: "A task for the team", plEvent: "Event", plEventH: "An event for people or a section", plMeet: "Meeting", plMeetH: "Propose a meeting to your superior", plLeave: "Leave", plLeaveH: "Request leave", plRem: "Reminder", plRemH: "Telegram reminder for me or someone else", impAll: (n) => `for ${n} people`, stSkip: "Skipped, example row", impBtn: "Save ready rows", cancel: "Cancel", impBad: "The file could not be read. Use the .xlsx template.", impSaved: "tasks saved.",
  sEv: "Events", hWhen: "When", hEv: "Event", hAud: "For", aud: { all: "Everyone", AR: "AR team and supervisors", INV: "Inventory team and supervisors", GL: "Acct Spv and Acct Mgr", AUDIT: "Audit team and supervisors" }, addEv: "Add event",
  sRule: "Automatic reminders (Telegram)", ruleNote: "Sent privately on Telegram. Never sent on weekends, national holidays or collective leave. Exception: pre-holiday reminders treat collective leave as an ordinary day.", when: { work: "Every working day", pre: "1 day before a weekend or national holiday (collective leave not counted)" }, builtin: "Built-in",
  hMsg: "Message", hWho: "Recipients", addRule: "Add reminder", fWhen: "When", sHol: "Holidays and collective leave", holNote: "Source: SKB 3 Menteri 2026 and 2027. No tasks or reminders on these dates.", holType: { nat: "National holiday", cb: "Collective leave" }, hType: "Type",
  addHol: "Add date", sApp: "App address", appNote: "This app's Cloudflare address. Used for bot buttons and sign-in links.", lang: "Language" };
Object.assign(T.id, {
  st: { ...T.id.st, todo: "Belum selesai" }, gMine: "Perlu tindakan saya", gTeamOver: "Tim: terlambat", gTeamToday: "Tim: jatuh tempo hari ini", gNext2: "Mendatang (7 hari)", gNext3: (n) => n === "all" ? "Mendatang (semua)" : `Mendatang (${n} hari)`, nrL: "Rentang", nrO: { 7: "7 hari", 30: "30 hari", all: "Semua" }, calTk: (n) => `${n} tugas jatuh tempo`, grpN: (n, u) => `${n} ${u ? "outlet" : "tugas"}`, grpDone: (n) => `${n} sudah Done`, grpOpen: (n) => `${n} belum selesai`, grpOpenH: "Belum selesai", grpDoneH: "Sudah selesai", plan: "Terjadwal", dupRep: (n, f) => `Judul ini muncul di ${n} baris dengan frekuensi ${f}. Setiap baris berulang sendiri-sendiri. Kalau maksudnya sekali per tanggal (mis. tiap bulan beda PIC), isi Frekuensi = Sekali. Kalau PIC bergantian dengan jadwal tetap, cukup 1 baris: semua nama di "Untuk nama" dan Mode = Bergilir.`, planNote: "Terjadwal · tugas dibuat otomatis 7 hari sebelumnya", rot: "Bergilir", rotNote: "Bergilir: tiap kemunculan ke orang berikutnya sesuai urutan centang.", rotOrder: "Urutan giliran", allTk: "Tugas terbuka", closedTk: "Sudah ditutup", grpLate: (n) => `${n} terlambat`, later: (n) => `${n} tugas lebih jauh ada di Kelola › Tugas.`,
  tTasksS: "Semua", tSetS: "Atur", undoBtn: "Batalkan", doneSaved: "Ditandai selesai.", undoDone: "Done dibatalkan.",
  mReq: "Permintaan menunggu saya", mReqS: "Permintaan untuk saya", rqExt: "Perpanjangan", rqPick: "Atur", qDone: "Selesai", moreN: (n, all) => `Tampilkan ${n} lagi (sisa ${all})`, vMine: "Tugas saya", vSect: "Seksi saya", vRng: "Semua tanggal", noteRet: "wajib saat mengembalikan", editTag: "deadline, PIC", oneEdit: "Ubah judul dan level cek", oneDel: "Hapus tugas", seeL: "Lihat daftar",
  vView: "Tampilan", vPick: "Pilih banyak", vAll: "Semua", vFilter: "Filter", vReset: "Hapus filter", vExt: "Perpanjangan deadline", vSec: "Semua seksi", vFrom: "Dari tanggal", vTo: "Sampai tanggal", vAg: "Agenda & rapat", vAgMore: (n) => `${n} lagi di Agenda`,
  rngLbl: "Rentang deadline", rngAll: "Semua", rngNote: "deadline dalam rentang ini, termasuk yang terlambat; tugas rutin muncul 7 hari sebelum deadline", srch: "Cari judul tugas", fltPerson: "Semua orang", fltStatus: "Semua status", found: (n) => `${n} tugas`,
  extTitle: "Minta perpanjangan", extDate: "Deadline baru", extReason: "Alasan", extSend: "Kirim permintaan", extSent: "Permintaan terkirim ke atasan.", extPend: "Menunggu persetujuan perpanjangan", extCancel: "Batalkan permintaan",
  extWait: "Perpanjangan menunggu persetujuan Anda", extOk: "Setujui", extNo: "Tolak", extApproved: "Disetujui", extRejected: "Ditolak", extFrom: "dari",
  newLead: "Tugas baru untuk tim", newLeadNote: "Tugas sekali untuk staf di seksi Anda. Tugas rutin dibuat Acct Mgr.", close2: "Tutup",
  tplEdit: "Ubah", tplSave: "Simpan template", tplNote: "Berlaku untuk tugas yang belum dibuat. Tugas yang sudah ada tidak berubah.",
  sLeave: "Cuti", leaveNote: "Selama cuti: dilewati sebagai pemeriksa (cek naik ke level berikutnya), tidak dibuatkan tugas rutin, tidak dikirimi pesan tugas, dan tidak ada baris KPI.", leaveFrom: "Dari", leaveTo: "Sampai", leaveAdd: "Simpan cuti", onLeave: "cuti",
  posMulti: (n) => `Posisi ini dipegang ${n} orang. Semuanya jadi PIC di satu tugas. Pilih mode "Semua" kalau semua wajib Done, atau pilih orang tertentu.`,
});
Object.assign(T.id, {
  tDash: "Dashboard", tManage: "Kelola", tReport: "Laporan", tSetS2: "Atur", subTasks: "Tugas", subAgenda: "Agenda", subRem: "Pengingat", subCal: "Kalender",
  agTitle: "Agenda", agMine: "Agenda saya, 7 hari ke depan", agSee: "Lihat agenda", agNone: "Tidak ada agenda.", kEvent: "Kegiatan", kMeet: "Rapat", forMe: "untuk saya", agF: ["Semua", "Tugas", "Rapat & kegiatan"], kTask: "Tugas", dueL: "jatuh tempo", agLate: "Terlambat", moreNext: (n) => `${n} lagi dalam rentang ini: buka Agenda`, agMore: (n) => `Tampilkan ${n} lagi`, agMoreTk: (n) => `${n} tugas lagi: pakai filter Tugas.`,
  evNew: "Event baru", evEditT: "Ubah event", evFor: "Untuk", evAll: "Semua orang (ALL)", evPeople: "Orang tertentu", evPos: "Posisi", evNeed: "Pilih minimal 1 orang atau 1 posisi.", evSave: "Simpan event", evEdit: "Ubah", evDel: "Hapus", evDelQ: "Hapus event ini?",
  evNote: "Semua orang bisa melihat event. Pengingat (pagi hari H dan sore H-1) hanya untuk orang yang dituju.", evLead: "Jr Spv: hanya untuk orang atau posisi di seksi Anda (termasuk Spv dan Mgr).",
  meetSec: "Usulan rapat", calMonth: "Bulan", calYear: "Tahun", prev: "Sebelumnya", next: "Berikutnya", holiday: "Libur",
  evTitleL: "Judul", evDateL: "Tanggal", evTimeL: "Jam", evNoteL: "Catatan (opsional)", meTitle: "Akun saya", meLang: "Bahasa", rngAll2: "Semua",
});
Object.assign(T.en, {
  tDash: "Dashboard", tManage: "Manage", tReport: "Report", tSetS2: "Settings", subTasks: "Tasks", subAgenda: "Agenda", subRem: "Reminders", subCal: "Calendar",
  agTitle: "Agenda", agMine: "My agenda, next 7 days", agSee: "Open agenda", agNone: "Nothing on the agenda.", kEvent: "Event", kMeet: "Meeting", forMe: "for me", agF: ["All", "Tasks", "Meetings & events"], kTask: "Task", dueL: "due", agLate: "Overdue", moreNext: (n) => `${n} more in this range: open Agenda`, agMore: (n) => `Show ${n} more`, agMoreTk: (n) => `${n} more tasks: use the Tasks filter.`,
  evNew: "New event", evEditT: "Edit event", evFor: "For", evAll: "Everyone (ALL)", evPeople: "Specific people", evPos: "Positions", evNeed: "Pick at least 1 person or 1 position.", evSave: "Save event", evEdit: "Edit", evDel: "Delete", evDelQ: "Delete this event?",
  evNote: "Everyone can see events. Reminders (morning of the day and the evening before) go only to the people it is for.", evLead: "Jr Spv: only people or positions in your section (Spv and Mgr included).",
  meetSec: "Meeting proposals", calMonth: "Month", calYear: "Year", prev: "Previous", next: "Next", holiday: "Holiday",
  evTitleL: "Title", evDateL: "Date", evTimeL: "Time", evNoteL: "Note (optional)", meTitle: "My account", meLang: "Language", rngAll2: "All",
});
Object.assign(T.id, {
  bPick: "Pilih", bDone: "Selesai", bAll: "Pilih semua", bNone: "Batal pilih", bCheck: "Setujui", bDoneQ: (n) => `Tandai ${n} tugas selesai?`, bCheckQ: (n) => `Setujui ${n} tugas? Pastikan sudah Anda periksa.`, bRes: (ok, f) => `${ok} berhasil${f ? `, ${f} dilewati (sudah berubah)` : ""}.`, bApproveAll: (n) => `Setujui semua (${n})`,
  subLeave: "Cuti", lvAsk: "Ajukan cuti", lvFrom: "Dari", lvTo: "Sampai", lvNote: "Keterangan", lvSug: "Saran pengganti (semua outlet & tugas)", lvSugUnit: "Saran per outlet (opsional)", lvNone: "— tidak ada —",
  lvSend: "Kirim pengajuan", lvMine: "Cuti saya", lvTeam: "Cuti tim (disetujui & menunggu)", lvTeamNone: "Belum ada cuti tim yang disetujui atau menunggu.", lvAskBtn: "Ajukan cuti", lvClose: "Tutup form", lvDecide: "Perlu keputusan Anda", lvSettle: "Atur pengganti", lvOk: "Setujui", lvNo: "Tolak", lvCancel: "Batalkan", lvEnd: "Akhiri lebih cepat", lvEndTo: "Hari terakhir cuti",
  lvSt: { pending: "Menunggu", approved: "Disetujui", rejected: "Ditolak", cancelled: "Dibatalkan" }, lvBy: "Approver", lvUseSug: "Pakai semua saran", lvSave: "Simpan pengganti", lvOpen: (n) => `${n} belum diatur`, lvDone: "Semua sudah diatur",
  lvHelp: "Atasan memutuskan. Setelah disetujui, atasan memilih pengganti; sampai dipilih, pekerjaan Anda ke atasan. Cuti mundur (sakit) maks. 2 hari kerja.", lvSettleHelp: "Sampai dipilih, pekerjaan di baris itu masuk ke Anda. Hari yang sudah lewat tidak perlu pengganti.",
  lvHalf: "Durasi", lvFull: "Sehari penuh", lvAm: "½ hari pagi", lvPm: "½ hari siang", lvHalfNote: "Cuti ½ hari tidak memindahkan pekerjaan; tugas hari itu tetap Anda.", hCov: "Cover",
  lvAway: "cuti", lvOther: "seksi lain", lvSugL: "saran", lvWarn: "Beban tinggi", lvRow: "Outlet / tugas", lvUnitsMine: "Outlet saya",
  sUnits: "Outlet & PIC", unitsNote: "Pemilik tiap outlet per seksi. Tugas per outlet dibuat untuk pemilik; saat cuti ke penggantinya. Outlet tanpa PIC tidak dibuatkan tugas per outlet.", unitActive: "Aktif", unitNone: "— belum ada PIC —", perUnit: (s) => `Per outlet · ${s} (sesuai PIC outlet)`,
});
Object.assign(T.en, {
  bPick: "Select", bDone: "Done", bAll: "Select all", bNone: "Clear", bCheck: "Approve", bDoneQ: (n) => `Mark ${n} tasks done?`, bCheckQ: (n) => `Approve ${n} tasks? Make sure you checked them.`, bRes: (ok, f) => `${ok} done${f ? `, ${f} skipped (changed)` : ""}.`, bApproveAll: (n) => `Approve all (${n})`,
  subLeave: "Leave", lvAsk: "Request leave", lvFrom: "From", lvTo: "To", lvNote: "Note", lvSug: "Suggested cover (all units & tasks)", lvSugUnit: "Suggestion per unit (optional)", lvNone: "— none —",
  lvSend: "Send request", lvMine: "My leave", lvTeam: "Team leave (approved & pending)", lvTeamNone: "No approved or pending team leave yet.", lvAskBtn: "Request leave", lvClose: "Close form", lvDecide: "Waiting for your decision", lvSettle: "Set covers", lvOk: "Approve", lvNo: "Decline", lvCancel: "Cancel", lvEnd: "End early", lvEndTo: "Last day of leave",
  lvSt: { pending: "Pending", approved: "Approved", rejected: "Declined", cancelled: "Cancelled" }, lvBy: "Approver", lvUseSug: "Use all suggestions", lvSave: "Save covers", lvOpen: (n) => `${n} not set`, lvDone: "All covers set",
  lvHelp: "Your superior decides. After approval they pick covers; until then your work goes to them. Backdated (sick) leave: up to 2 working days.", lvSettleHelp: "Until a cover is picked, that row's work comes to you. Past days need no cover.",
  lvHalf: "Length", lvFull: "Full day", lvAm: "½ day morning", lvPm: "½ day afternoon", lvHalfNote: "Half-day leave moves no work; that day's tasks stay yours.", hCov: "Cover",
  lvAway: "on leave", lvOther: "other section", lvSugL: "suggested", lvWarn: "High load", lvRow: "Unit / task", lvUnitsMine: "My units",
  sUnits: "Units & owners", unitsNote: "Owner of each unit per section. Per-unit tasks go to the owner, or their cover during leave. Units with no owner get no per-unit task.", unitActive: "Active", unitNone: "— no owner —", perUnit: (s) => `Per unit · ${s} (by unit owner)`,
});
Object.assign(T.id.errs, { leave_overlap: "Sudah ada cuti di tanggal itu.", leave_half: "Cuti ½ hari hanya untuk satu tanggal.", leave_backdate: "Cuti mundur maksimal 2 hari kerja. Minta atasan mencatatnya.", leave_long: "Maksimal 60 hari.", leave_started: "Cuti sudah mulai. Pakai 'Akhiri lebih cepat'.", cover_self: "Pengganti tidak boleh orang yang cuti.", cover_person: "Pengganti harus orang yang sudah terhubung (bukan placeholder).", cover_away: "Pengganti itu juga cuti di tanggal tersebut.", cover_section: "Pengganti dari seksi lain hanya bisa dipilih Spv/Mgr.", cover_incomplete: "Tugas ini tertutup sendiri setelah semua pengganti diatur di Kelola › Cuti.", unit: "Outlet tidak dikenal." });
Object.assign(T.en.errs, { leave_overlap: "There is already leave on those dates.", leave_half: "Half-day leave is for one date only.", leave_backdate: "Backdated leave: up to 2 working days. Ask your superior to record it.", leave_long: "60 days at most.", leave_started: "The leave has started. Use 'End early'.", cover_self: "The cover cannot be the person on leave.", cover_person: "The cover must be a linked person (not a placeholder).", cover_away: "That cover is also on leave on those dates.", cover_section: "Only a Spv/Mgr can pick a cover from another section.", cover_incomplete: "This task closes by itself once every cover is set in Manage › Leave.", unit: "Unknown unit." });
Object.assign(T.id.errs, { event_target: "Pilih minimal 1 orang atau 1 posisi, atau ALL.", event: "Judul, tanggal dan jam event wajib diisi." });
Object.assign(T.en.errs, { event_target: "Pick at least 1 person or 1 position, or ALL.", event: "Event title, date and time are required." });
Object.assign(T.id.errs, { undo_late: "Sudah lewat batas waktu batal, atau sudah diperiksa.", ext_pending: "Masih ada permintaan perpanjangan yang menunggu.", ext_earlier: "Deadline baru harus setelah deadline sekarang.", reason: "Tulis alasannya.", lead_once: "Jr Spv hanya bisa membuat tugas sekali.", lead_scope: "Hanya untuk staf di seksi Anda." });
Object.assign(T.en, {
  st: { ...T.en.st, todo: "Not done yet" }, gMine: "Needs my action", gTeamOver: "Team: overdue", gTeamToday: "Team: due today", gNext2: "Upcoming (7 days)", gNext3: (n) => n === "all" ? "Upcoming (all)" : `Upcoming (${n} days)`, nrL: "Range", nrO: { 7: "7 days", 30: "30 days", all: "All" }, calTk: (n) => `${n} tasks due`, grpN: (n, u) => `${n} ${u ? "units" : "tasks"}`, grpDone: (n) => `${n} done`, grpOpen: (n) => `${n} not done`, grpOpenH: "Not done yet", grpDoneH: "Done", plan: "Scheduled", dupRep: (n, f) => `This title is on ${n} rows with frequency ${f}. Each row repeats on its own. If you meant one date per row (e.g. a different PIC each month), set Frequency = One-off. If people take turns on a fixed schedule, use 1 row: all names in "For names" and Mode = Rotating.`, planNote: "Scheduled · created automatically 7 days before", rot: "Rotating", rotNote: "Rotating: each occurrence goes to the next person, in the order ticked.", rotOrder: "Rotation order", allTk: "Open tasks", closedTk: "Closed", grpLate: (n) => `${n} late`, later: (n) => `${n} later tasks are in Manage › Tasks.`,
  tTasksS: "All", tSetS: "Settings", undoBtn: "Undo", doneSaved: "Marked done.", undoDone: "Done undone.",
  mReq: "Requests waiting for me", mReqS: "Requests for me", rqExt: "Extension", rqPick: "Arrange", qDone: "Done", moreN: (n, all) => `Show ${n} more (${all} left)`, vMine: "My tasks", vSect: "My section", vRng: "All dates", noteRet: "required when sending back", editTag: "deadline, assignee", oneEdit: "Change title and check level", oneDel: "Delete task", seeL: "See the list",
  vView: "View", vPick: "Select many", vAll: "All", vFilter: "Filters", vReset: "Clear filters", vExt: "Deadline extensions", vSec: "All sections", vFrom: "From date", vTo: "To date", vAg: "Agenda & meetings", vAgMore: (n) => `${n} more in Agenda`,
  rngLbl: "Deadline range", rngAll: "All", rngNote: "due within this range, overdue included; routine tasks appear 7 days before they are due", srch: "Search task title", fltPerson: "Everyone", fltStatus: "Any status", found: (n) => `${n} tasks`,
  extTitle: "Ask for an extension", extDate: "New deadline", extReason: "Reason", extSend: "Send request", extSent: "Request sent to your superior.", extPend: "Extension waiting for approval", extCancel: "Cancel request",
  extWait: "Extensions waiting for your approval", extOk: "Approve", extNo: "Decline", extApproved: "Approved", extRejected: "Declined", extFrom: "from",
  newLead: "New task for the team", newLeadNote: "One-off task for staff in your section. Routine tasks are set by the Acct Mgr.", close2: "Close",
  tplEdit: "Edit", tplSave: "Save template", tplNote: "Applies to tasks not created yet. Existing tasks do not change.",
  sLeave: "Leave", leaveNote: "During leave: skipped as checker (the check moves up a level), no routine tasks, no task messages, no KPI row.", leaveFrom: "From", leaveTo: "To", leaveAdd: "Save leave", onLeave: "on leave",
  posMulti: (n) => `${n} people hold this position. All of them become assignees of one task. Choose "Everyone" if all must press Done, or pick specific people.`,
});
Object.assign(T.en.errs, { undo_late: "Too late to undo, or already checked.", ext_pending: "An extension request is already waiting.", ext_earlier: "The new deadline must be after the current one.", reason: "Write the reason.", lead_once: "Jr Spv can only create one-off tasks.", lead_scope: "Only for staff in your section." });
Object.assign(T.id, {
  plXl: "Upload Excel", plXlH: "Banyak tugas atau event sekaligus dari file template", xlKind: "Jenis harus Tugas atau Event.", xlEvUnit: "Event tidak bisa 'Per outlet'.", xlKindH: "Jenis", xlTask: "Tugas", xlEv: "Event",
  xlSum: (a, b, c) => `${a} tugas, ${b} event siap${c ? `, ${c} baris bermasalah (tidak disimpan)` : ""}.`,
  xlSaved: (r) => `${r.tasks || 0} tugas dan ${r.events || 0} event disimpan${r.errors && r.errors.length ? `, ${r.errors.length} baris gagal` : ""}.`,
  xlLast: "Unggahan terakhir (7 hari)", xlCnt: (a, b) => `${a || 0} tugas, ${b || 0} event`, xlUndoBtn: "Batalkan unggahan",
  xlUndoQ: (n) => `Batalkan unggahan "${n}"? Tugas yang belum disentuh dihapus, jadwal rutin dimatikan, event dihapus. Tugas yang sudah dikerjakan tetap ada.`,
  xlUndone: (r) => `Dibatalkan: ${r.deleted || 0} tugas dihapus, ${r.templates || 0} jadwal dimatikan, ${r.events || 0} event dihapus${r.kept ? `, ${r.kept} tugas tetap ada karena sudah dikerjakan` : ""}.`,
  xlUndoNote: "Pembatalan hanya oleh pengunggah atau admin, maksimal 7 hari.", xlTitle: "Upload Excel",
});
Object.assign(T.id.errs, { xl_empty: "Tidak ada baris yang siap disimpan." });
Object.assign(T.en, {
  plXl: "Upload Excel", plXlH: "Many tasks or events at once from the template file", xlKind: "Kind must be Tugas or Event.", xlEvUnit: "An event cannot be 'Per outlet'.", xlKindH: "Kind", xlTask: "Task", xlEv: "Event",
  xlSum: (a, b, c) => `${a} tasks, ${b} events ready${c ? `, ${c} problem rows (not saved)` : ""}.`,
  xlSaved: (r) => `${r.tasks || 0} tasks and ${r.events || 0} events saved${r.errors && r.errors.length ? `, ${r.errors.length} rows failed` : ""}.`,
  xlLast: "Recent uploads (7 days)", xlCnt: (a, b) => `${a || 0} tasks, ${b || 0} events`, xlUndoBtn: "Undo upload",
  xlUndoQ: (n) => `Undo upload "${n}"? Untouched tasks are deleted, routine schedules switched off, events deleted. Tasks that already have progress stay.`,
  xlUndone: (r) => `Undone: ${r.deleted || 0} tasks deleted, ${r.templates || 0} schedules switched off, ${r.events || 0} events deleted${r.kept ? `, ${r.kept} tasks kept because work had started` : ""}.`,
  xlUndoNote: "Only the uploader or an admin can undo, within 7 days.", xlTitle: "Upload Excel",
});
Object.assign(T.en.errs, { xl_empty: "No rows are ready to save." });
Object.assign(T.id.errs, { title: "Judul wajib, maks 120 karakter.", "topic/date/time": "Isi topik, tanggal, dan jam rapat.", "date/time": "Isi tanggal dan jam.", "name/position": "Isi nama dan pilih posisi.", "id/position": "Pilih orang dan posisinya.", position: "Isi nama posisi, seksi, dan level.", rule: "Isi pesan, jam, jadwal, dan penerima aturan.", holiday: "Isi tanggal, nama, dan jenis hari libur.", share: "Isi angka 0,05 sampai 1.", url: "Alamat harus diawali https://" });
Object.assign(T.en.errs, { title: "Title is required, max 120 characters.", "topic/date/time": "Fill in the meeting topic, date and time.", "date/time": "Fill in the date and time.", "name/position": "Write the name and pick a position.", "id/position": "Pick the person and position.", position: "Write the position name, section and level.", rule: "Fill in the message, time, schedule and audience.", holiday: "Fill in the date, name and type of the holiday.", share: "Use a number from 0.05 to 1.", url: "The address must start with https://" });
// Inside Telegram the browser's confirm() may be blocked: use Telegram's own dialog there.
const ask = (msg) => { const w = tga(); if (w && w.initData && w.showConfirm && w.isVersionAtLeast && w.isVersionAtLeast("6.2")) return new Promise((r) => { try { w.showConfirm(msg, r); } catch { r(confirm(msg)); } }); return Promise.resolve(confirm(msg)); };
const wd = (date, n, hol) => { let d = date, k = 0; for (let i = 0; i < 40 && k < n; i++) { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); d = x.toISOString().slice(0, 10); const w = x.getUTCDay(); if (w && w !== 6 && !hol.has(d)) k++; } return d; };
const SEC = { AR: "AR", INV: "Inventory", GL: "GL", AUDIT: "Audit", ALL: "All" };

// ---------- API ----------
async function call(action, body = {}) {
  const r = await fetch(CFG.api, {
    method: "POST",
    headers: { "content-type": "application/json", "x-tt-session": store.get("tt_session") || "" },
    body: JSON.stringify({ action, ...body }),
  });
  const j = await r.json().catch(() => ({ error: "server" }));
  if (!r.ok) { const e = new Error(j.error || "error"); e.status = r.status; e.data = j; throw e; }
  return j;
}

// ---------- small components ----------
const Field = ({ label, children, hint }) => html`<label class="f">${label}${children}${hint ? html`<span class="subtle" style="font-weight:400">${hint}</span>` : null}</label>`;
// Kelola: one button shows the current view; the other views live in its menu (Fer, 30 Dec 2026).
function ViewMenu({ value, opts, onChange, label }) {
  const [on, setOn] = useState(false), box = useRef(null);
  useEffect(() => {
    if (!on) return;
    const out = (e) => { if (box.current && !box.current.contains(e.target)) setOn(false); };
    const key = (e) => {
      if (e.key === "Escape") { setOn(false); box.current?.querySelector(".vbtn")?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault(); const b = [...box.current.querySelectorAll(".vopt")], i = b.indexOf(document.activeElement);
      b[(i + (e.key === "ArrowDown" ? 1 : -1) + b.length) % b.length].focus();
    };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", key);
    box.current?.querySelector(".vopt.on")?.focus({ preventScroll: true });
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key); };
  }, [on]);
  const cur = opts.find((o) => o[0] === value) || opts[0], wait = opts.reduce((a, o) => a + (o[2] || 0), 0);
  return html`<div class="vmenu" ref=${box}><button class="btn vbtn" aria-haspopup="menu" aria-expanded=${on} aria-label=${label + ": " + cur[1] + (wait ? ` (${wait})` : "")} onClick=${() => setOn(!on)}><b class="grow">${cur[1]}</b><span class="chev" aria-hidden="true">▾</span></button>
    ${on ? html`<div class="vpop" role="menu" aria-label=${label}>${opts.map(([k, l, n], i) => html`<button key=${k} role="menuitemradio" aria-checked=${k === value} class=${"vopt" + (k === value ? " on" : "")} style=${`animation-delay:${i * 50}ms`} onClick=${() => { onChange(k); setOn(false); box.current?.querySelector(".vbtn")?.focus(); }}><span class="vtick" aria-hidden="true">${k === value ? "✓" : ""}</span><span class="grow">${l}</span>${n ? html`<span class="badge">${n}</span>` : null}</button>`)}</div>` : null}</div>`;
}
/** Extra fields that stay closed until tapped, drawn as a full-width dashed button so they are easy to find. */
const More = ({ label, children, force, tag }) => html`<details class="more" open=${force || undefined}><summary><span class="plus" aria-hidden="true">＋</span><b>${label}</b>${tag ? html`<em>${tag}</em>` : null}</summary><div class="morein">${children}</div></details>`;
const Sel = ({ value, onChange, opts, label }) => html`<select class="inp" aria-label=${label} value=${value} onChange=${(e) => onChange(e.target.value)}>${opts.map((o) => html`<option value=${o.v}>${o.l}</option>`)}</select>`;
const Pill = ({ k, children }) => html`<span class=${"pill p-" + k}>${children}</span>`;

function Login({ L, error, onSession }) {
  const t = T[L];
  const [u, setU] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); if (!u.trim() || !pw) return; setBusy(true); setErr("");
    try { const j = await call("auth.password", { username: u.trim().toLowerCase(), password: pw }); store.set("tt_session", j.session); onSession(); }
    catch (x) { setErr(x.status === 429 ? t.pwLocked : x.status === 401 ? t.pwInvalid : t.errLoad); setPw(""); }
    setBusy(false);
  };
  return html`<div class="login card">
    <h1 style="font-size:22px">${t.loginTitle}</h1>
    ${error ? html`<p class="err" role="alert">${error}</p>` : null}
    <p style="margin:0">${t.loginTg}</p><p style="margin:0">${t.loginPc}</p>
    <a class="btn p" style="display:inline-flex;align-items:center;text-decoration:none;align-self:flex-start" href=${"https://t.me/" + CFG.bot} rel="noopener">${t.openBot}</a>
    <form class="sep" onSubmit=${submit}>
      <b class="small">${t.loginPw}</b>
      <${Field} label=${t.fUser}><input class="inp" autocomplete="username" autocapitalize="none" spellcheck="false" value=${u} onInput=${(e) => setU(e.target.value)} /><//>
      <${Field} label="Password"><input class="inp" type="password" autocomplete="current-password" value=${pw} onInput=${(e) => setPw(e.target.value)} /><//>
      ${err ? html`<p class="err" role="alert">${err}</p>` : null}
      <div><button class="btn p" type="submit" disabled=${busy}>${t.signIn}</button></div>
    </form>
  </div>`;
}

// ---------- personal data notice (UU 27/2022, PP 33/2026) ----------
// The wording comes from the server (versioned and hashed there), so this page only renders it.
const NoticeBody = ({ n }) => html`${n.sections.map((s) => html`<h2 style="font-size:15px;margin:14px 0 4px">${s.h}</h2><ul style="margin:0;padding-left:20px">${s.p.map((x) => html`<li class="small" style="margin:3px 0">${x}</li>`)}</ul>`)}`;
const radio = "display:flex;gap:8px;align-items:flex-start;margin:6px 0";

function Consent({ d, L, setLang, onDone, logout }) {
  const t = T[L], n = d.notice[L];
  const [ack, setAck] = useState(false), [acc, setAcc] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!ack) { setErr(t.cNeedAck); return; }
    if (acc === null) { setErr(t.cNeedChoice); return; }
    setBusy(true); setErr("");
    try { await call("consent.accept", { version: d.version, ack: true, accuracy: acc }); onDone(); }
    catch (e) { setErr(t.errs[e.message] || t.errGeneric); setBusy(false); }
  };
  return html`<div class="wrap" style="max-width:760px;padding-top:20px;padding-bottom:40px"><section class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="small muted">${t.cVer} ${d.version}</span>
      <div class="seg2"><button class=${"chip" + (L === "en" ? " on" : "")} aria-label="English" onClick=${() => setLang("en")}>EN</button><button class=${"chip" + (L === "id" ? " on" : "")} aria-label="Bahasa Indonesia" onClick=${() => setLang("id")}>ID</button></div></div>
    <h1 style="font-size:20px;margin:8px 0 4px">${n.title}</h1>
    <p style="margin:0">${n.intro}</p>
    ${d.consent && d.consent.version && d.consent.version !== d.version ? html`<div class="warn" style="margin-top:10px"><b>${t.cChanged}</b></div>` : null}
    <${NoticeBody} n=${n} />
    <div class="sep">
      <label style=${radio}><input type="checkbox" checked=${ack} onChange=${(e) => setAck(e.target.checked)} /><b>${n.ack}</b></label>
      <fieldset style="border:0;padding:0;margin:14px 0 0"><legend><b>${n.accQ}</b></legend>
        <p class="small muted" style="margin:4px 0 6px">${n.accHelp}</p>
        <label style=${radio}><input type="radio" name="acc" checked=${acc === true} onChange=${() => setAcc(true)} />${n.yes}</label>
        <label style=${radio}><input type="radio" name="acc" checked=${acc === false} onChange=${() => setAcc(false)} />${n.no}</label>
      </fieldset>
      ${err ? html`<p class="err" role="alert">${err}</p>` : null}
      <div class="btns" style="margin-top:12px"><button class="btn p" disabled=${busy} onClick=${submit}>${t.cSubmit}</button><button class="btn" onClick=${logout}>${t.logout}</button></div>
    </div>
  </section></div>`;
}

function Privacy({ d, t, L, act, back }) {
  const c = d.consent || {};
  const [nt, setNt] = useState(null), [open, setOpen] = useState(false), [err, setErr] = useState("");
  const toggle = async () => { if (!nt) { try { setNt(await call("consent.notice")); } catch { setErr(t.errLoad); return; } } setOpen(!open); };
  const exp = async () => {
    setErr("");
    try {
      const j = await call("me.export");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" }));
      a.download = `tracker-data-${d.today}.json`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch { setErr(t.errGeneric); }
  };
  const flip = async () => { if (await ask(t.cSwitchQ)) act("consent.choice", { accuracy: !c.accuracy }, t.cSaved); };
  return html`<section class="card"><h2 style="font-size:16px">${t.cMenu}</h2>
    <h3 style="font-size:14px;margin:10px 0 4px">${t.cStatus}</h3>
    <div class="kv"><span>${t.cVer}</span><span>${c.version || "-"}</span></div>
    <div class="kv"><span>${t.cAt}</span><span>${fmt(c.at, L)}</span></div>
    <p style="margin:8px 0"><b class=${c.accuracy ? "" : "late"}>${c.accuracy ? t.cAccOn : t.cAccOff}</b></p>
    <div class="btns"><button class="btn" onClick=${flip}>${c.accuracy ? t.cSwitchOff : t.cSwitchOn}</button></div>
    <div class="sep"><h3 style="font-size:14px;margin:0 0 4px">${t.cExport}</h3><p class="small muted" style="margin:0 0 8px">${t.cExportNote}</p>
      <div class="btns"><button class="btn" onClick=${exp}>${t.cExport}</button><button class="btn" onClick=${toggle}>${open ? t.cHide : t.cRead}</button><button class="btn" onClick=${back}>${t.back}</button></div></div>
    ${err ? html`<p class="err" role="alert">${err}</p>` : null}
    ${open && nt ? html`<div class="sep"><h3 style="font-size:15px;margin:0">${nt.notice[L].title} · ${t.cVer} ${nt.version}</h3><p class="small">${nt.notice[L].intro}</p><${NoticeBody} n=${nt.notice[L]} /></div>` : null}
  </section>`;
}

// Each person sets their own username and password; the server never returns either.
function PwForm({ d, t, back, reload }) {
  const me = d.me;
  const [f, setF] = useState({ username: me.username || "", current: "", password: "", password2: "" }), [err, setErr] = useState(""), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setErr(""); setOk(false);
    if (f.password !== f.password2) { setErr(t.pwMismatch); return; }
    setBusy(true);
    try { await call("me.password", { username: f.username.trim().toLowerCase(), current: f.current, password: f.password }); setOk(true); setF({ ...f, current: "", password: "", password2: "" }); reload(); }
    catch (x) { setErr(t.pwErr[x.message] || t.errGeneric); }
    setBusy(false);
  };
  return html`<section class="card"><div class="kv" style="align-items:center"><h2 style="font-size:18px">${t.pwTitle}</h2><button class="btn sm" onClick=${back}>${t.back}</button></div>
    <p class="small muted" style="margin:0">${t.pwIntro}</p>
    <form style="display:flex;flex-direction:column;gap:10px;max-width:420px" onSubmit=${save}>
      <${Field} label=${t.fUser}><input class="inp" autocomplete="username" autocapitalize="none" spellcheck="false" value=${f.username} onInput=${(e) => setF({ ...f, username: e.target.value })} /><//>
      ${me.hasPassword ? html`<${Field} label=${t.fCur}><input class="inp" type="password" autocomplete="current-password" value=${f.current} onInput=${(e) => setF({ ...f, current: e.target.value })} /><//>` : null}
      <${Field} label=${t.fNew} hint=${t.pwHint}><input class="inp" type="password" autocomplete="new-password" minlength="10" value=${f.password} onInput=${(e) => setF({ ...f, password: e.target.value })} /><//>
      <${Field} label=${t.fNew2}><input class="inp" type="password" autocomplete="new-password" value=${f.password2} onInput=${(e) => setF({ ...f, password2: e.target.value })} /><//>
      ${err ? html`<p class="err" role="alert">${err}</p>` : null}
      ${ok ? html`<p class="ok" role="status">${t.pwSaved}</p>` : null}
      <div><button class="btn p" type="submit" disabled=${busy}>${t.pwSave}</button></div>
    </form>
  </section>`;
}


// ---------- system health ----------
const fmtB = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(2) + " GB" : n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.round(n / 1024) + " KB");
const fmtN = (n) => Math.round(n).toLocaleString("en-US");
const ST_PILL = { ok: "checked", watch: "done", act: "returned" };

function Bars({ data, val, label, fmt }) {
  const max = Math.max(1, ...data.map(val)), W = 300, H = 72, n = Math.max(data.length, 1), bw = W / n;
  return html`<figure style="margin:0"><figcaption class="small" style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px"><b>${label}</b><span class="muted">max ${fmt(max)}</span></figcaption>
    <svg viewBox=${`0 0 ${W} ${H + 14}`} width="100%" role="img" aria-label=${label} style="display:block">
      <line x1="0" y1=${H} x2=${W} y2=${H} stroke="var(--line)" />
      ${data.map((r, i) => { const h = Math.max(1, (val(r) / max) * (H - 4)); return html`<rect x=${i * bw + 1} y=${H - h} width=${Math.max(1, bw - 2)} height=${h} rx="1.5" fill="var(--accent)"><title>${r.d}: ${fmt(val(r))}</title></rect>`; })}
      <text x="0" y=${H + 12} font-size="9" fill="var(--muted)">${data[0]?.d.slice(5) ?? ""}</text>
      <text x=${W} y=${H + 12} font-size="9" fill="var(--muted)" text-anchor="end">${data[data.length - 1]?.d.slice(5) ?? ""}</text>
    </svg></figure>`;
}

function Health({ h, t, L, act }) {
  const [share, setShare] = useState(String(h.share));
  const q = Object.fromEntries(h.quotas.map((x) => [x.key, x]));
  const v = (x, n) => (x.key === "calls" ? fmtN(n) : fmtB(n));
  return html`<section class="card" id="s-health"><h2 style="font-size:16px">${t.sHealth}</h2>
    <p class="small muted" style="margin:0">${t.hNote}</p>
    ${h.rough ? html`<p class="small" style="margin:0;background:var(--warnbg);color:var(--warntext);border:1px solid var(--warnline);border-radius:var(--rc);padding:6px 10px">${t.hRough}</p>` : null}
    <div class="metrics">${h.quotas.map((x) => html`<div class="metric"><span>${t.hQ[x.key]}</span><b>${Math.round(x.pct * 100)}%</b>
      <div class="small muted">${x.key === "db" ? `${fmtB(x.used)} / ${fmtB(x.limit)}` : `${t.hFc}: ${v(x, x.forecast)} / ${v(x, x.limit)}`}</div>
      <div style="margin-top:4px"><${Pill} k=${ST_PILL[x.status]}>${t.hStat[x.status]}<//></div></div>`)}</div>
    <div class="tblw"><table><thead><tr><th>${t.hQuota}</th><th>${t.hUsed}</th><th>${t.hFc}</th><th>${t.hLimit}</th><th></th></tr></thead><tbody>
      ${["egress", "calls"].map((k) => html`<tr><td><b>${t.hQ[k]}</b></td><td>${v(q[k], q[k].used)}</td><td>${v(q[k], q[k].forecast)}</td><td>${v(q[k], q[k].limit)}</td><td><${Pill} k=${ST_PILL[q[k].status]}>${t.hStat[q[k].status]}<//></td></tr>`)}
      <tr><td><b>${t.hQ.db}</b><div class="small muted">${t.hDbNote}</div></td><td>${fmtB(q.db.used)}</td>
        <td>${h.growthPerMonth === null ? html`<span class="small muted">${t.hNoGrowth}</span>` : html`${t.hGrowth}: ${fmtB(h.growthPerMonth)}<div class="small muted">${t.hRunway}: ${h.monthsTo80 === null ? "∞" : h.monthsTo80 > 120 ? "> 120" : Math.round(h.monthsTo80)}</div>`}</td>
        <td>${fmtB(q.db.limit)}</td><td><${Pill} k=${ST_PILL[q.db.status]}>${t.hStat[q.db.status]}<//></td></tr>
    </tbody></table></div>
    <p class="small muted" style="margin:0">${t.hHow} ${t.hSince} ${h.since}.</p>
    <div class="fgrid">
      <${Bars} data=${h.series} val=${(r) => r.bytes} label=${t.hEg} fmt=${fmtB} />
      <${Bars} data=${h.series} val=${(r) => r.calls} label=${t.hCalls} fmt=${fmtN} />
      <${Bars} data=${h.active} val=${(r) => r.n} label=${t.hActive} fmt=${fmtN} />
    </div>
    <div class="sep"><b class="small">${t.hErr}</b>
      ${h.errors.length ? h.errors.map((e) => html`<div class="small"><span class="subtle">${fmt(e.at, L)} · ${e.job}</span><div>${e.message}</div></div>`) : html`<div class="small muted">${t.hNoErr}</div>`}
    </div>
    <div class="sep"><${Field} label=${t.hShare} hint=${t.hShareNote}><div style="display:flex;gap:8px"><input class="inp" type="number" min="0.05" max="1" step="0.05" style="max-width:120px" value=${share} onInput=${(e) => setShare(e.target.value)} /><button class="btn" onClick=${() => act("admin.settings.share", { share: Number(share) })}>${t.save}</button></div><//></div>
  </section>`;
}

Object.assign(T.id, {
  lvFree: (n) => `Pilih yang belum diatur (${n})`, lvGive: (n) => `Berikan ${n} baris ke`, lvPickP: "Pilih orang", lvApply: (n) => `Terapkan ke ${n} baris`, lvUnset: "belum diatur",
  pkOpen: "Pilih banyak tugas (edit, setujui, hapus)", pkTitle: "Aksi massal", pkN: (a, b) => `${a} dipilih dari ${b}`, pkAll: (n) => `Pilih semua (${n})`, pkClose: "Selesai memilih", pkCnt: (n) => `${n} tugas`, pkLv: (n) => n ? `cek ${n} level` : "tanpa cek", pkSel: (n) => `${n} dipilih`,
  pkMore: "Pilih, kembalikan, edit", pkRet: "Kembalikan", pkEdit: "Ubah", pkDel: "Hapus", pkOne: "Ubah judul, level cek, atau hapus", pkRes: (ok, f) => `${ok} berhasil${f ? `, ${f} tidak diproses:` : ""}${f ? "" : "."}`,
  pkEditT: (n) => `Ubah ${n} tugas`, pkEditH: "Isi hanya yang ingin diubah. Sisanya tetap.", pkEditQ: (n) => `Terapkan perubahan ke ${n} tugas?`, pkKeep: "Tidak diubah", pkDl: "Tanggal deadline", pkDate: "Ganti ke satu tanggal", pkShift: "Geser hari kerja", pkDays: "Jumlah hari kerja", pkLater: "Mundur", pkEarlier: "Maju",
  pkTime: "Jam deadline", pkTimeH: "Kosong = jam tetap", pkFrom: "Ganti PIC dari", pkTo: "Menjadi", pkLevels: "Level cek", pkLvO: ["0 · tanpa cek", "1 · atasan langsung", "2 · sampai Spv", "3 · sampai Mgr"], pkFind: "Cari teks di judul", pkRepl: "Ganti dengan",
  pkRetT: (n) => `Kembalikan ${n} tugas`, pkDelT: (n) => `Hapus ${n} tugas`, pkDelH: "Bisa dipulihkan selama 90 hari dari \"Tugas terhapus\" di bawah daftar ini. PIC mendapat satu pesan ringkas.", pkUndH: "Done dibatalkan dan tugas dihitung terlambat.", pkWhy: "Alasan (wajib)", extNoAll: (n) => `Tolak semua (${n})`,
  trT: "Tugas terhapus", trBy: (n, a) => `Dihapus ${n}, ${a}`, trRe: "Pulihkan", trOk: "Tugas dipulihkan.",
  moT: "Monitoring tugas", moRe: "Periksa lagi", moH: (n, h) => `Terakhir diperiksa pukul ${h}. Buka temuan, lalu tindak atau abaikan.`, moHv: (n, h) => `Terakhir diperiksa pukul ${h}.`, moS: { high: "Perlu tindakan", mid: "Perlu dicek", low: "Info" }, moOk: "Tidak ada yang perlu ditindak.", moIgn: (n) => `${n} temuan diabaikan.`, moShow: "Tampilkan lagi",
  moNew: (n) => `${n} baru sejak pemeriksaan terakhir`, moPick: (n) => `Tindak ${n} tugas`, moOnce: (n) => `Jadikan Sekali (${n})`, moOff: (n) => `Matikan jadwal (${n})`, moOnceQ: (n) => `Ubah ${n} jadwal berulang menjadi tugas sekali di tanggal mulainya?`, moOffQ: (n) => `Matikan ${n} jadwal berulang? Tugas yang sudah dibuat tetap ada.`, moIgnA: "Abaikan semua", moIgn1: "Abaikan", moIgnQ: (n) => `Abaikan ${n} temuan ini?`,
  moL: { dup: "Dobel persis", rep: "Judul dan periode sama, deadline beda", before: "Deadline sebelum periodenya selesai", period: "Bulan/tahun di judul tidak cocok", tpl: "Judul bertanggal tetapi berulang", order: "Pengecekan bentrok dengan pekerjaannya", leave: "PIC cuti di hari deadline", event: "Deadline bentrok dengan event PIC", clash: "Dua agenda berdekatan", off: "Deadline di hari libur", load: "Terlalu banyak deadline dalam 1 hari", over: "Terlambat", stale: "Cek tertahan", self: "Disetujui oleh PIC-nya sendiri", nolink: "PIC belum terhubung", nopic: "Tanpa PIC aktif", early: "Done jauh sebelum deadline", level: "Level cek tidak seragam" },
  moD: { dup: "Judul, deadline dan PIC sama. Hapus hanya membuang salinannya; tugas pertama tetap. Kalau memang sengaja dobel, pilih Abaikan di Laporan.", rep: "Kemungkinan salah ketik bulan di salah satu judul.", before: "Laporan \"s.d.\" suatu tanggal diminta selesai sebelum tanggal itu.", period: "Selisih judul dan deadline lebih dari 1 bulan (atau 21 hari untuk judul bertanggal).", tpl: "Akan muncul terus setiap minggu atau bulan dengan judul yang sama.", order: "Tugas \"Cek …\" jatuh tempo sebelum atau bersamaan dengan pekerjaan yang dicek.", leave: "Pindahkan PIC atau deadline.", event: "PIC punya event di hari yang sama, misalnya stock opname.", clash: "Orang yang sama, selisih kurang dari 1 jam.", off: "Pindahkan ke hari kerja.", load: "5 deadline atau lebih untuk satu orang di hari yang sama.", over: "Belum selesai dan sudah lewat deadline.", stale: "Menunggu pemeriksa yang sama lebih dari 1 hari kerja. Tanggal = sejak kapan.", self: "Tugas atau perpanjangan deadline disetujui orang yang mengerjakannya (35 hari terakhir).", nolink: "Deadline 7 hari ke depan, PIC belum menerima pengingat.", nopic: "Tidak ada orang aktif yang mengerjakan.", early: "Done lebih dari 7 hari sebelum deadline (14 hari terakhir).", level: "Jenis tugas sama, jumlah cek berbeda." },
});
Object.assign(T.en, {
  lvFree: (n) => `Select the ones not set (${n})`, lvGive: (n) => `Give ${n} rows to`, lvPickP: "Pick a person", lvApply: (n) => `Apply to ${n} rows`, lvUnset: "not set",
  pkOpen: "Select many tasks (edit, approve, delete)", pkTitle: "Bulk actions", pkN: (a, b) => `${a} selected of ${b}`, pkAll: (n) => `Select all (${n})`, pkClose: "Done selecting", pkCnt: (n) => `${n} tasks`, pkLv: (n) => n ? `${n} check level${n > 1 ? "s" : ""}` : "no check", pkSel: (n) => `${n} selected`,
  pkMore: "Select, return, edit", pkRet: "Return", pkEdit: "Edit", pkDel: "Delete", pkOne: "Change title, check levels, or delete", pkRes: (ok, f) => `${ok} done${f ? `, ${f} not processed:` : "."}`,
  pkEditT: (n) => `Edit ${n} tasks`, pkEditH: "Fill in only what should change. The rest stays.", pkEditQ: (n) => `Apply the changes to ${n} tasks?`, pkKeep: "No change", pkDl: "Deadline date", pkDate: "Set one date", pkShift: "Move by working days", pkDays: "Working days", pkLater: "Later", pkEarlier: "Earlier",
  pkTime: "Deadline time", pkTimeH: "Empty = keep the time", pkFrom: "Replace assignee", pkTo: "With", pkLevels: "Check levels", pkLvO: ["0 · no check", "1 · direct superior", "2 · up to Spv", "3 · up to Mgr"], pkFind: "Find text in title", pkRepl: "Replace with",
  pkRetT: (n) => `Return ${n} tasks`, pkDelT: (n) => `Delete ${n} tasks`, pkDelH: "Can be restored for 90 days from \"Deleted tasks\" below this list. Assignees get one short message.", pkUndH: "The Done is voided and the task counts as late.", pkWhy: "Reason (required)", extNoAll: (n) => `Decline all (${n})`,
  trT: "Deleted tasks", trBy: (n, a) => `Deleted by ${n}, ${a}`, trRe: "Restore", trOk: "Task restored.",
  moT: "Task monitoring", moRe: "Check again", moH: (n, h) => `Last checked at ${h}. Open a finding, then act on it or ignore it.`, moHv: (n, h) => `Last checked at ${h}.`, moS: { high: "Needs action", mid: "Needs a look", low: "Info" }, moOk: "Nothing needs action.", moIgn: (n) => `${n} findings ignored.`, moShow: "Show again",
  moNew: (n) => `${n} new since the last check`, moPick: (n) => `Act on ${n} tasks`, moOnce: (n) => `Make one-off (${n})`, moOff: (n) => `Switch off (${n})`, moOnceQ: (n) => `Turn ${n} repeating schedules into one-off tasks on their start date?`, moOffQ: (n) => `Switch off ${n} repeating schedules? Tasks already created stay.`, moIgnA: "Ignore all", moIgn1: "Ignore", moIgnQ: (n) => `Ignore these ${n} findings?`,
  moL: { dup: "Exact duplicates", rep: "Same title and period, different deadline", before: "Deadline before the period ends", period: "Month/year in the title does not fit", tpl: "Dated title but repeating", order: "Check clashes with its work", leave: "Assignee on leave on the due date", event: "Due on the same day as an event", clash: "Two agenda items close together", off: "Deadline on a day off", load: "Too many deadlines in one day", over: "Overdue", stale: "Check stuck", self: "Approved by its own assignee", nolink: "Assignee not connected", nopic: "No active assignee", early: "Done long before the deadline", level: "Uneven check levels" },
  moD: { dup: "Same title, deadline and assignee. Delete removes only the copies; the first task stays. If the duplicate is intended, choose Ignore in Report.", rep: "Probably a wrong month in one of the titles.", before: "A report \"up to\" a date is due before that date.", period: "Title and deadline are more than 1 month apart (or 21 days for dated titles).", tpl: "Will come back every week or month with the same title.", order: "The \"Cek …\" task is due before or together with the work it checks.", leave: "Move the assignee or the deadline.", event: "The assignee has an event that day, such as a stock count.", clash: "Same person, less than 1 hour apart.", off: "Move it to a working day.", load: "5 or more deadlines for one person on the same day.", over: "Not finished and past the deadline.", stale: "Waiting for the same checker over 1 working day. Date = since when.", self: "A task or extension approved by the person doing it (last 35 days).", nolink: "Due within 7 days, assignee gets no reminders.", nopic: "Nobody active is on it.", early: "Done over 7 days before the deadline (last 14 days).", level: "Same kind of task, different number of checks." },
});
Object.assign(T.id.errs, { title: "Judul kosong atau lebih dari 120 karakter.", levels: "Level cek melebihi jumlah atasan PIC.", no_match: "Teks yang dicari tidak ada di judul.", self_remove: "Hanya Acct Mgr yang bisa melepas Anda dari tugas Anda sendiri.", "nothing to change": "Tidak ada yang berubah.", server: "Kesalahan server." });
Object.assign(T.en.errs, { title: "Title is empty or longer than 120 characters.", levels: "More check levels than the assignee has superiors.", no_match: "The text is not in the title.", self_remove: "Only the Acct Mgr can take you off your own task.", "nothing to change": "Nothing changed.", server: "Server error." });

// ---------- app ----------
function App() {
  const [L, setL] = useState(store.get("tt_lang") || "en");
  const [theme, setTheme] = useState(store.get("tt_theme") || "professional");
  const [phase, setPhase] = useState("boot");
  const [loginErr, setLoginErr] = useState("");
  const [d, setD] = useState(null);
  const [tab, setTab] = useState("dash"), [msub, setMsub] = useState("all");
  const [sel, setSel] = useState(null);
  const [pk, setPk] = useState(null), [pkPre, setPkPre] = useState(null); // bulk picker: selected ids, and the preset it was opened with
  const [bulk, setBulk] = useState(null); // { group, ids: Set } while selecting
  const [mtOpen, setMtOpen] = useState(null), [evEdit, setEvEdit] = useState(null);
  const prevPage = useRef(null), fromBack = useRef(false);
  const wideQ = useWide(), wide = HUB && wideQ;
  const [msg, setMsg] = useState(null);
  const [maint, setMaint] = useState(null);
  const [grp, setGrp] = useState("team");
  const [q, setQ] = useState(""), [fp, setFp] = useState(""), [fs, setFs] = useState(""), [rng, setRng] = useState("all"), [nr, setNr] = useState("7"), [plus, setPlus] = useState(false), [xlOpen, setXlOpen] = useState(false);
  const [add, setAdd] = useState(null), [one, setOne] = useState(null), [mineOnly, setMineOnly] = useState(true), [more, setMore] = useState({});
  const [adv, setAdv] = useState(false), [fsec, setFsec] = useState(""), [d1, setD1] = useState(""), [d2, setD2] = useState(""), [pkInfo, setPkInfo] = useState(null);
  const isTk = msub === "tasks" || msub === "all";
  const t = T[L];
  HUB = isHub(theme); UI_L = L;
  window.__acData = HUB ? d : null;
  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => { document.documentElement.lang = L; }, [L]);
  useEffect(() => { const f = (e) => document.querySelectorAll("details.menu[open]").forEach((m) => { if (!m.contains(e.target)) m.open = false; }); document.addEventListener("click", f); return () => document.removeEventListener("click", f); }, []);

  const load = async () => {
    try { const j = await call("data.load"); load.at = Date.now();
      // A newer app version was released: reload once, past the browser cache of index.html.
      if (j.uiVersion && Number(j.uiVersion) > Number(CFG.version) && sessionStorage.getItem("tt_reload") !== j.uiVersion) {
        sessionStorage.setItem("tt_reload", j.uiVersion); location.replace(location.pathname + "?r=" + j.uiVersion + location.hash); return;
      }
      setD(j); setPhase("ok");
      if (j.me) { if (!store.get("tt_lang")) setL(j.me.lang); if (!store.get("tt_theme") && THEMES[j.me.theme]) setTheme(j.me.theme); }
    } catch (e) {
      if (e.status === 401) { store.set("tt_session", null); setPhase("login"); }
      else if (e.status === 503 && e.message === "maintenance") { setMaint(e.data?.until || null); setPhase("maint"); }
      else setPhase("error");
    }
  };
  // Coming back to the app after 5 minutes or more: fetch fresh data (also picks up a new version).
  useEffect(() => { const f = () => { if (document.visibilityState === "visible" && load.at && Date.now() - load.at > 300e3) load(); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, []);
  useEffect(() => { (async () => {
    const m = location.hash.match(/login=([a-f0-9]{32,128})/);
    if (m) {
      history.replaceState(null, "", location.pathname);
      try { const j = await call("auth.link", { token: m[1] }); store.set("tt_session", j.session); }
      catch { setLoginErr(T[L].linkExpired); setPhase("login"); return; }
    } else if (tgInitData() && !store.get("tt_session")) {
      try { tga()?.ready(); tga()?.expand(); } catch {}
      try { const j = await call("auth.webapp", { initData: tgInitData() }); store.set("tt_session", j.session); }
      catch (e) { setLoginErr(e.message === "not_linked" ? T[L].notLinked : T[L].errLoad); setPhase("login"); return; }
    }
    if (!store.get("tt_session")) { setPhase("login"); return; }
    const n = new URLSearchParams(location.search).get("n");
    if (n) call("notif.open", { n }).catch(() => {});
    await load();
  })(); }, []);

  // One action at a time: a second tap while a request is running is ignored (no double Done).
  const act = async (action, body, okMsg) => {
    if (act.busy) return null;
    act.busy = true; document.body.classList.add("busy");
    try { const j = await call(action, body); if (j.data) setD(j.data);
      if (action === "task.done") { const u = { ok: true, text: t.doneSaved, undo: body.id, until: Date.now() + (j.data?.undoSeconds || 10) * 1000 }; setMsg(u); setTimeout(() => setMsg((m) => (m === u ? { ...u, undo: null } : m)), (j.data?.undoSeconds || 10) * 1000); return j; }
      setMsg({ ok: true, text: typeof okMsg === "function" ? okMsg(j) : okMsg || t.saved }); return j; }
    catch (e) {
      setMsg({ ok: false, text: e.status === 400 || e.status === 403 ? (t.errs[e.message] || `${t.errGeneric} (${e.message})`) : t.errGeneric });
      if (e.status === 401) setPhase("login");
      if (e.status === 503 && e.message === "maintenance") { setMaint(e.data?.until || null); setPhase("maint"); }
      if (e.message === "already_done" || e.message === "consent_required") load();
      return null;
    } finally { act.busy = false; document.body.classList.remove("busy"); }
  };
  const setPrefs = (nl, nt) => { store.set("tt_lang", nl); store.set("tt_theme", nt); setL(nl); setTheme(nt); call("me.prefs", { lang: nl, theme: nt }).catch(() => {}); };

  // Runs on the first screen and on each tab change, not when data refreshes after an action.
  useLayoutEffect(() => { staggerIn(document.querySelector(".layout > .main")); }, [phase === "boot" || !d, tab, msub]);

  // Hub only: the phone's Back button (and Telegram's) closes what was opened instead of leaving the app.
  const pageKey = tab === "manage" ? "manage|" + msub : tab === "set" ? "set|" + grp : tab;
  useEffect(() => {
    if (!d) return;
    const prev = prevPage.current; prevPage.current = { key: pageKey, tab, msub, grp };
    if (!HUB || !prev || prev.key === pageKey) return;
    if (fromBack.current) { fromBack.current = false; return; }
    BACK.push(() => { fromBack.current = true; scrollTo(0, 0); setSel(null); setPk(null); setTab(prev.tab); setMsub(prev.msub); setGrp(prev.grp); });
  }, [pageKey, !!d]);
  useEffect(() => { if (!HUB) return; setSel(null); setMtOpen(null); setEvEdit(null); }, [pageKey]);
  useEffect(() => { if (HUB && sel) { setMtOpen(null); setEvEdit(null); } }, [sel]);
  useEffect(() => { if (HUB && mtOpen) { setSel(null); setEvEdit(null); } }, [mtOpen]);
  useEffect(() => { if (HUB && evEdit) { setSel(null); setMtOpen(null); } }, [evEdit]);
  useEffect(() => { if (!HUB && tab === "perf") setTab("dash"); if (HUB && tab === "report" && d && !(d.me.level >= 4 || d.me.monitor)) setTab("perf"); }, [theme, tab]);
  useBack(HUB && !!evEdit, () => setEvEdit(null));
  useBack(HUB && !!sel, () => setSel(null));
  useBack(HUB && !!mtOpen, () => setMtOpen(null));
  useBack(!!add, () => setAdd(null));
  useBack(!!one, () => setOne(null));
  useBack(HUB && !!xlOpen, () => setXlOpen(false));
  useBack(HUB && !!pk && !pkPre, () => setPk(null));
  if (phase === "boot") return html`<p class="wrap">${t.loading}</p>`;
  if (phase === "login") return html`<${Login} L=${L} error=${loginErr} onSession=${() => { setLoginErr(""); setPhase("boot"); load(); }} />`;
  if (phase === "maint") return html`<div class="login card"><h1 style="font-size:20px">🛠 ${t.maintTitle}</h1>${maint ? html`<p style="margin:0"><b>${t.maintUntil} ${hm(maint, L)} WIB</b></p>` : null}<p class="small muted" style="margin:0">${t.maintBody}</p><button class="btn p" onClick=${() => { setPhase("boot"); load(); }}>${t.retry}</button></div>`;
  if (phase === "error" || !d) return html`<div class="login card"><p class="err" role="alert">${t.errLoad}</p><button class="btn p" onClick=${() => { setPhase("boot"); load(); }}>${t.retry}</button></div>`;

  if (d.consentRequired) return html`<${Consent} d=${d} L=${L} setLang=${(nl) => setPrefs(nl, theme)} onDone=${() => { setPhase("boot"); load(); }} logout=${async () => { await call("auth.logout").catch(() => {}); store.set("tt_session", null); setPhase("login"); }} />`;
  const me = d.me;
  const ppl = Object.fromEntries(d.people.map((p) => [p.id, p]));
  const posName = (id) => d.positions.find((p) => p.id === id)?.name || id;
  const former = Object.fromEntries((d.former || []).map((p) => [p.id, p.name]));
  const name = (id) => ppl[id]?.name || (former[id] ? `${former[id]} (${t.inactive})` : "?");
  const now = new Date();
  const today = wibDate(now);
  const open = (x) => x.status === "todo" || x.status === "returned";
  const over = (x) => open(x) && new Date(x.activeDue) < now;
  const mineOpen = (x) => x.assignees.some((a) => a.person_id === me.id && !(x.mode === "all" && a.done_at));
  const scope = me.level <= 1 ? d.tasks.filter((x) => x.assignees.some((a) => a.person_id === me.id)) : d.tasks;
  const gOver = scope.filter((x) => over(x) && (me.level > 1 || mineOpen(x)));
  const gToday = scope.filter((x) => open(x) && !over(x) && wibDate(x.activeDue) === today);
  const gCheck = d.tasks.filter((x) => x.can.check);
  // "Needs my action" first: my own tasks due today or late, then the checks waiting for me. The team's tasks and
  // upcoming ones are folded below with a count; upcoming shows only the next 2 working days.
  const gMine = scope.filter((x) => open(x) && mineOpen(x) && (over(x) || wibDate(x.activeDue) <= today)).concat(gCheck);
  const gTeamOver = me.level > 1 ? gOver.filter((x) => !mineOpen(x)) : [];
  const gTeamToday = me.level > 1 ? gToday.filter((x) => !mineOpen(x)) : [];
  const lim2 = nr === "all" ? "9999-12-31" : wibDate(new Date(now.getTime() + (nr === "30" ? 30 : 7) * 864e5));
  const upc = scope.filter((x) => open(x) && wibDate(x.activeDue) > today);
  // Upcoming = created tasks in range + future occurrences of repeating tasks that are not created yet.
  const gNext = upc.filter((x) => wibDate(x.activeDue) <= lim2).concat(plannedTasks(d).filter((x) => wibDate(x.activeDue) <= lim2 && (me.level >= 2 || x.assignees.some((a) => a.person_id === me.id))));
  const nGroups = me.level >= 2 ? groupTasks(gNext).length : gNext.length;
  // Meetings and events in the same range (Mgr/Spv: all; others: those meant for them).
  const agNext = agendaItems(d, t).filter((x) => (me.level >= 3 || x.mine) && new Date(x.at).getTime() > now.getTime() - 3600e3 && wibDate(x.at) <= lim2);
  const extMine = (d.extReqs || []).filter((r) => r.status === "pending" && (r.approver_id === me.id || (me.admin && r.person_id !== me.id)));
  const mWait = d.meetings.filter((m) => m.ops.length).length;
  const lvBadge = (d.leave?.leaves || []).filter((l) => l.status === "pending" && l.approver_id === me.id).length
    + new Set((d.leave?.covers || []).filter((c) => !c.cover && (d.leave.leaves.find((l) => l.id === c.leave_id)?.approver_id === me.id)).map((c) => c.leave_id)).size;
  const lvAsk = (d.leave?.leaves || []).filter((l) => l.status === "pending" && l.approver_id === me.id);
  const lvCover = (d.leave?.leaves || []).filter((l) => l.approver_id === me.id && l.status === "approved" && (d.leave.covers || []).some((c) => c.leave_id === l.id && !c.cover));
  const remAsk = (d.reminders || []).filter((x) => x.status === "pending" && x.approver_id === me.id);
  const nReq = extMine.length + mWait + lvAsk.length + lvCover.length + remAsk.length, nAct = gMine.length + nReq;
  const nRet = gMine.filter((x) => x.status === "returned").length;
  const canMon = me.level >= 4 || me.monitor;
  const narrow = innerWidth < 560;
  const tabs = [["dash", HUB ? say("Ringkasan", "Overview") : t.tDash, nAct], ["manage", t.tManage, 0], ...(HUB ? [["perf", say("Performa", "Performance"), 0]] : []), ...(HUB ? (canMon ? [["report", "Monitoring", 0]] : []) : [["report", t.tReport, 0]]), ["set", narrow ? t.tSetS2 : t.tSet, 0]];
  const goManage = (sub, id) => { setTab("manage"); setMsub(sub); if (id) setTimeout(() => jump(id), 80); };
  // Kelola always opens on "All" (Fer, 30 Dec 2026); what is waiting is counted on the view menu.
  const tabGo = (k) => { if (k === "manage") setMsub("all"); setTab(k); };
  const jump = (id) => { const el = document.getElementById(id); if (!el) return; if (el.tagName === "DETAILS") el.open = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); };
  const task = d.tasks.find((x) => x.id === sel);
  const tgOff = !ppl[me.id]?.telegram;
  // Open the bulk picker with these tasks already ticked (from the check board, monitoring or a task's detail).
  const goPick = (ids, info) => { setPkInfo({ text: info || "", from: tab }); setAdv(false); setFsec(""); setD1(""); setD2(""); setQ(""); setFp(""); setFs(""); setRng("all"); setSel(null); setPk(new Set(ids)); setPkPre(ids); setTab("manage"); setMsub("tasks"); setTimeout(() => document.getElementById("picker")?.scrollIntoView({ block: "start" }), 80); };
  const openClassic = (id) => { setSel(id); if (innerWidth < 900) setTimeout(() => document.getElementById("detail")?.scrollIntoView({ behavior: "smooth" }), 50); };
  // Hub: on a phone the task opens under its own row; on wider screens it shows in the right-hand pane.
  const openTask = HUB ? (id) => { const shut = !wide && sel === id; setSel(shut ? null : id); if (!wide && !shut) setTimeout(() => document.querySelector(".xpand")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60); } : openClassic;
  const split = wide && (tab === "dash" || tab === "report" || (tab === "manage" && (isTk || msub === "agenda")));
  const openRows = split ? d.tasks.filter((x) => x.status !== "checked").sort((a, b) => new Date(a.activeDue) - new Date(b.activeDue)) : [];
  const firstTask = tab === "dash" ? openRows.find((x) => x.assignees.some((y) => y.person_id === me.id)) || openRows[0] : tab === "manage" && isTk ? openRows[0] : null;
  const mtSel = HUB && mtOpen ? d.meetings.find((m) => m.id === mtOpen) : null;
  const evSel = HUB && evEdit ? d.events.find((e) => e.id === evEdit) : null;
  const shownId = sel || (split && !mtSel && !evSel && firstTask ? firstTask.id : null);
  const shown = split && shownId ? d.tasks.find((x) => x.id === shownId) : null;
  const xpand = (id) => { const x = HUB && !wide && sel === id ? d.tasks.find((y) => y.id === id) : null; return x ? html`<${Expand} onOne=${setOne} key=${"x" + id} x=${x} t=${t} L=${L} name=${name} act=${act} me=${me} d=${d} setMsg=${setMsg} close=${() => setSel(null)} />` : null; };
  xpand.sel = split ? shownId : sel;

  // One "＋" menu for everything that can be created; each person sees what their access level allows.
  const plusItems = [
    ...(d.canCreate ? [["task", t.plTask, t.plTaskH]] : []),
    ...(d.canEvent ? [["event", t.plEvent, t.plEventH]] : []),
    ...(d.canXl ? [["xl", t.plXl, t.plXlH]] : []),
    ["meeting", t.plMeet, t.plMeetH], ["leave", t.plLeave, t.plLeaveH], ["rem", t.plRem, t.plRemH]];
  const pick = (k) => {
    setPlus(false);
    if (k === "xl") return setXlOpen(true);
    setAdd(k);
  };

  const Shell = HUB ? "div" : Frag;
  return html`
  ${HUB ? html`<${Rail} t=${t} me=${me} pos=${posName(ppl[me.id]?.position)} admin=${d.admin} tab=${tab} msub=${msub} grp=${grp} badges=${{ dash: nAct, agenda: mWait, leave: lvBadge }}
    go=${(k, sub) => { setSel(null); setTab(k); if (k === "manage") setMsub(sub); if (k === "set") setGrp(sub || "team"); window.scrollTo({ top: 0 }); }} />` : null}
  <${Shell} class="shellmain">
  <header class="hdr"><div class="wrap">
    <div class="hrow">
      <div class="brand"><span class="mark" aria-hidden="true">AT</span>
        <div><div class="eyebrow">${t.eyebrow}</div><h1 class="htitle">${t.app}</h1><div class="hmuted">${me.name} · ${posName(ppl[me.id]?.position)}</div></div></div>
      ${HUB ? html`<div class="ptitle"><h2>${pageTitle(t, tab, msub, me)}</h2><span class="small muted">${fmtD(today, L)}</span></div>` : null}
      <div class="hact">
        ${HUB ? null : html`<button class="btn p hnew" onClick=${() => setPlus(true)}><span aria-hidden="true">＋</span> ${t.plNew}</button>`}
      </div>
    </div>
  </div></header>
  <div class="tabbar"><div class="wrap">
    <nav class="tabs" role="tablist">${tabs.map(([k, label, n]) => html`<button role="tab" aria-selected=${tab === k} class=${"tab" + (tab === k ? " on" : "")} onClick=${() => tabGo(k)}>${HUB ? html`<${Ico} k=${TABICO[k]} s=${19} /><span class="tlab">${label}</span>` : label}${n ? html`<span class="badge">${n}</span>` : null}</button>`)}</nav>
  </div></div>
  <div class="layout" data-split=${HUB ? (split ? "1" : "0") : null}>
    <main class="main">
      ${msg ? html`<div class="toast"><p class=${msg.ok ? "ok" : "err"} role="status" style=${msg.ok ? "" : "background:var(--surface);border:1px solid var(--dangerline);border-radius:var(--rc);padding:8px 10px"}>${msg.text}${msg.undo ? html` <button class="btn sm p" style="margin-left:8px" onClick=${() => { const id = msg.undo; setMsg(null); act("task.undo", { id }, t.undoDone); }}>${t.undoBtn}</button>` : null} <button class="btn sm" style="margin-left:8px" onClick=${() => setMsg(null)} aria-label="OK">OK</button></p></div>` : null}
      ${tab === "dash" ? html`
        ${HUB ? html`<${HubTop} d=${d} me=${me} L=${L} goPerf=${() => { setTab("perf"); scrollTo(0, 0); }} tiles=${[
          { tone: "g1", icon: "late", label: t.mOver, v: gOver.length, bad: true, sub: gOver.length ? say("perlu dikejar", "to chase") : say("aman", "all clear"), go: () => jump(gTeamOver.length && !gMine.some(over) ? "g-teamover" : "g-mine") },
          { tone: "g2", icon: "today", label: t.mToday, v: gToday.length, sub: say("belum selesai", "not done"), go: () => jump(gTeamToday.length && !gMine.length ? "g-teamtoday" : "g-mine") },
          { tone: "b1", icon: "check", label: t.mCheck, v: gCheck.length, sub: say("perlu Anda setujui", "to approve"), go: () => jump("g-mine") },
          { tone: "b2", icon: "meet", label: t.mReqS, v: nReq, sub: say("perlu dijawab", "to answer"), go: () => jump("extwait") }].filter((x) => me.level > 1 || (x.icon !== "check" && (x.icon !== "meet" || x.v))).concat(me.level > 1 ? [] : [{ tone: "b1", icon: "check", label: t.st.returned, v: nRet, sub: say("diperbaiki", "to fix"), go: () => jump("g-mine") }])} />` : html`
        <div class=${"metrics" + (me.level > 1 ? "" : " m3")}>
          ${[[t.mOver, gOver.length, gOver.length ? "var(--danger)" : "", gTeamOver.length && !gMine.some(over) ? "g-teamover" : "g-mine"], [t.mToday, gToday.length, "", gTeamToday.length && !gMine.length ? "g-teamtoday" : "g-mine"], [t.mCheck, gCheck.length, "", "g-mine"], [t.mReqS, nReq, "", "extwait"]].filter((_, i) => me.level > 1 || i < 2 || (i === 3 && nReq)).concat(me.level > 1 ? [] : [[t.st.returned, nRet, "", "g-mine"]]).map(([l, v, c, id]) => html`<button class="metric" style="text-align:left;cursor:pointer;font:inherit;color:inherit" onClick=${() => jump(id)}><span class="small muted">${l}</span><b style=${c ? "color:" + c : ""}>${v}</b></button>`)}
        </div>`}
        ${me.admin && d.maintenance?.until ? html`<div class="warn"><b>${t.maintAdmin.replace("{t}", hm(d.maintenance.until, L))}</b></div>` : null}
        ${me.admin && d.people.filter((p) => p.level >= 2 && p.level < 4 && !p.ready).length ? html`<div class="warn" role="status"><b>${t.notReadyDash(d.people.filter((p) => p.level >= 2 && p.level < 4 && !p.ready).map((p) => p.name).join(", "))}</b><button class="btn sm" onClick=${() => { setTab("set"); setGrp("team"); setTimeout(() => jump("s-people"), 120); }}>${t.openTeam}</button></div>` : null}
        ${tgOff ? html`<div class="warn"><b>${t.tgOff}</b><a class="btn p" style="display:inline-flex;align-items:center;text-decoration:none" href=${"https://t.me/" + CFG.bot}>${t.openBot}</a></div>` : null}
        ${nReq ? html`<section class="card flush" id="extwait" style="scroll-margin-top:76px"><div class="ghead"><h2 style="font-size:15px">${t.mReq}</h2><span class="small muted">${nReq}</span></div>
          ${extMine.length > 1 ? html`<div class="btns" style="padding:0 16px 8px">${[[true, t.cbAll(extMine.length)], [false, t.extNoAll(extMine.length)]].map(([y, l]) => html`<button class=${"btn sm" + (y ? " g" : " d")} onClick=${async () => { if (!(await ask(`${l}? (${t.rqExt})`))) return; const j = await act("task.ext.bulk", { ids: extMine.map((x) => x.id), ok: y }); if (j) setMsg({ ok: !j.result?.failed?.length, text: t.pkRes(j.result?.ok ?? 0, j.result?.failed?.length ?? 0) }); }}>${l} · ${t.rqExt}</button>`)}</div>` : null}
          ${extMine.map((r) => { const x = d.tasks.find((y) => y.id === r.task_id); return html`<div key=${r.id} class="row req"><span class="grow"><span class="rq">${t.rqExt}</span><b>${x ? x.title : "?"}</b><span class="small muted">${name(r.person_id)} · ${x ? fmt(x.activeDue, L) : ""} → <b>${fmt(r.new_due, L)}</b></span><span class="small">${r.reason}</span></span>
            <span class="btns"><button class="btn sm g" onClick=${() => act("task.ext.decide", { id: r.id, ok: true }, t.extApproved)}>${t.extOk}</button><button class="btn sm d" onClick=${async () => { if (await ask(t.extNo + "?")) act("task.ext.decide", { id: r.id, ok: false }, t.extRejected); }}>${t.extNo}</button></span></div>`; })}
          ${lvAsk.map((l) => html`<div key=${"l" + l.id} class="row req"><span class="grow"><span class="rq">${t.subLeave}</span><b>${name(l.person_id)}</b><span class="small muted">${fmtD(l.from_d, L)}${l.half ? ` (${l.half === "am" ? t.lvAm : t.lvPm})` : l.to_d !== l.from_d ? ` – ${fmtD(l.to_d, L)}` : ""}</span>${l.note ? html`<span class="small">${l.note}</span>` : null}</span>
            <span class="btns"><button class="btn sm g" onClick=${() => act("leave.decide", { id: l.id, ok: true })}>${t.lvOk}</button><button class="btn sm d" onClick=${async () => { if (await ask(t.lvNo + "?")) act("leave.decide", { id: l.id, ok: false }); }}>${t.lvNo}</button></span></div>`)}
          ${lvCover.map((l) => html`<div key=${"c" + l.id} class="row req"><span class="grow"><span class="rq">${t.subLeave}</span><b>${t.lvSettle}: ${name(l.person_id)}</b><span class="small muted">${fmtD(l.from_d, L)} – ${fmtD(l.to_d, L)}</span></span><span class="btns"><button class="btn sm p" onClick=${() => goManage("leave")}>${t.rqPick}</button></span></div>`)}
          ${remAsk.map((x) => html`<div key=${"r" + x.id} class="row req"><span class="grow"><span class="rq">${t.subRem}</span><b>${x.message}</b><span class="small muted">${name(x.created_by)} → ${name(x.owner_id)} · ${fmt(x.next_at, L)}</span></span>
            <span class="btns"><button class="btn sm g" onClick=${() => act("rem.decide", { id: x.id, ok: true })}>${t.rYes}</button><button class="btn sm d" onClick=${() => act("rem.decide", { id: x.id, ok: false })}>${t.rNo}</button></span></div>`)}
          ${d.meetings.filter((m) => m.ops.length).map((m) => html`<div key=${"m" + m.id} class="row req"><span class="grow"><span class="rq">${t.kMeet}</span><b>${m.topic}</b><span class="small muted">${t.by} ${name(m.proposer)} · <b>${fmt(m.when_at, L)}</b></span></span><${MeetOps} m=${m} t=${t} act=${act} /></div>`)}</section>` : null}
        ${gCheck.length > 1 ? html`<${CheckBoard} list=${gCheck} all=${d.tasks} t=${t} L=${L} name=${name} act=${act} setMsg=${setMsg} goPick=${goPick} openTask=${openTask} xpand=${xpand} />` : null}
        <${Group} id=${gCheck.length > 1 ? "g-mine2" : "g-mine"} title=${t.gMine} list=${gCheck.length > 1 ? gMine.filter((x) => !x.can.check) : gMine} />
        ${me.level > 1 ? html`<${Group} id="g-teamover" title=${t.gTeamOver} color="var(--danger)" list=${gTeamOver} fold=${true} />` : null}
        ${me.level > 1 ? html`<${Group} id="g-teamtoday" title=${t.gTeamToday} list=${gTeamToday} fold=${true} />` : null}
        <${Group} id="g-next" title=${t.gNext3(nr)} list=${me.level >= 2 ? gNext : gNext.slice().sort((a, b) => new Date(a.activeDue) - new Date(b.activeDue))} total=${gNext.length + agNext.length} grouped=${me.level >= 2} fold=${true} ag=${agNext} pre=${html`<div style="padding:10px 16px"><${RangeChips} t=${t} nr=${nr} setNr=${setNr} /></div>`} />
      ` : null}
      ${tab === "manage" ? html`<div class="vbar"><${ViewMenu} label=${t.vView} value=${msub} onChange=${setMsub} opts=${[["all", t.vAll], ["tasks", t.subTasks], ["agenda", t.subAgenda, mWait], ["leave", t.subLeave, lvBadge], ["rem", t.subRem], ["cal", t.subCal]]} />
        ${isTk && !pk && me.level >= 2 ? html`<button class="btn sm vpick" onClick=${() => { setPkPre(null); setPk(new Set()); }}>${HUB ? "" : "☑ "}${t.vPick}</button>` : null}</div>` : null}
      ${tab === "manage" && msub === "agenda" ? html`<${Agenda} d=${d} t=${t} L=${L} name=${name} posName=${posName} act=${act} xpand=${xpand} edit=${evEdit} setEdit=${setEvEdit} wide=${wide} nr=${nr} setNr=${setNr} tasks=${scope.filter((x) => (open(x) || x.status === "done") && wibDate(x.activeDue) <= lim2)} openTask=${openTask} />` : null}
      ${tab === "manage" && msub === "leave" ? html`<${LeaveView} d=${d} t=${t} L=${L} name=${name} act=${act} />` : null}
      ${tab === "manage" && msub === "rem" ? html`<${Reminders} d=${d} t=${t} L=${L} name=${name} act=${act} />` : null}
      ${tab === "manage" && msub === "cal" ? html`<${CalView} onDay=${(k) => { setQ(""); setFp(""); setFs(""); setFsec(""); setRng("all"); setD1(k); setD2(k); setAdv(true); setMsub("tasks"); }} d=${d} t=${t} L=${L} tasks=${scope.filter((x) => open(x) || x.status === "done")} />` : null}
      ${tab === "manage" && isTk ? (() => { const qq = q.trim().toLowerCase(); const lim = rng === "7d" ? Date.now() + 7 * 864e5 : rng === "1m" ? Date.now() + 31 * 864e5 : 0;
        const inDay = (v) => (!d1 || wibDate(v) >= d1) && (!d2 || wibDate(v) <= d2) && (!lim || new Date(v).getTime() <= lim);
        const mineF = me.level <= 1 && mineOnly, isMine = (x) => x.assignees.some((a) => a.person_id === me.id);
        const base = d.tasks.filter((x) => (!mineF || isMine(x)) && (!qq || x.title.toLowerCase().includes(qq)) && (!fp || x.assignees.some((a) => a.person_id === fp)) && (!fsec || x.section === fsec) && inDay(x.activeDue)), fl = base.filter((x) => !fs || x.status === fs);
        const nAdv = [fp, fsec, d1, d2, rng !== "all"].filter(Boolean).length;
        const ag = msub !== "all" || pk || fp || fs || fsec ? null : agendaItems(d, t).filter((x) => (me.level >= 3 || x.mine) && wibDate(x.at) >= today && inDay(x.at) && (!qq || x.title.toLowerCase().includes(qq)));
        return html`${pkPre ? null : html`<section class="card srchc"><div class="srow"><input ...${acf("search")} class="inp" type="search" placeholder=${t.srch} aria-label=${t.srch} value=${q} onInput=${(e) => setQ(e.target.value)} /><button class=${"btn advb" + (nAdv ? " has" : "")} aria-expanded=${adv} aria-controls="advf" onClick=${() => setAdv(!adv)}>${t.vFilter}${nAdv ? html` <span class="badge">${nAdv}</span>` : null}<span class="chev" aria-hidden="true">▾</span></button></div>
          ${adv ? html`<div id="advf" class="advf"><div class="fgrid"><${Sel} label=${t.rngLbl} value=${rng} onChange=${setRng} opts=${[{ v: "all", l: t.vRng }, { v: "7d", l: t.nrO["7"] }, { v: "1m", l: t.nrO["30"] }]} /><${Sel} label=${t.fltPerson} value=${fp} onChange=${setFp} opts=${[{ v: "", l: t.fltPerson }].concat(d.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ v: p.id, l: p.name })))} /><${Sel} label=${t.vSec} value=${fsec} onChange=${setFsec} opts=${[{ v: "", l: t.vSec }].concat([...new Set(d.tasks.map((x) => x.section))].map((v) => ({ v, l: SEC[v] || v })))} /></div>
            <div class="fgrid"><label class="f">${t.vFrom}<input class="inp" type="date" value=${d1} onInput=${(e) => setD1(e.target.value)} /></label><label class="f">${t.vTo}<input class="inp" type="date" value=${d2} onInput=${(e) => setD2(e.target.value)} /></label></div>
            ${nAdv ? html`<button class="btn sm" style="align-self:flex-start" onClick=${() => { setRng("all"); setFp(""); setFsec(""); setD1(""); setD2(""); }}>${t.vReset}</button>` : null}</div>` : null}
          ${qq || nAdv || lim || fs ? html`<span class="small muted">${t.found(fl.length)}${lim ? " · " + t.rngNote : ""}</span>` : null}</section>`}
        ${ag ? html`<details class="card flush fold" id="g-all-ag" open><summary class="ghead" style="cursor:pointer;list-style:none"><h2 style="font-size:15px">${t.vAg}</h2><span class="small muted">${ag.length} ▾</span></summary>
          ${!ag.length ? html`<div class="row subtle" style="cursor:default">${t.none}</div>` : null}
          ${ag.slice(0, 3).map((x) => { const z = sh(x.at); return html`<button key=${"ag" + x.id} class="cal agrow" onClick=${() => goManage("agenda")}><div class="calday"><span class="small muted">${DAY[L][z.getUTCDay()]}</span><b>${z.getUTCDate()} ${MON[L][z.getUTCMonth()]}</b></div><div><b>${x.title}</b><div class="small muted">${hm(x.at, L)} · ${x.kind === "mt" ? t.kMeet : t.kEvent}</div></div></button>`; })}
          ${ag.length > 3 ? html`<div style="padding:8px 16px"><button class="btn sm" onClick=${() => goManage("agenda")}>${t.vAgMore(ag.length - 3)}</button></div>` : null}</details>` : null}
        ${me.level <= 1 && !pk ? html`<div class="seg2" role="group">${[[true, t.vMine], [false, t.vSect]].map(([k, l]) => html`<button class=${"chip" + (mineOnly === k ? " on" : "")} aria-pressed=${mineOnly === k} onClick=${() => setMineOnly(k)}>${l} ${d.tasks.filter((x) => open(x) && (!k || isMine(x))).length}</button>`)}</div>` : null}
        ${pk ? null : html`<${TaskTabs} t=${t} list=${base} fs=${fs} setFs=${setFs} />`}
        ${pk ? html`<${BulkPicker} key=${pkPre ? pkPre.join() : "all"} list=${fl.filter((x) => x.status !== "checked")} preset=${pkPre} d=${d} t=${t} L=${L} name=${name} act=${act} setMsg=${setMsg} picked=${pk} setPicked=${setPk} top=${true} info=${pkPre && pkInfo ? pkInfo.text : ""} close=${() => { setPk(null); setPkPre(null); if (pkPre && pkInfo) { setTab(pkInfo.from); setPkInfo(null); } }} />`
          : me.level >= 2 && !fs
          // Jr Spv+ (Fer, 15 Dec 2026): one line per task and date; tap it to see who has not finished yet.
          ? html`<${Group} id="g-tk-open" title=${t.allTk} list=${fl.filter((x) => x.status !== "checked")} grouped=${true} />
                 <${Group} id="g-tk-closed" title=${t.closedTk} list=${fl.filter((x) => x.status === "checked")} grouped=${true} rev=${true} fold=${!qq && !fp} />`
          : ["todo", "returned", "done", "checked"].filter((k) => !fs || k === fs).map((k) => html`<${Group} id=${"g-st-" + k} title=${t.st[k]} list=${fl.filter((x) => x.status === k)} fold=${k === "checked" && !qq && !fp} />`)}`; })() : null}
      ${tab === "manage" && isTk && me.level >= 3 && !pk ? html`<${Trash} t=${t} L=${L} name=${name} act=${act} setMsg=${setMsg} />` : null}
      ${tab === "manage" && msub === "tasks" && me.admin && !pk && d.admin.templates.length ? html`<${Settings} d=${d} t=${t} L=${L} act=${act} posName=${posName} name=${name} grp="tasks" setGrp=${() => {}} only=${true} />` : null}
      ${HUB && tab === "perf" ? html`<${Performa} t=${t} L=${L} d=${d} me=${me} name=${name} posName=${posName} ppl=${ppl} />` : null}
      ${tab === "pw" ? html`<${PwForm} d=${d} t=${t} back=${() => setTab("set")} reload=${load} />` : null}
      ${tab === "privacy" && d.consentMode !== "off" ? html`<${Privacy} d=${d} t=${t} L=${L} act=${act} back=${() => setTab("set")} />` : null}
      ${tab === "report" && (me.level >= 4 || me.monitor) ? html`<${Monitor} d=${d} t=${t} L=${L} name=${name} act=${act} setMsg=${setMsg} goPick=${goPick} openTask=${openTask} xpand=${xpand} goAgenda=${() => goManage("agenda")} />` : null}
      ${tab === "report" && !HUB ? html`<${Kpi} L=${L} d=${d} t=${t} name=${name} posName=${posName} ppl=${ppl} />` : null}
      ${tab === "set" ? html`<section class="card"><h2 style="font-size:16px">${t.meTitle}</h2>
        <div class="fgrid"><label class="f">${t.theme}<select class="inp" aria-label=${t.theme} value=${theme} onChange=${(e) => setPrefs(L, e.target.value)}>${TKEYS.map((k) => html`<option value=${k}>${THEMES[k].n[L === "id" ? 0 : 1]}</option>`)}</select></label>
          <div class="f">${t.meLang}<div class="seg2"><button class=${"chip" + (L === "en" ? " on" : "")} aria-label="English" onClick=${() => setPrefs("en", theme)}>EN</button><button class=${"chip" + (L === "id" ? " on" : "")} aria-label="Bahasa Indonesia" onClick=${() => setPrefs("id", theme)}>ID</button></div></div></div>
        <div class="btns"><button class="btn" onClick=${() => setTab("pw")}>${t.pwMenu}</button>${d.consentMode !== "off" ? html`<button class="btn" onClick=${() => setTab("privacy")}>${t.cMenu}</button>` : null}<button class="btn" onClick=${async () => { await call("auth.logout").catch(() => {}); store.set("tt_session", null); setPhase("login"); }}>${t.logout}</button></div></section>` : null}
      ${tab === "set" && me.admin ? html`<${Settings} d=${d} t=${t} L=${L} act=${act} posName=${posName} name=${name} grp=${grp === "tasks" ? "team" : grp} setGrp=${setGrp} />` : null}
    </main>
    ${split ? html`<aside class="pane" aria-label="Detail">${shown
      ? html`<${Expand} onOne=${setOne} key=${"p" + shown.id} x=${shown} t=${t} L=${L} name=${name} act=${act} me=${me} d=${d} setMsg=${setMsg} close=${() => setSel(null)} />`
      : mtSel ? html`<div class="xpand mt"><${Meetings} d=${{ ...d, meetings: [mtSel] }} t=${t} L=${L} name=${name} act=${act} /></div>`
      : evSel ? html`<div class="xpand"><${EventForm} key=${evSel.id} d=${d} t=${t} L=${L} act=${act} posName=${posName} ev=${evSel} done=${() => setEvEdit(null)} /></div>`
      : html`<div class="paneempty">${say("Pilih item di daftar untuk melihat detailnya di sini.", "Pick an item in the list to see its details here.")}</div>`}</aside>` : null}
    <aside class="side">
      ${task && !HUB ? html`<${Detail} onOne=${setOne} x=${task} t=${t} L=${L} name=${name} act=${act} close=${() => setSel(null)} me=${me} fds=${d.admin ? d.admin.falseDones : null} ext=${(d.extReqs || []).filter((r) => r.task_id === task.id)} />` : null}
    </aside>
  </div>
  <//>
  ${HUB ? tab === "set" || tab === "report" || tab === "perf" || tab === "pw" || (tab === "manage" && isTk && pk && pk.size) ? null : html`<${SpeedDial} items=${plusItems} open=${plus} setOpen=${setPlus} pick=${pick} label=${t.plNew} />` : html`
  ${tab !== "set" && tab !== "report" && !(tab === "manage" && isTk && pk && pk.size) ? html`<button class="fab" onClick=${() => setPlus(true)} aria-label=${t.plNew}><span aria-hidden="true">＋</span><span class="fabt">${t.plNew}</span></button>` : null}
  ${plus ? html`<div class="sheetbg" onClick=${() => setPlus(false)}><div class="sheet" role="dialog" aria-label=${t.plNew} onClick=${(e) => e.stopPropagation()}>
    <h2 style="font-size:16px;margin:0">${t.plNew}</h2>
    ${plusItems.map(([k, l, h]) => html`<button class="sheetopt" onClick=${() => pick(k)}><b>${l}</b><span class="small muted">${h}</span></button>`)}
    <button class="btn" onClick=${() => setPlus(false)}>${t.cancel}</button></div></div>` : null}`}
  ${add ? html`<div class="sheetbg"><div class="sheet wide addsheet" role="dialog" aria-modal="true" aria-label=${(plusItems.find((x) => x[0] === add) || [])[1]}>
    <div class="shead"><h2 style="font-size:16px;margin:0">${t.plNew}: ${(plusItems.find((x) => x[0] === add) || [])[1]}</h2><button class="btn sm" aria-label=${t.close2} onClick=${() => setAdd(null)}>✕</button></div>
    ${add === "task" ? (me.admin ? html`<${Settings} formOnly=${true} done=${() => setAdd(null)} d=${d} t=${t} L=${L} act=${act} posName=${posName} name=${name} grp="tasks" only=${true} />` : html`<${NewLead} d=${d} t=${t} act=${act} close=${() => setAdd(null)} />`)
    : add === "event" ? html`<${EventForm} d=${d} t=${t} L=${L} act=${act} posName=${posName} ev=${null} done=${() => setAdd(null)} />`
    : add === "meeting" ? html`<${Meetings} formOnly=${true} done=${() => setAdd(null)} d=${d} t=${t} L=${L} name=${name} act=${act} />`
    : add === "leave" ? html`<${LeaveView} formOnly=${true} done=${() => setAdd(null)} d=${d} t=${t} L=${L} name=${name} act=${act} />`
    : html`<${Reminders} formOnly=${true} done=${() => setAdd(null)} d=${d} t=${t} L=${L} name=${name} act=${act} />`}
  </div></div>` : null}
  ${one && d.tasks.some((x) => x.id === one.id) ? html`<${BulkPicker} key=${one.id + one.start} start=${one.start} list=${[]} preset=${[one.id]} d=${d} t=${t} L=${L} name=${name} act=${act} setMsg=${setMsg} picked=${new Set([one.id])} setPicked=${() => {}} close=${() => setOne(null)} />` : null}
  ${xlOpen && d.canXl ? html`<div class="sheetbg" onClick=${() => setXlOpen(false)}><div class="sheet wide" role="dialog" aria-label=${t.xlTitle} onClick=${(e) => e.stopPropagation()}>
    <h2 style="font-size:16px;margin:0">${t.xlTitle}</h2><p class="small muted" style="margin:0">${t.xlNote}</p>
    <${ImportPanel} d=${d} t=${t} L=${L} act=${act} />
    <button class="btn" onClick=${() => setXlOpen(false)}>${t.close2 || t.cancel}</button></div></div>` : null}`;

  // Bulk: select several tasks in a group, then mark them Done or approve them in one go (each still checked by the server).
  async function runBulk(op, ids) {
    if (!ids.length || !(await ask(op === "done" ? t.bDoneQ(ids.length) : t.bCheckQ(ids.length)))) return;
    const j = await act("task.bulk", { op, ids });
    if (j) { setBulk(null); setMsg({ ok: !(j.result?.failed?.length), text: t.bRes(j.result?.ok ?? 0, j.result?.failed?.length ?? 0) }); }
  }
  function Group({ title, list, color, fold, id, total, grouped, ag = [], pre = null, rev }) {
    const sorted = list.slice().sort((a, b) => (new Date(a.activeDue) - new Date(b.activeDue)) * (rev ? -1 : 1)), cap = more[id] || 30;
    const actionable = sorted.filter((x) => x.can.done || x.can.check);
    const on = bulk && bulk.group === id;
    const chosen = on ? actionable.filter((x) => bulk.ids.has(x.id)) : [];
    const nDone = chosen.filter((x) => x.can.done).length, nCheck = chosen.filter((x) => x.can.check).length;
    const allCheck = sorted.filter((x) => x.can.check);
    const bar = !grouped && actionable.length > 1 ? html`<div class="btns bulkbar" style="padding:0 16px 8px;flex-wrap:wrap">
      ${!on ? html`<button class="btn sm" onClick=${(e) => { e.preventDefault(); setBulk({ group: id, ids: new Set() }); }}>${HUB ? "" : "☑ "}${t.bPick}</button>
        ${allCheck.length > 1 ? html`<button class="btn sm g" onClick=${(e) => { e.preventDefault(); runBulk("check", allCheck.map((x) => x.id)); }}>${HUB ? "" : "✔️ "}${t.bApproveAll(allCheck.length)}</button>` : null}`
      : html`<button class="btn sm" onClick=${() => setBulk({ group: id, ids: new Set(chosen.length === actionable.length ? [] : actionable.map((x) => x.id)) })}>${chosen.length === actionable.length ? t.bNone : t.bAll}</button>
        ${actionable.some((x) => x.can.done) ? html`<button class="btn sm g" disabled=${!nDone} onClick=${() => runBulk("done", chosen.filter((x) => x.can.done).map((x) => x.id))}>${HUB ? "" : "✅ "}${t.bDone} (${nDone})</button>` : null}
        ${actionable.some((x) => x.can.check) ? html`<button class="btn sm g" disabled=${!nCheck} onClick=${() => runBulk("check", chosen.filter((x) => x.can.check).map((x) => x.id))}>${HUB ? "" : "✔️ "}${t.bCheck} (${nCheck})</button>` : null}
        <button class="btn sm" onClick=${() => setBulk(null)}>${t.cancel}</button>`}</div>` : null;
    const pick = (x) => { const s2 = new Set(bulk.ids); s2.has(x.id) ? s2.delete(x.id) : s2.add(x.id); setBulk({ group: id, ids: s2 }); };
    const rowSel = (x) => (x.can.done || x.can.check) ? html`<label class="row bulkrow"><input type="checkbox" checked=${bulk.ids.has(x.id)} onChange=${() => pick(x)} aria-label=${x.title} /><span class="grow"><b>${x.title}</b><span class="small muted">${x.assignees.map((a) => name(a.person_id)).join(", ")} · ${fmt(x.activeDue, L)}</span></span><${Pill} k=${x.status}>${t.st[x.status]}<//></label>` : rowOf(x);
    const head = html`<h2 style=${"font-size:15px;" + (color && list.length ? "color:" + color : "")}>${title}</h2><span class="small muted">${total ?? list.length}${fold ? " ▾" : ""}</span>`;
    const agRows = ag.length ? html`<div class="small muted" style="padding:6px 16px 0"><b>${t.agF[2]}</b> · ${ag.length}</div>${ag.map((x) => { const z = sh(x.at); return html`<button class="cal" style="padding:8px 16px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;cursor:pointer" onClick=${() => goManage("agenda")}><div class="calday"><span class="small muted">${DAY[L][z.getUTCDay()]}</span><b>${z.getUTCDate()} ${MON[L][z.getUTCMonth()]}</b></div><div><b>${x.title}</b><div class="small muted">${hm(x.at, L)} · ${x.kind === "mt" ? t.kMeet : t.kEvent}</div></div></button>`; })}${list.length ? html`<div class="small muted" style="padding:6px 16px 0"><b>${t.agF[1]}</b> · ${list.length}</div>` : null}` : null;
    const units = grouped ? groupTasks(sorted) : sorted;
    const rows = html`${pre}${HUB && list.length ? html`<div class="thead" aria-hidden="true"><span>${say("Tugas", "Task")}</span><span>Deadline</span><span>Status</span></div>` : null}${agRows}${!list.length && !ag.length ? html`<div class="row subtle" style="cursor:default">${t.none}</div>` : null}${bar}${grouped ? units.slice(0, cap).map((g) => g.items.length > 1 ? html`<details key=${"gn" + g.key} class="agtk"><summary class="small" style="padding:6px 16px;cursor:pointer">${groupHead(g, t, L, true)}</summary>${groupBody(g, t, rowOf)}</details>` : rowOf(g.items[0])) : sorted.slice(0, on ? 1e9 : cap).map(on ? rowSel : rowOf)}${!on && units.length > cap ? html`<div class="moreb"><button class="btn sm" onClick=${() => setMore({ ...more, [id]: cap + 30 })}>${t.moreN(Math.min(30, units.length - cap), units.length - cap)}</button></div>` : null}`;
    if (fold) return html`<details class="card flush fold" id=${id} style="scroll-margin-top:76px"><summary class="ghead" style="cursor:pointer;list-style:none">${head}</summary>${rows}</details>`;
    return html`<section class="card flush" id=${id} style="scroll-margin-top:76px"><div class="ghead">${head}</div>${rows}</section>`;
  }
  function rowOf(x) {
      if (x.planned) return html`<div class="row" style="cursor:default"><span class="grow"><b>${x.title}</b><span class="small muted">${x.assignees.map((a) => name(a.person_id)).join(", ")} · ${SEC[x.section] || x.section}${x.rotate ? " · " + t.rot : ""}</span><span class="small muted">${t.deadline} ${fmt(x.activeDue, L)}</span>${x.shiftFrom ? html`<span class="small muted">${t.shifted(fmtD(x.shiftFrom, L))}</span>` : null}</span><span class="pills"><span class="pill">${t.plan}</span></span></div>`;
      {
        const prog = x.mode === "all" && open(x) ? ` · ${x.assignees.filter((a) => a.done_at).length}/${x.assignees.length}` : "";
        const due = x.status === "checked" ? `${t.checkedAt} ${fmt(x.checkedAt, L)}` : `${x.status === "returned" ? t.revDue : t.deadline} ${fmt(x.activeDue, L)}${over(x) ? " · " + t.late : ""}`;
        const dToday = HUB && open(x) && !over(x) && wibDate(x.activeDue) === wibDate();
        const dueCell = HUB ? html`<span class=${"small cdue " + (over(x) ? "late" : dToday ? "due-today" : "muted")}>${due}${dToday ? " · " + say("hari ini", "today") : ""}</span>` : null;
        const meta = [x.assignees.map((a) => name(a.person_id)).join(", "), SEC[x.section] || x.section].concat(x.checker ? [`${t.checker}: ${name(x.checker)}`] : []).join(" · ");
        const btn = html`<button class=${"row" + (sel === x.id ? " sel" : "")} aria-expanded=${HUB ? xpand.sel === x.id : null} onClick=${() => openTask(x.id)}>
          <span class="grow"><b>${x.title}</b><span class="small muted">${meta}</span>${HUB ? null : html`<span class=${"small " + (over(x) ? "late" : "muted")}>${due}</span>`}${x.shiftFrom ? html`<span class="small muted">${t.shifted(fmtD(x.shiftFrom, L))}</span>` : null}</span>${dueCell}
          <span class="pills"><${Steps} x=${x} />${x.changed ? html`<span class="pill p-changed">${t.changed}</span>` : null}<${Pill} k=${x.status}>${t.st[x.status]}${prog}<//></span>
        </button>`;
        // One tap for the usual action: my own open task, or a check that is waiting for me.
        const quick = open(x) && x.can.done && mineOpen(x) && new Date(x.activeDue) < Date.now() + 7 * 864e5 ? html`<button class="btn sm g" data-fx="confetti" onClick=${() => act("task.done", { id: x.id, note: "" })}>${t.qDone}</button>`
          : x.can.check ? html`<button class="btn sm g" data-fx="stamp" onClick=${async () => { if (await ask(t.bCheckQ(1))) act("task.check", { id: x.id, note: "" }); }}>${t.bCheck}</button>` : null;
        const line = quick ? html`<div class="rowq">${btn}${quick}</div>` : btn;
        return HUB ? html`${line}${xpand(x.id)}` : line;
      }
  }
}

// Progress strip: one dot for the work itself, then one per check level.
function Steps({ x }) {
  const total = 1 + (x.levels || 0);
  const filled = x.status === "checked" ? total : x.status === "done" ? 1 + (x.step || 0) : 0;
  return html`<span class="steps" aria-hidden="true">${Array.from({ length: total }, (_, i) => html`<i class=${i < filled ? "on" : i === filled && x.status !== "checked" ? (x.status === "returned" && i === 0 ? "ret" : "cur") : ""}></i>`)}</span>`;
}

// Vertical timeline of the check chain: work -> each checker -> closed.
function Timeline({ x, t, L, name }) {
  const who = x.assignees.map((a) => name(a.person_id)).join(", ");
  const items = [];
  if (x.status === "returned") items.push({ s: "ret", h: x.returnKind === "undone" ? t.tlUndone : t.tlReturned, who, sub: `${t.revDue} ${fmt(x.returnDue, L)}` });
  else items.push({ s: x.status === "todo" ? "cur" : "on", h: t.tlDone, who, sub: x.status === "todo" ? `${t.deadline} ${fmt(x.activeDue, L)}` : fmt(x.revisionDone || x.firstDone, L) });
  (x.chain || []).slice(0, x.levels || 0).forEach((p, i) => {
    const st = x.status === "checked" || (x.status === "done" && i < x.step) ? "on" : x.status === "done" && i === x.step ? "cur" : "";
    items.push({ s: st, h: name(p), who: `${t.checker} ${i + 1}`, sub: st === "cur" ? t.tlNow : st ? "" : t.tlWait });
  });
  items.push({ s: x.status === "checked" ? "on" : "", h: t.tlClosed, sub: x.checkedAt ? fmt(x.checkedAt, L) : "" });
  return html`<ol class="tl">${items.map((it) => html`<li class=${"tl-" + (it.s || "off")}>
    <span class="tl-dot" aria-hidden="true">${it.s === "on" ? "✓" : it.s === "ret" ? "!" : ""}</span>
    <div><b>${it.h}</b>${it.who ? html` <span class="small muted">· ${it.who}</span>` : null}${it.sub ? html`<div class="small muted">${it.sub}</div>` : null}</div>
  </li>`)}</ol>`;
}

function Detail({ x, t, L, name, act, close, me, fds, ext, onOne }) {
  const [ed, setEd] = useState(""), [etm, setEtm] = useState(""), [er, setEr] = useState("");
  const extPend = (ext || []).find((r) => r.status === "pending");
  const fdList = (fds || []).filter((f) => f.task_id === x.id);
  const [conf, setConf] = useState(false), [who, setWho] = useState(null), [note, setNote] = useState(""), [rt, setRt] = useState("17:30"), [nd, setNd] = useState(""), [ntm, setNtm] = useState(""), [np, setNp] = useState(""), [err, setErr] = useState("");
  useEffect(() => { setNote(""); setErr(""); setNd(""); setNtm(""); setNp(""); setConf(false); setWho(null); setAddP(""); setRemP(""); setMode(""); }, [x.id]);
  const [addP, setAddP] = useState(""), [remP, setRemP] = useState(""), [mode, setMode] = useState("");
  // History is fetched when a task is opened, and again after its status changes.
  const [log, setLog] = useState(null);
  useEffect(() => { let live = true; setLog(null); call("task.log", { id: x.id }).then((j) => live && setLog(j.log)).catch(() => live && setLog([])); return () => { live = false; }; }, [x.id, x.status, x.step, x.returns]);
  const badge = (v, lim) => v ? html` <${Pill} k=${new Date(v) <= new Date(lim) ? "checked" : "returned"}>${new Date(v) <= new Date(lim) ? t.onTime : t.late}<//>` : null;
  const acts = [];
  if (x.can.done) acts.push(["g", t.markDone, () => act("task.done", { id: x.id, note }), "confetti"]);
  if (x.can.check) acts.push(["g", x.step + 1 >= x.levels ? t.checkClose : t.checkPass, () => act("task.check", { id: x.id, note }), "stamp"]);
  const doneBy = x.assignees.filter((a) => a.done_at || a.first_done_at).map((a) => a.person_id);
  const whoSel = who || doneBy;
  if (x.can.ret) acts.push(["w", t.giveBack, () => { if (!note.trim()) { setErr(t.needNote); return; } act("task.return", { id: x.id, note, time: rt, kind: "fix" }); }, "shake"]);
  if (x.can.ret) acts.push(["d", conf ? t.undoneConfirm : t.undone, () => {
    if (!note.trim()) { setErr(t.needNote); return; }
    if (!conf) { setConf(true); return; }
    if (x.mode === "all" && x.assignees.length > 1 && !whoSel.length) { setErr(t.undoneWho); return; }
    act("task.return", { id: x.id, note, time: rt, kind: "undone", who: x.mode === "all" ? whoSel : undefined });
  }, "shake"]);
  if (x.can.direct) acts.push(["g", t.direct, () => act("task.direct", { id: x.id, note }), "stamp"]);
  const noAct = !acts.length && !x.can.edit;
  return html`<section class="card" id="detail" style="scroll-margin-top:76px">
    <div class="kv" style="align-items:center"><span>${t.detail}</span><button class="btn sm" aria-label=${t.close} onClick=${close}>✕</button></div>
    <h2 style="font-size:18px">${x.title}</h2>
    <div class="btns"><${Pill} k=${x.status}>${t.st[x.status]}<//>${x.changed ? html`<span class="pill p-changed">${t.changed}</span>` : null}</div>
    <div class="kv"><span>${t.pic}</span><span>${x.assignees.map((a) => name(a.person_id)).join(", ")}${x.mode === "all" && x.assignees.length > 1 ? ` (${t.allMode})` : ""}</span></div>
    <div class="kv"><span>${t.section}</span><span>${SEC[x.section] || x.section}</span></div>
    ${x.recurring ? html`<div class="kv"><span>${t.recurring}</span><span>${t.yes}</span></div>` : null}
    <div class="kv"><span>${x.returnDue ? t.revDue : t.deadline}</span><span class=${isOpenTk(x) && new Date(x.activeDue) < new Date() ? "late" : ""}><b>${fmt(x.activeDue, L)}</b></span></div>
    ${x.shiftFrom ? html`<div class="kv"><span>${t.deadline}</span><span class="small">${t.shifted(fmtD(x.shiftFrom, L))}</span></div>` : null}
    ${acts.length ? html`<${More} label=${t.note} force=${!!err || conf} tag=${x.can.ret ? t.noteRet : t.opt}><textarea ...${acf("tasknote")} class="inp" rows="3" aria-label=${t.note} placeholder=${t.notePh} value=${note} onInput=${(e) => { setNote(e.target.value); setErr(""); }}></textarea>
      ${x.can.ret ? html`<${Field} label=${t.retTime} hint=${t.retHint}><input class="inp" type="time" style="max-width:160px" value=${rt} onInput=${(e) => setRt(e.target.value)} /><//>` : null}<//>` : null}
    ${x.can.ret && conf ? html`<div class="sep"><p class="small" style="margin:0 0 6px"><b>${t.undone}.</b> ${t.undoneWarn}</p>
      ${x.mode === "all" && x.assignees.length > 1 ? html`<b class="small">${t.undoneWho}</b>${x.assignees.map((a) => html`<label class="small" style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" checked=${whoSel.includes(a.person_id)} onChange=${(e) => setWho(e.target.checked ? [...whoSel, a.person_id] : whoSel.filter((p) => p !== a.person_id))} /> ${name(a.person_id)}</label>`)}` : null}
      <button class="btn sm" onClick=${() => setConf(false)}>${t.back}</button></div>` : null}
    ${err ? html`<p class="err" role="alert">${err}</p>` : null}
    ${acts.length ? html`<div class="btns">${acts.map(([k, l, f, fx]) => html`<button class=${"btn " + k} data-fx=${fx} onClick=${f}>${l}</button>`)}</div>` : null}
    ${fdList.length ? html`<div class="sep"><b class="small">${t.fdList}</b>${fdList.map((f) => html`<div class="kv"><span>${name(f.person_id)} · ${fmt(f.at, L)}</span><button class="btn sm" onClick=${async () => { if (await ask(t.fdRevertQ)) act("admin.falsedone.revert", { id: f.id }); }}>${t.fdRevert}</button></div>`)}</div>` : null}
    ${extPend ? html`<div class="warn" role="status"><b>${t.extPend}: ${fmt(extPend.new_due, L)}</b><span class="small">${extPend.reason}</span>${extPend.person_id === me.id ? html`<button class="btn sm d" onClick=${() => act("task.ext.cancel", { id: extPend.id })}>${t.extCancel}</button>` : null}</div>` : null}
    ${x.can.ext && !extPend ? html`<${More} label=${t.extTitle}>
      <div class="fgrid"><${Field} label=${t.extDate}><input class="inp" type="date" value=${ed} onInput=${(e) => setEd(e.target.value)} /><//><${Field} label=${t.newTime}><input class="inp" type="time" value=${etm} onInput=${(e) => setEtm(e.target.value)} /><//></div>
      <${Field} label=${t.extReason}><textarea ...${acf("reason")} class="inp" rows="2" value=${er} onInput=${(e) => setEr(e.target.value)}></textarea><//>
      <div><button class="btn" onClick=${async () => { if (await act("task.ext.req", { id: x.id, date: ed, time: etm || undefined, reason: er }, t.extSent)) { setEd(""); setEtm(""); setEr(""); } }}>${t.extSend}</button></div><//>` : null}
    ${x.can.edit ? html`<${More} label=${t.editTitle} tag=${t.editTag}>
      <div class="fgrid"><${Field} label=${t.newDl}><input class="inp" type="date" value=${nd} onInput=${(e) => setNd(e.target.value)} /><//><${Field} label=${t.newTime}><input class="inp" type="time" value=${ntm} onInput=${(e) => setNtm(e.target.value)} /><//></div>
      ${x.swap.length ? html`<${Field} label=${t.newPic}><${Sel} label=${t.newPic} value=${np} onChange=${setNp} opts=${[{ v: "", l: t.keep }].concat(x.swap.map((p) => ({ v: p.from + ">" + p.to, l: `${name(p.from)} ${t.swapFrom} ${name(p.to)}` })))} /><//>` : null}
      <div class="fgrid">
        ${(x.add || []).length ? html`<${Field} label=${t.addPic}><${Sel} label=${t.addPic} value=${addP} onChange=${setAddP} opts=${[{ v: "", l: t.none2 }].concat(x.add.map((p) => ({ v: p, l: name(p) })))} /><//>` : null}
        ${(x.remove || []).length ? html`<${Field} label=${t.removePic}><${Sel} label=${t.removePic} value=${remP} onChange=${setRemP} opts=${[{ v: "", l: t.none2 }].concat(x.remove.map((p) => ({ v: p, l: name(p) })))} /><//>` : null}
        ${x.assignees.length > 1 || addP ? html`<${Field} label=${t.modeNow}><${Sel} label=${t.modeNow} value=${mode || x.mode} onChange=${setMode} opts=${["any", "all"].map((k) => ({ v: k, l: t.mode[k] }))} /><//>` : null}
      </div>
      <div><button class="btn" onClick=${() => { const [from, to] = np ? np.split(">") : []; act("task.edit", { id: x.id, date: nd || undefined, time: ntm || undefined, person: to || undefined, from, add: addP || undefined, remove: remP || undefined, mode: mode && mode !== x.mode ? mode : undefined, note }); }}>${t.save}</button></div><//>` : null}
    ${onOne && me.level >= 2 && (x.can.edit || x.can.del) ? html`<div class="btns">${x.can.edit ? html`<button class="btn" onClick=${() => onOne({ id: x.id, start: "edit" })}>${t.oneEdit}</button>` : null}${x.can.del ? html`<button class="btn d" onClick=${() => onOne({ id: x.id, start: "delete" })}>${t.oneDel}</button>` : null}</div>` : null}
    <div class="sep"><b class="small">${t.checks}${x.levels ? "" : " · " + t.noCheck}</b><${Timeline} x=${x} t=${t} L=${L} name=${name} /></div>
    <div class="sep"><b class="small">${t.times}</b>
      ${x.returnDue ? html`<div class="kv"><span>${t.deadline}</span><span>${fmt(x.due, L)}</span></div>` : null}
      ${x.kpiDue !== x.due ? html`<div class="kv"><span>${t.kpiDue}</span><span>${fmt(x.kpiDue, L)}</span></div>` : null}
      ${x.mode === "all" && x.assignees.length > 1 ? x.assignees.map((a) => html`<div class="kv"><span>${t.part} ${name(a.person_id)}</span><span>${fmt(a.done_at, L)}${badge(a.done_at, x.kpiDue)}</span></div>`) : null}
      <div class="kv"><span>${t.firstDone}</span><span>${fmt(x.firstDone, L)}${badge(x.firstDone, x.kpiDue)}</span></div>
      ${x.returnDue ? html`<div class="kv"><span>${t.revDue}</span><span>${fmt(x.returnDue, L)}</span></div><div class="kv"><span>${t.revDone}</span><span>${fmt(x.revisionDone, L)}${badge(x.revisionDone, x.returnDue)}</span></div>` : null}
      ${x.checkedAt ? html`<div class="kv"><span>${t.checkedAt}</span><span>${fmt(x.checkedAt, L)}</span></div>` : null}
    </div>
    ${noAct ? html`<p class="small muted" style="margin:0;background:var(--soft);border-radius:var(--rc);padding:8px 10px">${x.status === "checked" ? t.closedTxt : x.status === "done" && x.checker ? `${t.waitFor} ${name(x.checker)}.` : t.viewOnly}</p>` : null}
    <div class="sep"><b class="small">${t.history}</b>
      ${log === null ? html`<div class="small muted">${t.loadingLog}</div>` : null}
      ${(log || []).slice().reverse().map((h) => html`<div class="small"><div class="subtle">${fmt(h.at, L)} · ${h.by_person ? name(h.by_person) : t.system}</div><div>${L === "id" ? h.text_id : h.text_en}</div>${h.note ? html`<div class="note">${h.note}</div>` : null}</div>`)}
    </div>
  </section>`;
}

// One-off task by a Jr Spv for staff in their own section (the server enforces the same scope).
function NewLead({ d, t, act, close }) {
  const me = d.me;
  const staff = d.people.filter((p) => p.section === me.section && p.level < me.level).sort((a, b) => a.name.localeCompare(b.name));
  const [f, setF] = useState({ title: "", people: [], mode: "any", date: "", time: "", levels: "1", note: "" });
  return html`<section class="card" id="newlead" style="scroll-margin-top:76px"><div class="kv" style="align-items:center"><b>${t.newLead}</b><button class="btn sm" aria-label=${t.close2} onClick=${close}>✕</button></div>
    <p class="small muted" style="margin:0">${t.newLeadNote}</p>
    <${Field} label=${t.fTi}><input ...${acf("task")} class="inp" value=${f.title} onInput=${(e) => setF({ ...f, title: e.target.value })} /><//>
    <fieldset style="border:1px solid var(--line);border-radius:var(--rc);padding:8px 10px;margin:0"><legend class="small"><b>${t.pickPeople}</b>${f.people.length ? ` · ${f.people.length}` : ""}</legend>
      ${staff.map((p) => html`<label class="small" style="display:flex;gap:8px;align-items:center;margin:3px 0"><input type="checkbox" checked=${f.people.includes(p.id)} onChange=${(e) => setF({ ...f, people: e.target.checked ? [...f.people, p.id] : f.people.filter((x) => x !== p.id) })} />${p.name}</label>`)}</fieldset>
    <div class="fgrid">
      ${f.people.length > 1 ? html`<${Field} label=${t.fMode}><${Sel} label=${t.fMode} value=${f.mode} opts=${["any", "all"].map((k) => ({ v: k, l: t.mode[k] }))} onChange=${(v) => setF({ ...f, mode: v })} /><//>` : null}
      <${Field} label=${t.date}><input class="inp" type="date" value=${f.date} onInput=${(e) => setF({ ...f, date: e.target.value })} /><//>
      <${Field} label=${t.newTime}><input class="inp" type="time" value=${f.time} onInput=${(e) => setF({ ...f, time: e.target.value })} /><//>
      <${Field} label=${t.fLv}><${Sel} label=${t.fLv} value=${f.levels} opts=${[0, 1, 2].map((n) => ({ v: String(n), l: t.lvOpt[n] }))} onChange=${(v) => setF({ ...f, levels: v })} /><//>
    </div>
    <${Field} label=${t.note}><textarea ...${acf("tasknote")} class="inp" rows="2" placeholder=${t.opt} value=${f.note} onInput=${(e) => setF({ ...f, note: e.target.value })}></textarea><//>
    <div><button class="btn p" onClick=${async () => { if (!f.people.length) { await ask(t.needPeople); return; } if (await act("task.add", { spec: { title: f.title.trim(), people: f.people, mode: f.mode, freq: "once", date: f.date, time: f.time || undefined, levels: f.levels, note: f.note } })) close(); }}>${t.addTask}</button></div>
  </section>`;
}

/** Agenda items = scheduled meetings + events (meetings carry no target: shown to all, reminded to proposer and Spv+). */
function agendaItems(d, t) {
  return [
    ...d.events.map((e) => ({ id: e.id, at: e.at, title: e.title, kind: "ev", mine: e.mine, ev: e })),
    ...d.meetings.filter((m) => m.stage === "scheduled").map((m) => ({ id: m.id, at: m.when_at, title: m.topic, kind: "mt", mine: m.proposer === d.me.id || d.me.level >= 3 })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at));
}
const evTarget = (e, t, name, posName) => e.target_kind === "people" ? e.target_people.map(name).join(", ") : e.target_kind === "positions" ? e.target_positions.map(posName).join(", ") : t.evAll;

function EventForm({ d, t, L, act, ev, done, posName }) {
  const me = d.me, lead = me.level === 2 && !me.admin;
  const okSec = (s) => !lead || s === me.section || s === "ALL";
  const [f, setF] = useState(() => ev ? { title: ev.title, date: wibDate(ev.at), time: hm(ev.at, "en"), note: ev.note || "", kind: ev.target_kind, people: ev.target_people.slice(), positions: ev.target_positions.slice() }
    : { title: "", date: wibDate(), time: "09:00", note: "", kind: lead ? "people" : "all", people: [], positions: [] });
  const [err, setErr] = useState("");
  const tog = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const kinds = [["all", t.evAll], ["people", t.evPeople], ["positions", t.evPos]].filter(([k]) => !(lead && k === "all"));
  async function save() {
    if (f.kind === "people" && !f.people.length || f.kind === "positions" && !f.positions.length) return setErr(t.evNeed);
    setErr("");
    if (await act("event.save", { id: ev?.id, title: f.title, date: f.date, time: f.time, note: f.note, kind: f.kind, people: f.people, positions: f.positions })) done();
  }
  return html`<section class="card" id="evform" style="gap:10px"><h2 style="font-size:15px">${ev ? t.evEditT : t.evNew}</h2>
    <p class="small muted" style="margin:0">${t.evNote}${lead ? " " + t.evLead : ""}</p>
    <label class="f">${t.evTitleL}<input ...${acf("event")} class="inp" maxlength="160" value=${f.title} onInput=${(e) => setF({ ...f, title: e.target.value })} /></label>
    <div class="fgrid"><label class="f">${t.evDateL}<input class="inp" type="date" value=${f.date} onInput=${(e) => setF({ ...f, date: e.target.value })} /></label>
      <label class="f">${t.evTimeL}<input class="inp" type="time" value=${f.time} onInput=${(e) => setF({ ...f, time: e.target.value })} /></label></div>
    <div class="f">${t.evFor}<div class="seg2" style="flex-wrap:wrap">${kinds.map(([k, l]) => html`<button class=${"chip" + (f.kind === k ? " on" : "")} aria-pressed=${f.kind === k} onClick=${() => setF({ ...f, kind: k })}>${l}</button>`)}</div></div>
    ${f.kind === "people" ? html`<div class="evpick" style="display:flex;gap:6px;flex-wrap:wrap">${d.people.filter((p) => okSec(p.section)).map((p) => html`<button class=${"chip" + (f.people.includes(p.id) ? " on" : "")} aria-pressed=${f.people.includes(p.id)} onClick=${() => tog("people", p.id)}>${p.name}</button>`)}</div>` : null}
    ${f.kind === "positions" ? html`<div class="evpick" style="display:flex;gap:6px;flex-wrap:wrap">${d.positions.filter((p) => okSec(p.section)).map((p) => html`<button class=${"chip" + (f.positions.includes(p.id) ? " on" : "")} aria-pressed=${f.positions.includes(p.id)} onClick=${() => tog("positions", p.id)}>${p.name}</button>`)}</div>` : null}
    <label class="f">${t.evNoteL}<input ...${acf("eventnote")} class="inp" maxlength="500" value=${f.note} onInput=${(e) => setF({ ...f, note: e.target.value })} /></label>
    ${err ? html`<p class="late small" role="alert" style="margin:0">${err}</p>` : null}
    <div class="btns"><button class="btn p" disabled=${!f.title.trim()} onClick=${save}>${t.evSave}</button><button class="btn" onClick=${done}>${t.cancel}</button></div>
  </section>`;
}

/** Supervisors see per-outlet tasks as one line per task and day ("Rekon kas outlet · 22 outlet"), opened to list the outlets. */
const KIND_RE = /\s+(?:sd\s+|s\.d\.?\s+)?(?:\d{1,2}\s+)?(?:januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)(?:\s+\d{4})?\s*$/i;
/** Kind of task: the title without the unit and without the period at the end ("Posting Bank sd 3 Januari 2027" -> "Posting Bank"). Same rule as kindOf() in monitor.ts. */
const kindOf = (x) => { const b = baseTitle(x); return b.replace(KIND_RE, "").replace(/\s+\d{4}$/, "").replace(/\s+/g, " ").trim() || b; };
const baseTitle = (x) => x.unit && x.title.endsWith(" · " + x.unit) ? x.title.slice(0, -(3 + x.unit.length)) : x.title;
function anchorFor(freq, start, wd, dom) {
  if (!start || (freq !== "w" && freq !== "m" && freq !== "weekly" && freq !== "monthly")) return start;
  const d0 = new Date(start + "T00:00:00Z");
  if (freq === "w" || freq === "weekly") { while (d0.getUTCDay() !== Number(wd)) d0.setUTCDate(d0.getUTCDate() + 1); return d0.toISOString().slice(0, 10); }
  for (let i = 0; i < 14; i++) {
    const c = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() + i, Number(dom)));
    if (c.getUTCDate() === Number(dom) && c.toISOString().slice(0, 10) >= start) return c.toISOString().slice(0, 10);
  }
  return start;
}
const WDAYS = [1, 2, 3, 4, 5, 6, 0];


// "Waiting for my check", approve in bulk by task or by person. Only tasks the PIC already marked Done can be approved here;
// open tasks of the same kind are only counted ("belum Done"). Each approval is still validated by the server.
function CheckBoard({ list, all, t, L, name, act, setMsg, goPick, openTask, xpand }) {
  const [by, setBy] = useState("task"), [openK, setOpenK] = useState(null);
  const open2 = (x) => x.status === "todo" || x.status === "returned";
  const keyOf = (x) => by === "task" ? kindOf(x) : (x.assignees[0] ? x.assignees[0].person_id : "?");
  const labelOf = (k, x) => by === "task" ? k : name(k);
  const gs = new Map();
  for (const x of list) { const k = keyOf(x); if (!gs.has(k)) gs.set(k, { k, label: labelOf(k, x), items: [] }); gs.get(k).items.push(x); }
  const pend = (g) => all.filter((x) => open2(x) && keyOf(x) === g.k && !g.items.includes(x)).length;
  const run = async (ids) => {
    let ok = 0, failed = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const j = await act("task.bulk", { op: "check", ids: ids.slice(i, i + 100) });
      if (!j) { failed += ids.length - i; break; }
      ok += j.result?.ok ?? 0; failed += j.result?.failed?.length ?? 0;
    }
    setMsg({ ok: !failed, text: t.bRes(ok, failed) });
  };
  const groups = [...gs.values()].sort((a, b) => b.items.length - a.items.length);
  return html`<section class="card flush" id="g-mine"><div class="ghead"><h2 style="font-size:15px">${t.gCheck}</h2><span class="small muted">${list.length}</span></div>
    <div class="seg2" role="group" style="padding:0 16px 8px">${[["task", t.cbTask], ["person", t.cbPerson]].map(([k, l]) => html`<button class=${"chip" + (by === k ? " on" : "")} aria-pressed=${by === k} onClick=${() => { setBy(k); setOpenK(null); }}>${l}</button>`)}</div>
    <div class="btns" style="padding:0 16px 10px">${groups.length > 1 ? html`<button class="btn sm g" onClick=${async () => { if (await ask(t.bCheckQ(list.length))) run(list.map((x) => x.id)); }}>${t.cbAll(list.length)}</button>` : null}<button class="btn sm" onClick=${() => goPick(list.map((x) => x.id))}>${HUB ? "" : "☑ "}${t.pkMore}</button></div>
    ${groups.map((g) => { const np = pend(g), o = openK === g.k, x1 = g.items.length === 1 ? g.items[0] : null; return html`<div class="row" style="cursor:default;flex-wrap:wrap;align-items:center;gap:8px">
      <button class="grow" style="all:unset;cursor:pointer;flex:1;min-width:0" aria-expanded=${o} onClick=${() => x1 ? openTask(x1.id) : setOpenK(o ? null : g.k)}><b class="lkt">${x1 ? x1.title : g.label}</b><span class="small muted" style="display:block">${x1 ? `${name(x1.assignees[0]?.person_id)} · ${fmtD(wibDate(x1.activeDue), L)}` : `${t.pkCnt(g.items.length)} ${o ? "▴" : "▾"}`}${np ? ` · ${t.cbPend(np)}` : ""}</span></button>
      <button class="btn sm g" onClick=${async () => { if (await ask(t.bCheckQ(g.items.length))) run(g.items.map((x) => x.id)); }}>${x1 ? t.bCheck : t.cbOk(g.items.length)}</button>
      ${o ? html`<div style="flex-basis:100%;display:flex;flex-direction:column;gap:4px">${g.items.slice().sort((a, b) => new Date(a.activeDue) - new Date(b.activeDue)).map((x) => html`<button class="small cbi" onClick=${() => openTask(x.id)}><span class="lkt">${by === "task" ? (baseTitle(x) !== g.k ? baseTitle(x) + " · " : "") + name(x.assignees[0]?.person_id) : baseTitle(x)}${x.unit ? " · " + x.unit : ""}</span><span class="muted">${fmtD(wibDate(x.activeDue), L)} ›</span></button>`)}</div>` : null}</div>${g.items.map((x) => xpand(x.id))}`; })}</section>`;
}

// Bulk actions for approvers: pick any tasks (by filter, by kind or one by one), then approve, return, finish, edit or delete them
// in one go. Every task is still checked by the server; the ones that fail are reported with the reason.
const errText = (t, e) => t.errs[e] || e;
async function runTasks(act, t, setMsg, body, ids) {
  let ok = 0; const errs = {}; let failed = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const j = await act("task.bulk", { ...body, ids: ids.slice(i, i + 100) });
    if (!j) { if (!ok && !failed) return false; failed += ids.length - i; break; }
    ok += j.result?.ok ?? 0;
    for (const f of j.result?.failed || []) { failed++; errs[f.err] = (errs[f.err] || 0) + 1; }
  }
  setMsg({ ok: !failed, text: `${t.pkRes(ok, failed)}${failed ? " " + Object.entries(errs).slice(0, 3).map(([e, n]) => `${n}× ${errText(t, e)}`).join(" ") : ""}` });
  return true;
}
function BulkPicker({ list, d, t, L, name, act, setMsg, picked, setPicked, close, preset, top, info, start }) {
  const [openK, setOpenK] = useState(null), [sheet, setSheet0] = useState(start || null);
  const setSheet = (v) => (start && !v ? close() : setSheet0(v));
  const E0 = { dm: "", date: "", shift: "1", dir: "1", time: "", from: "", to: "", add: "", remove: "", levels: "", find: "", repl: "", note: "", kind: "fix" };
  const [f, setF] = useState(E0), up = (k) => (v) => setF((o) => ({ ...o, [k]: v }));
  const can = (x) => x.can && (x.can.done || x.can.check || x.can.edit || x.can.del);
  const base = preset ? d.tasks.filter((x) => picked.has(x.id) || (preset || []).includes(x.id)) : list;
  const rows = base.filter((x) => can(x)).sort((a, b) => new Date(a.activeDue) - new Date(b.activeDue));
  const gs = new Map(); for (const x of rows) { const k = kindOf(x); if (!gs.has(k)) gs.set(k, []); gs.get(k).push(x); }
  const groups = [...gs.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const sel = d.tasks.filter((x) => picked.has(x.id) && can(x));
  const of = (k) => sel.filter((x) => x.can[k]).map((x) => x.id);
  const A = { check: of("check"), done: of("done"), edit: of("edit"), del: of("del") };
  const set = (ids, on) => { const n = new Set(picked); for (const id of ids) on ? n.add(id) : n.delete(id); setPicked(n); };
  const allOn = rows.length > 0 && rows.every((x) => picked.has(x.id));
  const go = async (body, ids) => { if (await runTasks(act, t, setMsg, body, ids)) { setSheet(null); setF(E0); setPicked(new Set()); if (preset) close(); } };
  const pics = [...new Set(sel.filter((x) => x.can.edit).flatMap((x) => x.assignees.map((a) => a.person_id)))].sort((a, b) => name(a).localeCompare(name(b)));
  const ppl = d.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ v: p.id, l: p.name }));
  const edit = () => { const e = {};
    if (f.dm === "date" && f.date) e.date = f.date; if (f.dm === "shift" && Number(f.shift)) e.shift = Number(f.shift) * Number(f.dir); if (f.time) e.time = f.time;
    if (f.from && f.to) { e.from = f.from; e.to = f.to; } if (f.add) e.add = f.add; if (f.remove) e.remove = f.remove; if (f.levels !== "") e.levels = Number(f.levels); if (f.find) { e.find = f.find; e.repl = f.repl; } return e; };
  const e = edit(), nE = Object.keys(e).length;
  const box = (ids, label) => { const n = ids.filter((id) => picked.has(id)).length; return html`<input type="checkbox" aria-label=${label} checked=${n === ids.length && n > 0} ref=${(el) => { if (el) el.indeterminate = n > 0 && n < ids.length; }} onChange=${() => set(ids, n < ids.length)} />`; };
  const acts = !sel.length ? null : html`${A.check.length ? html`<button class="btn sm g" data-fx="stamp" onClick=${async () => { if (await ask(t.bCheckQ(A.check.length))) go({ op: "check" }, A.check); }}>${HUB ? "" : "✔️ "}${t.bCheck} (${A.check.length})</button><button class="btn sm w" onClick=${() => setSheet("return")}>${HUB ? "" : "↩️ "}${t.pkRet} (${A.check.length})</button>` : null}
    ${A.done.length ? html`<button class="btn sm g" onClick=${async () => { if (await ask(t.bDoneQ(A.done.length))) go({ op: "done" }, A.done); }}>${HUB ? "" : "✅ "}${t.bDone} (${A.done.length})</button>` : null}
    ${A.edit.length ? html`<button class="btn sm" onClick=${() => setSheet("edit")}>${HUB ? "" : "✏️ "}${t.pkEdit} (${A.edit.length})</button>` : null}
    ${A.del.length ? html`<button class="btn sm d" onClick=${() => setSheet("delete")}>${HUB ? "" : "🗑 "}${t.pkDel} (${A.del.length})</button>` : null}`;
  const listView = start ? null : html`<section class="card flush" id="picker" style="scroll-margin-top:76px"><div class="ghead"><h2 style="font-size:15px">${t.pkTitle}</h2><span class="small muted">${t.pkN(sel.length, rows.length)}</span></div>
    ${top && info ? html`<p class="small muted pkinfo">${info}</p>` : null}
    <div class=${"btns" + (top ? " pktop" : "")} style=${top ? "" : "padding:0 16px 8px"}><button class="btn sm" onClick=${() => set(rows.map((x) => x.id), !allOn)}>${allOn ? t.bNone : t.pkAll(rows.length)}</button>
      <button class="btn sm" onClick=${close}>${t.pkClose}</button>${top ? acts : null}</div>
    ${!rows.length ? html`<div class="row subtle" style="cursor:default">${t.none}</div>` : null}
    ${groups.map(([k, xs]) => { const o = openK === k || groups.length === 1; const pl = [...new Set(xs.flatMap((x) => x.assignees.map((a) => a.person_id)))];
      return html`<div key=${"pk" + k}><div class="row pkrow" style="cursor:default">${box(xs.map((x) => x.id), k)}
        <button class="grow" style="all:unset;cursor:pointer;flex:1;min-width:0" aria-expanded=${o} onClick=${() => setOpenK(o ? "" : k)}><b>${k}</b><span class="small muted"> · ${t.pkCnt(xs.length)} · ${pl.slice(0, 3).map(name).join(", ")}${pl.length > 3 ? ` +${pl.length - 3}` : ""} ${o ? "▴" : "▾"}</span></button></div>
        ${o ? xs.map((x) => html`<label key=${x.id} class="row pkrow sub">${box([x.id], x.title)}<span class="grow"><b>${x.title}</b><span class=${"small " + (isOpenTk(x) && new Date(x.activeDue) < new Date() ? "late" : "muted")}>${x.assignees.map((a) => name(a.person_id)).join(", ")} · ${fmt(x.activeDue, L)} · ${t.pkLv(x.levels)}</span></span><${Pill} k=${x.status}>${t.st[x.status]}<//></label>`) : null}</div>`; })}
  </section>`;
  return html`${listView}
  ${!top && !start && sel.length ? html`<div class="pkbar" role="toolbar" aria-label=${t.pkTitle}><div class="pkin"><b class="small">${t.pkSel(sel.length)}</b><div class="btns">
    ${acts}
  </div></div></div>` : null}
  ${sheet ? html`<div class="sheetbg" onClick=${() => setSheet(null)}><div class="sheet wide" role="dialog" aria-label=${t.pkTitle} onClick=${(ev) => ev.stopPropagation()}>
    ${sheet === "edit" ? html`<h2 style="font-size:16px;margin:0">${t.pkEditT(A.edit.length)}</h2><p class="small muted" style="margin:0">${t.pkEditH}</p>
      <div class="fgrid">
        <${Field} label=${t.pkDl}><${Sel} label=${t.pkDl} value=${f.dm} onChange=${up("dm")} opts=${[{ v: "", l: t.pkKeep }, { v: "date", l: t.pkDate }, { v: "shift", l: t.pkShift }]} /><//>
        ${f.dm === "date" ? html`<${Field} label=${t.beDate}><input class="inp" type="date" value=${f.date} onInput=${(ev) => up("date")(ev.target.value)} /><//>` : null}
        ${f.dm === "shift" ? html`<${Field} label=${t.pkDays}><div style="display:flex;gap:6px"><${Sel} label=${t.pkShift} value=${f.dir} onChange=${up("dir")} opts=${[{ v: "1", l: t.pkLater }, { v: "-1", l: t.pkEarlier }]} /><input class="inp" type="number" min="1" max="60" style="max-width:80px" aria-label=${t.pkDays} value=${f.shift} onInput=${(ev) => up("shift")(ev.target.value)} /></div><//>` : null}
        <${Field} label=${t.pkTime} hint=${t.pkTimeH}><input class="inp" type="time" value=${f.time} onInput=${(ev) => up("time")(ev.target.value)} /><//>
        <${Field} label=${t.pkFrom}><${Sel} label=${t.pkFrom} value=${f.from} onChange=${up("from")} opts=${[{ v: "", l: t.pkKeep }].concat(pics.map((p) => ({ v: p, l: name(p) })))} /><//>
        ${f.from ? html`<${Field} label=${t.pkTo}><${Sel} label=${t.pkTo} value=${f.to} onChange=${up("to")} opts=${[{ v: "", l: "—" }].concat(ppl.filter((p) => p.v !== f.from))} /><//>` : null}
        <${Field} label=${t.beAdd}><${Sel} label=${t.beAdd} value=${f.add} onChange=${up("add")} opts=${[{ v: "", l: t.pkKeep }].concat(ppl)} /><//>
        <${Field} label=${t.beRem}><${Sel} label=${t.beRem} value=${f.remove} onChange=${up("remove")} opts=${[{ v: "", l: t.pkKeep }].concat(pics.map((p) => ({ v: p, l: name(p) })))} /><//>
        <${Field} label=${t.pkLevels}><${Sel} label=${t.pkLevels} value=${f.levels} onChange=${up("levels")} opts=${[{ v: "", l: t.pkKeep }].concat([0, 1, 2, 3].map((n) => ({ v: String(n), l: t.pkLvO[n] })))} /><//>
        <${Field} label=${t.pkFind}><input ...${acf("find")} class="inp" value=${f.find} placeholder="2026" onInput=${(ev) => up("find")(ev.target.value)} /><//>
        ${f.find ? html`<${Field} label=${t.pkRepl}><input ...${acf("find")} class="inp" value=${f.repl} placeholder="2027" onInput=${(ev) => up("repl")(ev.target.value)} /><//>` : null}
        <${Field} label=${t.note}><input ...${acf("reason")} class="inp" value=${f.note} placeholder=${t.opt} onInput=${(ev) => up("note")(ev.target.value)} /><//>
      </div>
      <div class="btns"><button class="btn p" disabled=${!nE} onClick=${async () => { if (await ask(t.pkEditQ(A.edit.length))) go({ op: "edit", edit: e, note: f.note }, A.edit); }}>${t.beGo(A.edit.length)}</button><button class="btn" onClick=${() => setSheet(null)}>${t.cancel}</button></div>`
    : html`<h2 style="font-size:16px;margin:0">${sheet === "return" ? t.pkRetT(A.check.length) : t.pkDelT(A.del.length)}</h2>
      ${sheet === "delete" ? html`<p class="small muted" style="margin:0">${t.pkDelH}</p>` : html`<div class="seg2">${[["fix", t.giveBack], ["undone", t.undone]].map(([k, l]) => html`<button class=${"chip" + (f.kind === k ? " on" : "")} aria-pressed=${f.kind === k} onClick=${() => up("kind")(k)}>${l}</button>`)}</div>${f.kind === "undone" ? html`<p class="small late" style="margin:0">${t.pkUndH}</p>` : null}`}
      <${Field} label=${t.pkWhy}><input ...${acf("reason")} class="inp" value=${f.note} onInput=${(ev) => up("note")(ev.target.value)} /><//>
      <div class="btns"><button class=${"btn " + (sheet === "delete" ? "d" : "w")} disabled=${!f.note.trim()} onClick=${() => sheet === "delete" ? go({ op: "delete", note: f.note }, A.del) : go({ op: "return", kind: f.kind, note: f.note }, A.check)}>${sheet === "delete" ? `${t.pkDel} (${A.del.length})` : `${t.pkRet} (${A.check.length})`}</button><button class="btn" onClick=${() => setSheet(null)}>${t.cancel}</button></div>`}
  </div></div>` : null}`;
}

/** Deleted tasks (kept 90 days), with restore. Loaded only when opened. */
function Trash({ t, L, name, act, setMsg }) {
  const [l, setL2] = useState(null);
  const load = async () => { try { setL2((await call("task.trash")).items); } catch { setL2([]); } };
  return html`<details class="card flush fold" onToggle=${(e) => { if (e.currentTarget.open) load(); }}><summary class="ghead" style="cursor:pointer;list-style:none"><h2 style="font-size:15px">${t.trT}</h2><span class="small muted">${l ? l.length : ""} ▾</span></summary>
    ${l && !l.length ? html`<div class="row subtle" style="cursor:default">${t.none}</div>` : null}
    ${(l || []).map((x) => html`<div key=${x.id} class="row" style="cursor:default"><span class="grow"><b>${x.title}</b><span class="small muted">${(x.who || []).map(name).join(", ")} · ${fmt(x.due_at, L)}</span><span class="small muted">${t.trBy(name(x.deleted_by), fmt(x.deleted_at, L))}: ${x.reason}</span></span>
      <button class="btn sm" onClick=${async () => { const j = await act("task.restore", { ids: [x.id] }); if (j) { setMsg({ ok: !!j.result?.ok, text: j.result?.ok ? t.trOk : errText(t, j.result?.failed?.[0]?.err) }); load(); } }}>${t.trRe}</button></div>`)}</details>`;
}

// ---------- daily monitoring (Acct Mgr only) ----------
function Monitor({ d, t, L, name, act, setMsg, goPick, openTask, goAgenda, xpand }) {
  const [m, setM] = useState(null), [err, setErr] = useState(false);
  const load = async (a = "monitor.get", b) => { setErr(false); try { setM(await call(a, b)); } catch { setErr(true); } };
  useEffect(() => { load(); }, []);
  const own = d.me.level >= 4; // ignore and show-again change what the Acct Mgr sees, so only they get those links
  const have = new Set(d.tasks.map((x) => x.id));
  const tplDo = async (op, ids) => { if (!(await ask(op === "once" ? t.moOnceQ(ids.length) : t.moOffQ(ids.length)))) return; const j = await act("template.bulk", { op, ids }); if (j) { setMsg({ ok: !j.result?.failed?.length, text: t.pkRes(j.result?.ok ?? 0, j.result?.failed?.length ?? 0) }); load(); } };
  if (err) return html`<section class="card"><h2 style="font-size:16px">${t.moT}</h2><p class="err" role="alert">${t.errLoad}</p><div><button class="lk" onClick=${() => load()}>${t.retry}</button></div></section>`;
  if (!m) return html`<section class="card"><h2 style="font-size:16px">${t.moT}</h2><p class="small muted" style="margin:0">${t.loading}</p></section>`;
  const cnt = (s2) => m.flags.filter((f) => f.sev === s2).reduce((a, f) => a + f.total, 0);
  return html`<section class="card" id="monitor"><div class="kv" style="align-items:center"><h2 style="font-size:16px">${t.moT}</h2><button class="lk" onClick=${() => load()}>↻ ${t.moRe}</button></div>
      <p class="small muted" style="margin:0">${(own ? t.moH : t.moHv)(m.tasks, hm(m.at, L))}</p>
      <div class="metrics">${[["high", "var(--danger)"], ["mid", ""], ["low", ""]].map(([k, c]) => html`<button class="metric mlink" disabled=${!cnt(k)} onClick=${() => { const l = [...document.querySelectorAll(`details[data-sev="${k}"]`)]; l.forEach((x) => (x.open = true)); l[0]?.scrollIntoView({ behavior: "smooth", block: "start" }); }}><span class="small muted">${t.moS[k]}</span><b style=${c && cnt(k) ? "color:" + c : ""}>${cnt(k)}</b>${cnt(k) ? html`<span class="small golink">${t.seeL} ›</span>` : null}</button>`)}</div>
      ${!m.flags.length ? html`<p class="ok" style="margin:0">${t.moOk}</p>` : null}
      ${m.ignored ? html`<div class="small muted">${t.moIgn(m.ignored)} ${own ? html`<button class="lk" onClick=${() => load("monitor.reset")}>${t.moShow}</button>` : null}</div>` : null}</section>
    ${m.flags.map((f) => { const ids = [...new Set(f.items.flatMap((i) => i.pick))].filter((x) => have.has(x)), tp = f.items.map((i) => i.tpl).filter(Boolean);
      return html`<details key=${"mo" + f.code} data-sev=${f.sev} class="card flush fold" style="scroll-margin-top:76px"><summary class="ghead" style="cursor:pointer;list-style:none"><span><h3 style=${"font-size:14px;margin:0;" + (f.sev === "high" ? "color:var(--danger)" : "")}>${t.moL[f.code] || f.code}</h3>${f.fresh ? html`<span class="small muted">${t.moNew(f.fresh)}</span>` : null}</span><span class="small muted">${f.total} ▾</span></summary>
        <p class="small muted" style="margin:0;padding:0 16px 8px">${t.moD[f.code]}</p>
        <div class="btns lks" style="padding:0 16px 8px">${ids.length ? html`<button class="lk" onClick=${() => goPick(ids, `${t.moL[f.code] || f.code}. ${t.moD[f.code] || ""}`)}>${HUB ? "" : "☑ "}${t.moPick(ids.length)}</button>` : null}
          ${tp.length ? html`<button class="lk" onClick=${() => tplDo("once", tp)}>${t.moOnce(tp.length)}</button><button class="lk d" onClick=${() => tplDo("off", tp)}>${t.moOff(tp.length)}</button>` : null}
          ${f.code === "clash" ? html`<button class="lk" onClick=${goAgenda}>${t.agSee}</button>` : null}
          ${own ? html`<button class="lk" onClick=${async () => { if (await ask(t.moIgnQ(f.items.length))) load("monitor.ignore", { keys: f.items.map((i) => i.key) }); }}>${t.moIgnA}</button>` : null}</div>
        ${f.items.slice(0, 60).map((i) => { const id = i.ids.find((x) => have.has(x)); return html`<div key=${i.key} class="row" style="cursor:default"><button class="grow" style="all:unset;cursor:pointer;flex:1;min-width:0" onClick=${() => id && openTask(id)}><b class=${id ? "lkt" : ""}>${i.title}</b>${i.n > 1 ? html`<span class="small muted"> · ${i.n}×</span>` : null}
          <div class="small muted">${i.who.map(name).join(", ")}${i.due ? ` · ${fmt(i.due, L)}` : ""}${i.due2 ? ` → ${fmt(i.due2, L)}` : ""}${i.note ? ` · ${i.note}` : ""}</div></button>
          ${own ? html`<button class="lk" aria-label=${t.moIgn1} onClick=${() => load("monitor.ignore", { keys: [i.key] })}>${t.moIgn1}</button>` : null}</div>${HUB && id ? xpand(id) : null}`; })}
        ${f.items.length > 60 ? html`<p class="small muted" style="padding:0 16px">+${f.items.length - 60}</p>` : null}</details>`; })}`;
}

function groupTasks(list) {
  const m = new Map(), out = [];
  for (const x of list) {
    const k = baseTitle(x) + "|" + wibDate(x.activeDue) + "|" + x.section; let g = m.get(k);
    if (!g) { g = { key: k, base: baseTitle(x), at: x.activeDue, unit: !!x.unit, items: [] }; m.set(k, g); out.push(g); }
    g.items.push(x);
  }
  return out;
}
const isOpenTk = (x) => x.status === "todo" || x.status === "returned";
function groupHead(g, t, L, withDate) {
  const open = g.items.filter(isOpenTk).length;
  const late = g.items.filter((x) => isOpenTk(x) && !x.planned && new Date(x.activeDue) < new Date()).length;
  const pl = g.items.every((x) => x.planned);
  return html`${withDate ? html`<b>${fmtD(wibDate(g.at), L)}</b> · ` : null}<b>${g.base}</b> · ${t.grpN(g.items.length, g.unit)}${pl ? html` · <span class="muted">${t.plan}</span>` : open < g.items.length ? html` · <span class="muted">${t.grpOpen(open)}</span>` : null}${late ? html` · <span class="late">${t.grpLate(late)}</span>` : null}`;
}
/** Items of a group: people who still have to finish first, then the ones already done. */
function groupBody(g, t, rowFn) {
  const open = g.items.filter(isOpenTk), rest = g.items.filter((x) => !isOpenTk(x));
  if (!open.length || !rest.length) return g.items.map(rowFn);
  return html`<div class="small muted" style="padding:4px 16px 0 28px"><b>${t.grpOpenH}</b> · ${open.length}</div>${open.map(rowFn)}<div class="small muted" style="padding:4px 16px 0 28px"><b>${t.grpDoneH}</b> · ${rest.length}</div>${rest.map(rowFn)}`;
}
/** Future occurrences of repeating tasks (not created yet) as read-only task-like rows. */
function plannedTasks(d) {
  return (d.planned || []).map((p) => ({ id: "pl:" + p.tpl + ":" + p.date, planned: true, title: p.title, section: p.section, activeDue: p.due, status: "todo", shiftFrom: p.shiftFrom, rotate: p.rotate,
    assignees: p.who.map((w) => ({ person_id: w, done_at: null })), can: {}, levels: 0, chain: [] }));
}

function RangeChips({ t, nr, setNr }) {
  return html`<div class="seg2" role="group" aria-label=${t.nrL} style="flex-wrap:wrap;align-items:center;gap:6px"><span class="small muted">${t.nrL}</span>${["7", "30", "all"].map((k) => html`<button class=${"chip" + (nr === k ? " on" : "")} aria-pressed=${nr === k} onClick=${() => setNr(k)}>${t.nrO[k]}</button>`)}</div>`;
}

function Agenda({ want, d, t, L, name, posName, act, tasks = [], openTask, nr, setNr, xpand, edit, setEdit, wide }) {
  const [form, setForm] = useState(null); // null | "new" | event
  const flt = "ag"; // meetings and events only; tasks are in All, Tasks and Calendar (Fer, 30 Dec 2026)
  const [lim, setLim] = useState(60);
  const waitM = d.meetings.filter((m) => m.ops.length), restM = d.meetings.filter((m) => !m.ops.length && m.stage !== "scheduled");
  const now = Date.now();
  const tk = tasks.concat(plannedTasks(d).filter((x) => wibDate(x.activeDue) <= (nr === "all" ? "9999-12-31" : wibDate(new Date(Date.now() + (nr === "30" ? 30 : 7) * 864e5))))).map((x) => ({ id: x.id, at: x.activeDue, title: x.title, kind: "tk", mine: x.assignees.some((a) => a.person_id === d.me.id), tk: x }));
  const lim2 = nr === "all" ? "9999-12-31" : wibDate(new Date(now + (nr === "30" ? 30 : 7) * 864e5));
  const base = [...agendaItems(d, t).filter((x) => new Date(x.at).getTime() > now - 864e5 && wibDate(x.at) <= lim2), ...tk].sort((a, b) => new Date(a.at) - new Date(b.at));
  const cnt = { all: base.length, tk: tk.length, ag: base.length - tk.length };
  const list = flt === "all" ? base : flt === "tk" ? base.filter((x) => x.kind === "tk") : base.filter((x) => x.kind !== "tk");
  const dayBox = (x) => { const z = sh(x.at); return html`<div class="calday"><span class="small muted">${DAY[L][z.getUTCDay()]}</span><b>${z.getUTCDate()} ${MON[L][z.getUTCMonth()]}</b></div>`; };
  const taskRow1 = (x) => x.tk.planned
    ? html`<div class="cal" style="padding:8px 16px">${dayBox(x)}<div style="flex:1;min-width:0"><b>${x.title}</b><div class="small muted">${t.plan} · ${t.dueL} ${hm(x.at, L)} · ${x.tk.assignees.map((a) => name(a.person_id)).join(", ")}${x.tk.rotate ? " · " + t.rot : ""}${x.mine ? " · " + t.forMe : ""}</div>${x.tk.shiftFrom ? html`<div class="small muted">${t.shifted(fmtD(x.tk.shiftFrom, L))}</div>` : null}</div></div>`
    : html`<button class="cal" style="padding:8px 16px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;cursor:pointer" onClick=${() => openTask(x.id)}>${dayBox(x)}<div style="flex:1;min-width:0"><b>${x.title}</b><div class=${"small " + (isOpenTk(x.tk) && new Date(x.at) < new Date() ? "late" : "muted")}>${t.kTask} · ${t.dueL} ${hm(x.at, L)} · ${x.tk.assignees.map((a) => name(a.person_id)).join(", ")}${!isOpenTk(x.tk) ? " · " + t.st[x.tk.status] : ""}${x.mine ? " · " + t.forMe : ""}</div></div></button>`;
  const taskRow = (x) => (HUB && !x.tk.planned ? html`${taskRow1(x)}${xpand(x.id)}` : taskRow1(x));
  const evRow = (x) => html`<div class="cal" style="padding:8px 16px">${dayBox(x)}
        <div style="flex:1;min-width:0"><b>${x.title}</b><div class="small muted">${hm(x.at, L)} · ${x.kind === "mt" ? t.kMeet : t.kEvent + " · " + t.evFor.toLowerCase() + ": " + evTarget(x.ev, t, name, posName)}${x.mine ? " · " + t.forMe : ""}</div>${x.ev?.note ? html`<div class="small muted">${x.ev.note}</div>` : null}</div>
        ${x.ev?.canEdit ? html`<div class="btns" style="flex-wrap:nowrap"><button class="btn sm" aria-expanded=${HUB ? edit === x.id : null} onClick=${() => { if (HUB) { setEdit(edit === x.id ? null : x.id); return; } setForm(x.ev); setTimeout(() => gjump("evform"), 60); }}>${t.evEdit}</button><button class="btn sm d" onClick=${async () => { if (await ask(t.evDelQ)) act("event.delete", { id: x.id }); }}>${t.evDel}</button></div>` : null}</div>${HUB && !wide && edit === x.id && x.ev ? html`<div class="xpand"><${EventForm} d=${d} t=${t} L=${L} act=${act} posName=${posName} ev=${x.ev} done=${() => setEdit(null)} /></div>` : null}`;
  // "All" view: meetings and events stay as rows; the tasks of each day fold into one line per day (count + late).
  const grp = d.me.level >= 2;
  const groupRows = (items, withDate, cap = 1e9) => groupTasks(items.map((x) => x.tk)).slice(0, cap).map((g) => g.items.length > 1 ? html`<details key=${"ga" + flt + g.key} class="agtk"><summary class="small" style="padding:6px 16px 6px 28px;cursor:pointer">${groupHead(g, t, L, withDate)}</summary>${groupBody(g, t, (x) => taskRow({ id: x.id, at: x.activeDue, title: x.title, kind: "tk", mine: x.assignees.some((a) => a.person_id === d.me.id), tk: x }))}</details>` : taskRow({ id: g.items[0].id, at: g.items[0].activeDue, title: g.items[0].title, kind: "tk", mine: g.items[0].assignees.some((a) => a.person_id === d.me.id), tk: g.items[0] }));
  const days = [];
  if (flt === "all") for (const x of list) { const k = x.kind === "tk" && new Date(x.at) < new Date(now) ? "late" : wibDate(x.at); let g = days[days.length - 1]; if (!g || g.k !== k) days.push(g = { k, at: x.at, ev: [], tk: [] }); (x.kind === "tk" ? g.tk : g.ev).push(x); }
  const dayHead = (g) => g.k === "late" ? t.agLate : fmtD(g.k, L);
  return html`
    ${waitM.length ? html`<h2 style="font-size:15px;margin:0">${t.mMeet}</h2><${Meetings} d=${{ ...d, meetings: waitM }} t=${t} L=${L} name=${name} act=${act} />` : null}
    ${form ? html`<${EventForm} d=${d} t=${t} L=${L} act=${act} posName=${posName} ev=${form === "new" ? null : form} done=${() => setForm(null)} />` : null}
    <section class="card flush"><div class="ghead"><h2 style="font-size:15px">${t.agTitle}</h2><span class="small muted">${list.length}</span></div>
      <div style="padding:0 16px 8px"><${RangeChips} t=${t} nr=${nr} setNr=${setNr} /></div>
      ${!list.length ? html`<p class="subtle" style="margin:0;padding:0 16px 14px">${t.agNone}</p>`
        : flt === "all" ? days.map((g) => html`${g.ev.map(evRow)}${g.tk.length ? html`<details key=${"day" + g.k} class="agday"><summary class="small" style="padding:8px 16px;cursor:pointer"><b>${dayHead(g)}</b> · ${g.tk.length} ${t.kTask.toLowerCase()}${g.tk.length > 1 && g.k !== "late" ? "" : ""}</summary>${grp ? groupRows(g.tk, false) : g.tk.slice(0, 60).map(taskRow)}${!grp && g.tk.length > 60 ? html`<p class="small muted" style="padding:0 16px">${t.agMoreTk(g.tk.length - 60)}</p>` : null}</details>` : null}`)
        : html`${(flt === "tk" && grp ? groupRows(list, true, lim) : list.slice(0, lim).map((x) => x.kind === "tk" ? taskRow(x) : evRow(x)))}${(flt === "tk" && grp ? groupTasks(list.map((x) => x.tk)).length : list.length) > lim ? html`<div style="padding:8px 16px"><button class="btn sm" onClick=${() => setLim(lim + 60)}>${t.agMore((flt === "tk" && grp ? groupTasks(list.map((x) => x.tk)).length : list.length) - lim)}</button></div>` : null}`}
    </section>
    ${restM.length ? html`<h2 style="font-size:15px;margin:6px 0 0">${t.meetSec}</h2><${Meetings} d=${{ ...d, meetings: restM }} t=${t} L=${L} name=${name} act=${act} />` : null}`;
}

function CalView({ onDay, d, t, L, tasks = [] }) {
  const [mode, setMode] = useState("m");
  const today = wibDate();
  const [ym, setYm] = useState(today.slice(0, 7));
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  const byDay = {};
  for (const x of agendaItems(d, t)) { const k = wibDate(x.at); (byDay[k] = byDay[k] || []).push(x); }
  for (const r of d.ruleDates || []) { const k = wibDate(r.at); (byDay[k] = byDay[k] || []).push({ title: r.title, kind: "rule", at: r.at }); }
  const tkDay = {}; for (const x of tasks) { const k = wibDate(x.activeDue); tkDay[k] = (tkDay[k] || 0) + 1; }
  const hol = Object.fromEntries((d.holidays || []).map((h) => [h.d, h.name]));
  const pad = (n) => String(n).padStart(2, "0");
  const shift = (n) => { const dt = new Date(Date.UTC(y, m - 1 + n, 1)); setYm(dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1)); };
  const [sel, setSel] = useState(today);
  function month(yy, mm, small) {
    const first = new Date(Date.UTC(yy, mm - 1, 1)).getUTCDay(), days = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    const lead = (first + 6) % 7, cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let i = 1; i <= days; i++) cells.push(`${yy}-${pad(mm)}-${pad(i)}`);
    return html`<div class=${"calgrid" + (small ? " sm" : "")}>${[1, 2, 3, 4, 5, 6, 0].map((w) => html`<span class="calh">${DAY[L][w].slice(0, small ? 1 : 3)}</span>`)}
      ${cells.map((k) => k ? html`<button class=${"calc" + (k === today ? " today" : "") + (k === sel && !small ? " sel" : "") + (hol[k] ? " hol" : "")} title=${(hol[k] ? hol[k] + "\n" : "") + (byDay[k] || []).map((x) => x.title).join("\n")} onClick=${() => { setSel(k); if (small) { setYm(k.slice(0, 7)); setMode("m"); } }}>
        <span>${+k.slice(8)}</span>${byDay[k] ? html`<i class="dot"></i>` : null}${HUB && !small ? (byDay[k] || []).slice(0, 2).map((x) => html`<span class=${"cev " + x.kind}>${x.title}</span>`) : null}${HUB && !small && tkDay[k] ? html`<span class="cev tk">${tkDay[k]} ${say("tugas", "tasks")}</span>` : null}${!small && tkDay[k] ? html`<b class="tkn" aria-label=${t.calTk(tkDay[k])}>${tkDay[k]}</b>` : null}</button>` : html`<span></span>`)}</div>`;
  }
  const selList = byDay[sel] || [];
  return html`<section class="card" style="gap:10px">
    <div class="calnav"><div class="seg2">${[["m", t.calMonth], ["y", t.calYear]].map(([k, l]) => html`<button class=${"chip" + (mode === k ? " on" : "")} aria-pressed=${mode === k} onClick=${() => setMode(k)}>${l}</button>`)}</div>
      <span style="flex:1"></span><button class="btn sm" aria-label=${t.prev} onClick=${() => shift(mode === "m" ? -1 : -12)}>‹</button>
      <b style="min-width:84px;text-align:center">${mode === "m" ? MON[L][m - 1] + " " + y : y}</b>
      <button class="btn sm" aria-label=${t.next} onClick=${() => shift(mode === "m" ? 1 : 12)}>›</button></div>
    ${mode === "m" ? month(y, m, false) : html`<div class="calyear">${Array.from({ length: 12 }, (_, i) => html`<div><b class="small">${MON[L][i]}</b>${month(y, i + 1, true)}</div>`)}</div>`}
    ${mode === "m" ? html`<div style="border-top:1px solid var(--line);padding-top:10px"><b>${fmtD(sel, L)}</b>${hol[sel] ? html`<div class="small late">${t.holiday}: ${hol[sel]}</div>` : null}${tkDay[sel] ? html`<div style="margin:6px 0"><button class="btn sm" onClick=${() => onDay(sel)}>${t.calTk(tkDay[sel])} ›</button></div>` : null}
      ${!selList.length ? html`<p class="subtle" style="margin:4px 0 0">${t.agNone}</p>` : selList.map((x) => html`<div class="small" style="padding:3px 0">${hm(x.at, L)} · <b>${x.title}</b> <span class="muted">${x.kind === "mt" ? t.kMeet : x.kind === "rule" ? t.srcRule : t.kEvent}</span></div>`)}</div>` : null}
  </section>`;
}

function LeaveView({ formOnly, done, d, t, L, name, act }) {
  const me = d.me, today = wibDate();
  const lv = d.leave || { leaves: [], covers: [], team: [] };
  const mySec = me.section;
  const peers = d.people.filter((p) => p.id !== me.id && p.telegram !== undefined && (p.section === mySec || p.section === "ALL" || mySec === "ALL") && p.level <= Math.max(me.level, 2) && p.ready !== false);
  const myUnits = (d.unitOwners || []).filter((o) => o.person_id === me.id);
  const [f, setF] = useState({ from: "", to: "", note: "", sug: "", per: {}, half: "" });
  const [endTo, setEndTo] = useState({});
  const [pick, setPick] = useState({});
  const [warn, setWarn] = useState([]);
  const [cs, setCs] = useState({}), [cw, setCw] = useState({}); // covers: ticked rows and the person to give them to, per leave
  const awayOn = (pid, a, b) => lv.team.some((x) => x.person_id === pid && x.from_d <= b && x.to_d >= a);
  const mine = lv.leaves.filter((l) => l.person_id === me.id);
  // Team leave: approved or still pending, today onward, soonest first (server sends only my subordinates; Spv+ everyone).
  const team = lv.leaves.filter((l) => l.person_id !== me.id && (l.status === "approved" || l.status === "pending") && l.to_d >= today && !(l.status === "pending" && (l.approver_id === me.id || me.admin))).sort((a, b) => a.from_d.localeCompare(b.from_d) || name(a.person_id).localeCompare(name(b.person_id)));
  const decide = lv.leaves.filter((l) => l.status === "pending" && l.person_id !== me.id && (l.approver_id === me.id || me.admin));
  const settle = lv.leaves.filter((l) => l.status === "approved" && l.person_id !== me.id && lv.covers.some((c) => c.leave_id === l.id) && (l.approver_id === me.id || me.level >= 3 || me.admin));
  const chip = (st) => html`<span class=${"chip sm" + (st === "approved" ? " on" : "")} style="pointer-events:none">${t.lvSt[st] || st}</span>`;
  async function send() {
    const suggest = {}; if (f.sug) suggest["*"] = f.sug;
    for (const [k, v] of Object.entries(f.per)) if (v) suggest[k] = v;
    const one = !f.to || f.to === f.from;
    if (await act("leave.request", { from: f.from, to: f.to || f.from, note: f.note, suggest, half: one && f.half ? f.half : undefined })) { setF({ from: "", to: "", note: "", sug: "", per: {}, half: "" }); done && done(); }
  }
  const rowLabel = (c) => c.unit_code ? `${c.section} · ${c.unit_code}${c.from_person !== lv.leaves.find((l) => l.id === c.leave_id)?.person_id ? ` (${name(c.from_person)})` : ""}` : `${c.task_title} · ${fmtD(wibDate(c.task_due), L)}`;
  if (formOnly) return html`<section class="card" id="lvform" style="gap:10px"><div class="ghead" style="padding:0"><h2 style="font-size:16px">${t.lvAsk}</h2></div><p class="small muted" style="margin:0">${t.lvHelp}</p>
    <div class="fgrid"><label class="f">${t.lvFrom}<input class="inp" type="date" value=${f.from} onInput=${(e) => setF({ ...f, from: e.target.value, to: f.to && f.to >= e.target.value ? f.to : e.target.value })} /></label>
      <label class="f">${t.lvTo}<input class="inp" type="date" min=${f.from} value=${f.to} onInput=${(e) => setF({ ...f, to: e.target.value })} /></label></div>
    ${f.from && (!f.to || f.to === f.from) ? html`<label class="f">${t.lvHalf}<select class="inp" value=${f.half} onChange=${(e) => setF({ ...f, half: e.target.value })}><option value="">${t.lvFull}</option><option value="am">${t.lvAm}</option><option value="pm">${t.lvPm}</option></select>${f.half ? html`<span class="small muted">${t.lvHalfNote}</span>` : null}</label>` : null}
    <label class="f">${t.lvNote}<input ...${acf("leave")} class="inp" maxlength="200" value=${f.note} onInput=${(e) => setF({ ...f, note: e.target.value })} /></label>
    <label class="f">${t.lvSug}<select class="inp" value=${f.sug} onChange=${(e) => setF({ ...f, sug: e.target.value })}><option value="">${t.lvNone}</option>${peers.map((p) => html`<option value=${p.id} disabled=${f.from && awayOn(p.id, f.from, f.to || f.from)}>${p.name}${f.from && awayOn(p.id, f.from, f.to || f.from) ? ` (${t.lvAway})` : ""}</option>`)}</select></label>
    ${myUnits.length ? html`<details class="fold"><summary>${t.lvSugUnit} · ${myUnits.length}</summary>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px;margin-top:8px">${myUnits.map((o) => { const k = `${o.section}:${o.unit_code}`; return html`<label class="small">${o.section} · <b>${o.unit_code}</b><select class="inp" value=${f.per[k] || ""} onChange=${(e) => setF({ ...f, per: { ...f.per, [k]: e.target.value } })}><option value="">${f.sug ? name(f.sug) : t.lvNone}</option>${peers.map((p) => html`<option value=${p.id}>${p.name}</option>`)}</select></label>`; })}</div></details>` : null}
    <div><button class="btn p" disabled=${!f.from} onClick=${send}>${t.lvSend}</button></div>
  </section>`;
  return html`
  ${decide.length ? html`<section class="card flush"><div class="ghead"><h2 style="font-size:15px">${t.lvDecide}</h2><span class="small muted">${decide.length}</span></div>
    ${decide.map((l) => html`<div class="kv" style="padding:8px 16px;flex-wrap:wrap;gap:6px"><span><b>${name(l.person_id)}</b> · ${fmtD(l.from_d, L)}${l.half ? ` (${l.half === "am" ? t.lvAm : t.lvPm})` : ` – ${fmtD(l.to_d, L)}`}${l.note ? " · " + l.note : ""}${l.approver_id && l.approver_id !== me.id ? html`<span class="small muted"> · ${t.lvBy}: ${name(l.approver_id)}</span>` : null}${l.suggest?.["*"] ? html`<span class="small muted"> · ${t.lvSugL}: ${name(l.suggest["*"])}</span>` : null}</span>
      <span class="btns" style="flex-wrap:nowrap"><button class="btn sm g" onClick=${() => act("leave.decide", { id: l.id, ok: true })}>${t.lvOk}</button><button class="btn sm d" onClick=${async () => { if (await ask(t.lvNo + "?")) act("leave.decide", { id: l.id, ok: false }); }}>${t.lvNo}</button></span></div>`)}</section>` : null}
  ${settle.sort((x, y) => (lv.covers.some((c) => c.leave_id === y.id && !c.cover) ? 1 : 0) - (lv.covers.some((c) => c.leave_id === x.id && !c.cover) ? 1 : 0)).map((l) => { const rows = lv.covers.filter((c) => c.leave_id === l.id); const open = rows.filter((c) => !c.cover).length; const P = pick[l.id] || {};
    const span0 = l.from_d > today ? l.from_d : today;
    const opts = (c) => d.people.filter((p) => p.id !== l.person_id && p.ready !== false).map((p) => { const away = awayOn(p.id, span0, l.to_d); const sec = c.unit_code ? c.section : c.task_section; const other = sec && p.section !== sec && p.section !== "ALL"; return { p, away, other, dis: away || (other && me.level < 3 && !me.admin) }; });
    const head = html`<h2 style="font-size:15px;margin:0;display:inline">${t.lvSettle}: ${name(l.person_id)} · ${fmtD(l.from_d, L)} – ${fmtD(l.to_d, L)}</h2> <span class=${"small " + (open ? "late" : "muted")}>${open ? t.lvOpen(open) : t.lvDone}</span>`;
    // Bulk: tick rows, pick a person, apply; repeat for the next group, then save everything once.
    const val = (c) => P[c.id] ?? c.cover ?? "", S = (cs[l.id] || []).filter((x) => rows.some((c) => c.id === x)), setS = (x) => setCs({ ...cs, [l.id]: x });
    const free = rows.filter((c) => !val(c)).map((c) => c.id), chosen = rows.filter((c) => S.includes(c.id)), W = cw[l.id] || "";
    const bopts = chosen.length ? opts(chosen[0]).map((o) => ({ ...o, dis: chosen.some((c) => opts(c).find((y) => y.p.id === o.p.id)?.dis) })) : [];
    const okW = W && bopts.some((o) => o.p.id === W && !o.dis);
    const tally = new Map(); for (const c of rows) { const v = val(c); tally.set(v, (tally.get(v) || 0) + 1); }
    return html`<details class="card fold" open=${open > 0} style="gap:8px"><summary>${head}</summary>
      <p class="small muted" style="margin:0">${t.lvSettleHelp}</p>
      <div class="btns"><button class="btn sm" onClick=${() => setS(S.length === rows.length ? [] : rows.map((c) => c.id))}>${S.length === rows.length ? t.bNone : t.pkAll(rows.length)}</button>${free.length && free.length < rows.length ? html`<button class="btn sm" onClick=${() => setS(free)}>${t.lvFree(free.length)}</button>` : null}</div>
      ${S.length ? html`<div class="fgrid" style="background:var(--soft);border:var(--bw,1px) solid var(--ink,var(--border));border-radius:var(--rc);padding:10px;align-items:end;position:sticky;top:76px;z-index:3"><label class="f">${t.lvGive(S.length)}<select class="inp" value=${W} onChange=${(e) => setCw({ ...cw, [l.id]: e.target.value })}><option value="">${t.lvPickP}</option>${bopts.map((o) => html`<option value=${o.p.id} disabled=${o.dis}>${o.p.name}${o.away ? ` (${t.lvAway})` : o.other ? ` (${t.lvOther})` : ""}</option>`)}</select></label>
        <div><button class="btn p" disabled=${!okW} onClick=${() => { setPick({ ...pick, [l.id]: { ...P, ...Object.fromEntries(S.map((x) => [x, W])) } }); setS([]); setCw({ ...cw, [l.id]: "" }); }}>${t.lvApply(S.length)}</button></div></div>` : null}
      <p class="small" style="margin:6px 0 0">${[...tally].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || b[1] - a[1]).map(([k, n]) => `${k ? name(k) : t.lvUnset}: ${n}`).join(" · ")}</p>
      <div class="tblw"><table><thead><tr><th></th><th>${t.lvRow}</th><th>${t.lvSugL}</th><th>${t.lvSettle}</th></tr></thead><tbody>
        ${rows.map((c) => html`<tr key=${c.id}><td><input type="checkbox" style="width:20px;height:20px;accent-color:var(--accent)" aria-label=${t.bPick + " " + rowLabel(c)} checked=${S.includes(c.id)} onChange=${() => setS(S.includes(c.id) ? S.filter((x) => x !== c.id) : [...S, c.id])} /></td><td>${rowLabel(c)}</td><td class="small">${c.suggested ? name(c.suggested) : "—"}</td><td><select class="inp" aria-label=${rowLabel(c)} value=${P[c.id] ?? c.cover ?? ""} onChange=${(e) => setPick({ ...pick, [l.id]: { ...P, [c.id]: e.target.value } })}><option value="">${t.lvNone}</option>${opts(c).map((o) => html`<option value=${o.p.id} disabled=${o.dis}>${o.p.name}${o.away ? ` (${t.lvAway})` : o.other ? ` (${t.lvOther})` : ""}</option>`)}</select></td></tr>`)}
      </tbody></table></div>
      <div class="btns"><button class="btn" onClick=${() => setPick({ ...pick, [l.id]: Object.fromEntries(rows.filter((c) => c.suggested && !c.cover).map((c) => [c.id, c.suggested]).concat(Object.entries(P))) })}>${t.lvUseSug}</button>
        <button class="btn p" disabled=${!Object.values(P).some(Boolean)} onClick=${async () => { const j = await act("leave.cover", { id: l.id, rows: Object.entries(P).filter(([, v]) => v).map(([row, person]) => ({ row: Number(row), person })) }); if (j) { setPick({ ...pick, [l.id]: {} }); setWarn(j.result?.warnings || []); } }}>${t.lvSave}</button></div>
      ${warn.length ? html`<div class="warn" role="status"><span class="small"><b>${t.lvWarn}:</b> ${warn.join(" · ")}</span></div>` : null}
    </details>`; })}
  ${me.level >= 2 || me.admin ? html`<section class="card flush"><div class="ghead"><h2 style="font-size:15px">${t.lvTeam}</h2><span class="small muted">${team.length}</span></div>
    ${!team.length ? html`<p class="subtle" style="margin:0;padding:0 16px 14px">${t.lvTeamNone}</p>` : team.map((l) => html`<div style="padding:8px 16px;border-top:1px solid var(--line)"><span><b>${name(l.person_id)}</b> · ${fmtD(l.from_d, L)}${l.half ? ` (${l.half === "am" ? t.lvAm : t.lvPm})` : l.to_d !== l.from_d ? ` – ${fmtD(l.to_d, L)}` : ""} ${chip(l.status)}${l.approver_id ? html`<span class="small muted"> · ${t.lvBy}: ${name(l.approver_id)}</span>` : null}${l.note ? html`<span class="small muted"> · ${l.note}</span>` : null}</span></div>`)}
  </section>` : null}
  <section class="card flush"><div class="ghead"><h2 style="font-size:15px">${t.lvMine}</h2><span class="small muted">${mine.length}</span></div>
    ${!mine.length ? html`<p class="subtle" style="margin:0;padding:0 16px 14px">${t.none}</p>` : mine.map((l) => html`<div class="kv" style="padding:8px 16px;flex-wrap:wrap;gap:6px"><span>${fmtD(l.from_d, L)}${l.half ? ` (${l.half === "am" ? t.lvAm : t.lvPm})` : ` – ${fmtD(l.to_d, L)}`} ${chip(l.status)}${l.approver_id ? html`<span class="small muted"> · ${t.lvBy}: ${name(l.approver_id)}</span>` : null}${l.decision_note ? html`<span class="small muted"> · ${l.decision_note}</span>` : null}</span>
      <span class="btns" style="flex-wrap:nowrap">${(l.status === "pending" || (l.status === "approved" && l.from_d > today)) ? html`<button class="btn sm d" onClick=${async () => { if (await ask(t.lvCancel + "?")) act("leave.cancel", { id: l.id }); }}>${t.lvCancel}</button>` : null}
        ${l.status === "approved" && l.from_d <= today && l.to_d > today ? html`<input class="inp" type="date" aria-label=${t.lvEndTo} min=${l.from_d} max=${l.to_d} value=${endTo[l.id] || ""} onInput=${(e) => setEndTo({ ...endTo, [l.id]: e.target.value })} style="width:auto" /><button class="btn sm" disabled=${!endTo[l.id]} onClick=${() => act("leave.shorten", { id: l.id, to: endTo[l.id] })}>${t.lvEnd}</button>` : null}</span></div>`)}
  </section>
`;
}

function Reminders({ formOnly, done, d, t, L, name, act }) {
  const blank = { message: "", date: d.today, time: "", repeat: "once", to: "", wd: "4", dom: "15" };
  const [f, setF] = useState(blank);
  const me = d.me.id, rows = d.reminders || [];
  const waiting = rows.filter((r) => r.status === "pending" && r.approver_id === me);
  const mine = rows.filter((r) => r.owner_id === me), others = rows.filter((r) => r.created_by === me && r.owner_id !== me);
  const rep = { once: t.rOnce, daily: t.rDaily, weekly: t.rWeekly, monthly: t.rMonthly };
  const repOf = (r) => r.repeat === "weekly" && r.next_on ? t.rWeeklyD(DAY[L][new Date(r.next_on + "T00:00:00Z").getUTCDay()]) : r.repeat === "monthly" ? t.rMonthlyD(r.rep_day || Number((r.next_on || "").slice(8, 10))) : rep[r.repeat];
  const row = (r, showOwner) => html`<div class="kv" style="align-items:center;gap:8px;border-top:1px solid var(--border);padding-top:8px">
    <span><b style="color:var(--text)">${r.message}</b><br /><span class="small">${fmt(r.next_at, L)} · ${repOf(r)}${showOwner ? ` · ${t.rTo} ${name(r.owner_id)}` : r.created_by && r.created_by !== r.owner_id ? ` · ${t.rBy} ${name(r.created_by)}` : ""} · ${t.rSt[r.status] || r.status}</span></span>
    ${r.status === "active" || r.status === "pending" ? html`<button class="btn sm d" style="flex-shrink:0" onClick=${async () => (await ask(t.rCancelQ)) && act("rem.cancel", { id: r.id })}>${t.rCancel}</button>` : null}</div>`;
  if (formOnly) return html`<p class="small muted" style="margin:0">${t.rHint}</p><div id="remform" style="display:flex;flex-direction:column;gap:10px"><div class="fgrid">
      <${Field} label=${t.rMsg}><input ...${acf("reminder")} class="inp" maxlength="200" value=${f.message} onInput=${(e) => setF({ ...f, message: e.target.value })} /><//>
      <${Field} label=${t.rRep}><${Sel} label=${t.rRep} value=${f.repeat} onChange=${(v) => setF({ ...f, repeat: v })} opts=${[{ v: "once", l: t.rOnce }, { v: "daily", l: t.rDaily }, { v: "weekly", l: t.rWeekly }, { v: "monthly", l: t.rMonthly }]} /><//>
      ${f.repeat === "weekly" ? html`<${Field} label=${t.fWd}><${Sel} label=${t.fWd} value=${f.wd} opts=${WDAYS.map((w) => ({ v: String(w), l: DAY[L][w] }))} onChange=${(v) => setF({ ...f, wd: v })} /><//>` : null}
      ${f.repeat === "monthly" ? html`<${Field} label=${t.fDom}><${Sel} label=${t.fDom} value=${f.dom} opts=${Array.from({ length: 31 }, (_, i) => ({ v: String(i + 1), l: String(i + 1) }))} onChange=${(v) => setF({ ...f, dom: v })} /><//>` : null}
      <${Field} label=${f.repeat === "once" ? t.date : t.fStart}><input class="inp" type="date" value=${f.date} onInput=${(e) => setF({ ...f, date: e.target.value })} /><//>
      <${Field} label=${t.time}><input class="inp" type="time" value=${f.time} onInput=${(e) => setF({ ...f, time: e.target.value })} /><//>
      <${Field} label=${t.rFor}><${Sel} label=${t.rFor} value=${f.to} onChange=${(v) => setF({ ...f, to: v })} opts=${[{ v: "", l: t.rMe }].concat(d.people.filter((p) => p.id !== me).map((p) => ({ v: p.id, l: p.name })))} /><//>
    </div>
    ${f.repeat === "weekly" || f.repeat === "monthly" ? html`<p class="subtle" style="margin:0">${t.fDateHint}</p>` : null}
    <div><button class="btn p" onClick=${async () => { const j = await act("rem.add", { message: f.message, time: f.time, repeat: f.repeat, date: anchorFor(f.repeat, f.date, f.wd, f.dom), day: f.repeat === "monthly" ? Number(f.dom) : undefined, to: f.to || undefined }, (r) => (r.result?.status === "pending" ? t.rPend : t.rSaved)); if (j) { setF(blank); done(); } }}>${t.rSave}</button></div></div>`;
  return html`<section class="card" id="reminders"><h2 style="font-size:15px">${t.rTitle}</h2><p class="small muted" style="margin:0">${t.rHint}</p>
    ${waiting.length ? html`<h3 class="small" style="margin:6px 0 0">${t.rApprove}</h3>${waiting.map((r) => html`<div class="kv" style="align-items:center;gap:8px;border-top:1px solid var(--border);padding-top:8px">
      <span><b style="color:var(--text)">${r.message}</b><br /><span class="small">${name(r.created_by)} → ${name(r.owner_id)} · ${fmt(r.next_at, L)} · ${repOf(r)}</span></span>
      <span class="btns"><button class="btn sm g" onClick=${() => act("rem.decide", { id: r.id, ok: true })}>${t.rYes}</button><button class="btn sm d" onClick=${() => act("rem.decide", { id: r.id, ok: false })}>${t.rNo}</button></span></div>`)}` : null}
    <h3 class="small" style="margin:6px 0 0">${t.rMine}</h3>
    ${mine.length ? mine.map((r) => row(r, false)) : html`<p class="small subtle" style="margin:0">${t.rNone}</p>`}
    ${others.length ? html`<h3 class="small" style="margin:6px 0 0">${t.rOthers}</h3>${others.map((r) => row(r, true))}` : null}
  </section>`;
}

/** Answer to a proposed meeting: approve in one tap; another time or a refusal opens its own fields first. */
function MeetOps({ m, t, act }) {
  const [op, setOp] = useState(""), [c, setC] = useState({ date: "", time: "", note: "" });
  const send = async (o) => { if (await act("meet.act", { id: m.id, op: o, ...c })) { setOp(""); setC({ date: "", time: "", note: "" }); } };
  if (!m.ops.length) return null;
  return html`<div class="mops">${op ? html`<div class="softbox">${op === "counter" ? html`<div class="fgrid"><${Field} label=${t.newDate}><input class="inp" type="date" value=${c.date} onInput=${(e) => setC({ ...c, date: e.target.value })} /><//><${Field} label=${t.newHour}><input class="inp" type="time" value=${c.time} onInput=${(e) => setC({ ...c, time: e.target.value })} /><//></div>` : null}
      <${Field} label=${t.note}><input ...${acf("meetnote")} class="inp" value=${c.note} placeholder=${t.opt} onInput=${(e) => setC({ ...c, note: e.target.value })} /><//>
      <div class="btns"><button class=${"btn sm " + (op === "decline" ? "d" : "p")} disabled=${op === "counter" && !(c.date && c.time)} onClick=${() => send(op)}>${t.ops[op]}</button><button class="btn sm" onClick=${() => setOp("")}>${t.cancel}</button></div></div>`
    : html`<div class="btns">${m.ops.map((o) => html`<button class=${"btn sm " + (o === "approve" || o === "accept" ? "g" : o === "decline" ? "d" : "")} onClick=${() => (o === "approve" || o === "accept" ? send(o) : setOp(o))}>${t.ops[o]}</button>`)}</div>`}</div>`;
}
function Meetings({ formOnly, done, d, t, L, name, act }) {
  const [f, setF] = useState({ topic: "", date: "", time: "", note: "" }), [err, setErr] = useState("");
  if (formOnly) return html`<section class="card" id="meetform"><h2 style="font-size:15px">${t.propose}</h2><p class="small muted" style="margin:0">${t.flow}</p>
      <div class="fgrid">
        <${Field} label=${t.topic}><input ...${acf("meeting")} class="inp" value=${f.topic} onInput=${(e) => setF({ ...f, topic: e.target.value })} /><//>
        <${Field} label=${t.date}><input class="inp" type="date" value=${f.date} onInput=${(e) => setF({ ...f, date: e.target.value })} /><//>
        <${Field} label=${t.time}><input class="inp" type="time" value=${f.time} onInput=${(e) => setF({ ...f, time: e.target.value })} /><//>
      </div>
      <${Field} label=${t.note}><textarea ...${acf("meetnote")} class="inp" rows="2" placeholder=${t.opt} value=${f.note} onInput=${(e) => setF({ ...f, note: e.target.value })}></textarea><//>
      ${err ? html`<p class="err">${err}</p>` : null}
      <div><button class="btn p" onClick=${async () => { if (!f.topic.trim() || !f.date || !f.time) { setErr(`${t.topic}, ${t.date}, ${t.time}`); return; } setErr(""); if (await act("meet.propose", f)) done(); }}>${t.submit}</button></div>
    </section>`;
  return html`
    ${!d.meetings.length ? html`<div class="card subtle">${t.noMeet}</div>` : null}
    ${d.meetings.map((m) => html`<section class="card" id=${"mt-" + m.id}>
      <div class="kv" style="align-items:flex-start"><span><b style="color:var(--text)">${m.topic}</b><br />${t.by} ${name(m.proposer)}</span><span><${Pill} k=${m.stage === "scheduled" ? "checked" : m.stage === "declined" ? "todo" : m.stage === "proposer" ? "info" : "done"}>${t.ms[m.stage]}<//></span></div>
      <b>${fmt(m.when_at, L)}</b>
      <div style="border-left:2px solid var(--border);padding-left:12px;display:flex;flex-direction:column;gap:6px">
        ${m.log.map((h) => html`<div class="small"><span class="subtle">${fmt(h.at, L)} · ${h.by ? name(h.by) : t.system}</span><div>${L === "id" ? h.id : h.en}</div>${h.note ? html`<div class="note">${h.note}</div>` : null}</div>`)}
      </div>
      <${MeetOps} m=${m} t=${t} act=${act} />
    </section>`)}`;
}

function Kpi({ slim, L, d, t, name, posName, ppl }) {
  const k = d.kpi, pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "-"), of = (a, b) => (b ? `${a} ${t.of} ${b}` : t.noData);
  const cards = [[t.k1, pct(k.on_time, k.due), of(k.on_time, k.due), t.f1], [t.k2, pct(k.rev_on_time, k.rev_due), of(k.rev_on_time, k.rev_due), t.f2], [t.k3, pct(k.first_pass, k.checked), of(k.first_pass, k.checked), t.f3], [t.k4, k.overdue_open, "", t.f4], [t.k5, k.fix || 0, "", t.f5], [t.k6, k.fd || 0, "", t.f6]].slice(slim ? 1 : 0);
  return html`${slim ? null : html`<section class="card"><h2 style="font-size:15px">KPI · ${d.me.level <= 1 ? t.kScopeOwn : t.kScopeTeam}</h2><p class="small muted" style="margin:0">${t.kNote}</p>${d.accuracyPilotUntil && d.today <= d.accuracyPilotUntil ? html`<p class="small" style="margin:8px 0 0"><b>${t.pilot.replace("{d}", fmtD(d.accuracyPilotUntil, L))}</b></p>` : null}</section>`}
    <div class="metrics">${cards.map(([l, v, s, f]) => html`<div class="metric"><span class="small muted">${l}</span><b>${v}</b><span class="small muted">${s}</span><div class="subtle" style="margin-top:6px">${f}</div></div>`)}</div>
    ${!d.perPerson.length ? null : (slim ? (x) => html`<${More} label=${say("Tabel lengkap per orang", "Full table by person")}>${x}<//>` : (x) => x)(html`<section class=${HUB ? "card kpitable" : "card"}>${slim ? null : html`<h3 style="font-size:14px">${t.people}</h3>`}<div class="tblw"><table style="min-width:820px">
      <thead><tr><th>${t.hName}</th><th>${t.hPos}</th><th style="text-align:right">${t.hDue}</th><th style="text-align:right">${t.hOn}</th><th style="text-align:right">${t.hLate}</th><th style="text-align:right">${t.hOd}</th><th style="text-align:right">${t.hPct}</th><th style="text-align:right" title=${say("tepat / jatuh tempo", "on time / due")}>${t.hCov}</th><th style="text-align:right">${t.hFix}</th><th style="text-align:right">${t.hFd}</th><th style="text-align:right">${t.hAb}</th>${d.consentMode !== "off" ? html`<th>${t.hAcc}</th>` : null}</tr></thead>
      <tbody>${d.perPerson.map((r) => html`<tr><td><b>${name(r.id)}</b></td><td class="muted">${posName(ppl[r.id]?.position)}</td><td style="text-align:right">${r.due}</td><td style="text-align:right">${r.on_time}</td><td style="text-align:right">${r.late}</td><td style="text-align:right" class=${r.overdue_open ? "late" : ""}>${r.overdue_open}</td><td style="text-align:right">${HUB ? html`<span class="heat" data-h=${r.due ? (r.on_time / r.due >= 0.9 ? "g" : r.on_time / r.due >= 0.75 ? "y" : "r") : ""}>${pct(r.on_time, r.due)}</span>` : html`<b>${pct(r.on_time, r.due)}</b>`}</td><td style="text-align:right" class="muted">${r.cov_due ? `${r.cov_on_time}/${r.cov_due}` : "-"}</td><td style="text-align:right">${r.fix || 0}</td><td style="text-align:right" class=${r.fd ? "late" : ""}>${r.fd || 0}</td><td style="text-align:right" class=${r.ab ? "late" : ""}>${r.ab || 0}</td>${d.consentMode !== "off" ? html`<td class=${r.acc === false ? "late" : r.acc == null ? "muted" : ""}>${r.acc === true ? t.cYes : r.acc === false ? t.cNo : t.cNone}</td>` : null}</tr>`)}</tbody>
    </table></div></section>`)}`;
}

// ---------- "Hub" themes: sidebar, dashboard and page parts. Nothing here runs under the other themes ----------
const ICON = {
  all: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  home: "M3 11l9-8 9 8M5 10v10h14V10", task: "M4 5h16v14H4zM4 10h16M10 10v9", agenda: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  cal: "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4", leave: "M12 3v2M4 12a8 8 0 0116 0zM12 12v7a2 2 0 01-4 0", rem: "M6 16V11a6 6 0 1112 0v5l2 2H4zM10 21h4",
  report: "M4 20V10M10 20V4M16 20v-7M22 20H2", team: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.3 2.7-5 6-5s6 1.7 6 5M16 5a3 3 0 010 6M18 15c2 .6 3 2.3 3 5", gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6", sys: "M3 5h18v11H3zM8 20h8M12 16v4",
  late: "M12 8v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z", today: "M4 5h16v15H4zM4 10h16M9 15l2 2 4-4", check: "M5 12l5 5L20 7", meet: "M4 5h16v11H9l-5 4z",
};
const Ico = ({ k, s = 17 }) => html`<svg viewBox="0 0 24 24" width=${s} height=${s} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${ICON[k]} /></svg>`;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A number that counts up once when it appears, and moves to a new value when the data changes. */
function Num({ v, suf = "" }) {
  const [x, setX] = useState(calm() ? v : 0);
  const from = useRef(calm() ? v : 0);
  useEffect(() => {
    if (calm()) { setX(v); return; }
    const a = from.current, t0 = performance.now(); let id;
    const step = (now) => { const p = Math.min(1, (now - t0) / (300 * SLOW)), y = Math.round(a + (v - a) * (1 - Math.pow(1 - p, 3))); from.current = y; setX(y); if (p < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [v]);
  return html`${x}${suf}`;
}
const AVA = ["#0B6597", "#344054", "#475467", "#0B5880", "#1D2939", "#5A6677"];
const Ava = ({ n }) => html`<span class="ava" style=${`background:${AVA[(n.charCodeAt(0) + n.length) % AVA.length]}`}>${n[0]}</span>`;
const pageTitle = (t, tab, msub, me) => tab === "dash" ? say(`Halo, ${me.name}`, `Hi, ${me.name}`) : tab === "perf" ? say("Performa", "Performance") : tab === "manage" ? ({ all: t.vAll, tasks: t.subTasks, agenda: t.subAgenda, cal: t.subCal, leave: t.subLeave, rem: t.subRem })[msub] : tab === "report" ? "Monitoring" : t.tSet;
function Rail({ t, me, pos, admin, tab, msub, grp, badges, go }) {
  const nav = useRef(null), ind = useRef(null);
  useLayoutEffect(() => {
    const on = nav.current?.querySelector(".ritem.on"), i = ind.current;
    if (!i) return;
    if (!on) { i.style.opacity = 0; return; }
    i.style.opacity = 1; i.style.height = on.offsetHeight + "px"; i.style.transform = `translateY(${on.offsetTop}px)`;
  });
  const item = (icon, label, on, onClick, n) => html`<button class=${"ritem" + (on ? " on" : "")} aria-current=${on ? "page" : null} onClick=${onClick}><${Ico} k=${icon} /><span>${label}</span>${n ? html`<span class="badge">${n}</span>` : null}</button>`;
  const sub = (icon, k, label, n) => item(icon, label, tab === "manage" && msub === k, () => go("manage", k), n);
  return html`<nav class="rail" aria-label="Menu" ref=${nav}>
    <span class="rind" ref=${ind} aria-hidden="true"></span>
    <div class="rbrand"><span class="mark" aria-hidden="true">AT</span><div><b>${say("Tracker Tim", "Team Tracker")}</b><span>${t.eyebrow}</span></div></div>
    ${item("home", say("Ringkasan", "Overview"), tab === "dash", () => go("dash"), badges.dash)}
    <div class="rgroup">${say("Kerja", "Work")}</div>
    ${sub("all", "all", t.vAll)}${sub("task", "tasks", t.subTasks)}${sub("agenda", "agenda", t.subAgenda, badges.agenda)}${sub("cal", "cal", t.subCal)}${sub("leave", "leave", t.subLeave, badges.leave)}${sub("rem", "rem", t.subRem)}
    <div class="rgroup">${t.tReport}</div>
    ${item("perf", say("Performa", "Performance"), tab === "perf", () => go("perf"))}
    ${me.level >= 4 || me.monitor ? item("report", "Monitoring", tab === "report", () => go("report")) : null}
    <div class="rgroup">${t.tSet}</div>
    ${admin ? html`${item("team", t.gTeam, tab === "set" && grp === "team", () => go("set", "team"))}${item("gear", say("Aturan & libur", "Rules & holidays"), tab === "set" && grp === "cal", () => go("set", "cal"))}${admin.owner ? item("sys", t.gSys, tab === "set" && grp === "sys", () => go("set", "sys")) : null}` : item("gear", t.tSet, tab === "set", () => go("set", "team"))}
    <div class="ruser"><${Ava} n=${me.name} /><div><b>${me.name}</b><span>${pos}</span></div></div>
  </nav>`;
}
const teamScope = (d, me) => me.level <= 1 ? d.tasks.filter((x) => x.assignees.some((a) => a.person_id === me.id)) : d.tasks;
const Chead = ({ title, side }) => html`<div class="chead"><h2>${title}</h2>${side ? html`<span class="tag">${side}</span>` : null}</div>`;
function HubTop({ d, L, tiles, goPerf }) {
  const k = d.kpi, pct = k.due ? Math.round((k.on_time / k.due) * 100) : 0;
  return html`<section class="card">
    <${Chead} title=${say("Ringkasan kerja", "Work summary")} side=${`${say("Hari ini", "Today")}, ${fmtD(d.today, L)}`} />
    <div class="htiles">${tiles.map((x) => html`<button class=${"htile " + x.tone + (x.v ? " hot" : "")} onClick=${x.go}><span class="ic"><${Ico} k=${x.icon} /></span><span class="tx"><span class="small">${x.label}</span><span><b class=${x.bad && x.v ? "bad" : ""}><${Num} v=${x.v} /></b> <span class="small">${x.sub}</span></span></span></button>`)}</div>
    ${k.due ? html`<button class="ontime" onClick=${goPerf}><span class="small">${say("Tepat waktu, 35 hari", "On time, 35 days")}</span><span class="meter"><i style=${`width:${pct}%`}></i></span><b><${Num} v=${pct} suf="%" /></b><span aria-hidden="true">›</span></button>` : null}
  </section>`;
}
// ---------- Performa: per seksi and per orang, from what the tracker already records ----------
const TABICO = { dash: "home", manage: "task", perf: "perf", report: "report", set: "gear" };
ICON.perf = "M12 3a9 9 0 109 9h-9zM16 3.5a9 9 0 014.5 4.5H16z";
const heat = (p) => (p >= 90 ? "g" : p >= 75 ? "y" : "r");
const STATS = () => [["due", say("Jatuh tempo", "Due")], ["on_time", say("Tepat waktu", "On time")], ["late", say("Terlambat", "Late")], ["overdue_open", say("Terlambat, masih terbuka", "Late, still open")], ["fix", say("Perlu koreksi", "Needs correction")]];
const sumKpi = (rows) => {
  const r = { due: 0, on_time: 0, late: 0, overdue_open: 0, fix: 0 };
  for (const x of rows) for (const k in r) r[k] += x[k] || 0;
  r.pct = r.due ? Math.round((r.on_time / r.due) * 100) : null;
  return r;
};
// phone: one thing at a time. Tablet and web: list on the left, the chosen item's detail on the right.
const WIDE_Q = "(min-width:700px) and (min-height:541px)";
function useWide() {
  const [w, setW] = useState(() => matchMedia(WIDE_Q).matches);
  useEffect(() => { const m = matchMedia(WIDE_Q), f = () => setW(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return w;
}
function TaskTabs({ t, list, fs, setFs }) {
  const tabs = [["", say("Semua", "All")], ["todo", t.st.todo], ["returned", t.st.returned], ["done", say("Menunggu cek", "Waiting for check")], ["checked", t.st.checked]];
  return html`<div class="ftabs" role="group" aria-label="Status">${tabs.map(([k, l]) => html`<button class=${"chip" + (fs === k ? " on" : "")} aria-pressed=${fs === k} onClick=${() => setFs(k)}>${l} <span>${k ? list.filter((x) => x.status === k).length : list.length}</span></button>`)}</div>`;
}
function Performa({ t, L, d, me, name, posName, ppl }) {
  const wide = useWide();
  const [view, setView] = useState("sec"), [openP, setOpenP] = useState(null);
  const root = useRef(null);
  useLayoutEffect(() => { staggerIn(root.current); }, [view]);
  useBack(!wide && !!openP, () => setOpenP(null));
  const all = sumKpi([d.kpi]), rows = d.perPerson || [], team = me.level >= 2 && rows.length > 0;
  const secs = ["AR", "INV", "GL", "AUDIT"].map((k) => ({ id: k, title: SEC[k] || k, r: sumKpi(rows.filter((r) => ppl[r.id]?.section === k)), n: rows.filter((r) => ppl[r.id]?.section === k).length })).filter((x) => x.n);
  const people = rows.map((r) => ({ id: r.id, title: name(r.id), p: ppl[r.id], r: sumKpi([r]) }));
  const ranked = people.filter((x) => x.r.due).sort((a, b) => b.r.pct - a.r.pct || b.r.due - a.r.due);
  const rest = people.filter((x) => !x.r.due);
  const bar = (p) => html`<span class="pbar"><i style=${`width:${p}%`} class=${"h-" + heat(p)}></i></span>`;
  const taps = people.map((x) => { const r = rows.find((y) => y.id === x.id); return { ...x, sent: r?.sent || 0, tapped: r?.tapped || 0 }; }).filter((x) => x.sent).map((x) => ({ ...x, pct: Math.round((x.tapped / x.sent) * 100) })).sort((a, b) => b.pct - a.pct || b.sent - a.sent);
  const items = view === "sec" ? secs : view === "per" ? ranked : taps;
  const cur = wide ? items.find((x) => view + x.id === openP) || items[0] : null;
  const nums = (r) => STATS().map(([f, l]) => html`<div><span>${l}</span><b>${r[f]}</b></div>`);
  const tapNums = (x) => [[say("Terkirim", "Sent"), x.sent], [say("Diketuk", "Tapped"), x.tapped]].map(([l, v]) => html`<div><span>${l}</span><b>${v}</b></div>`);
  const since = d.notifSince ? say(`Dicatat sejak ${fmtD(d.notifSince, "id")}.`, `Recorded since ${fmtD(d.notifSince, "en")}.`) : say("Pencatatan baru dimulai, belum ada notifikasi yang tercatat.", "Recording has just started; no notifications yet.");
  const row = (x, sub, pct) => { const on = wide ? !!cur && cur.id === x.id : openP === view + x.id; return html`<div class="pitem" key=${view + x.id}>
    <button class="pline" aria-expanded=${on} onClick=${() => setOpenP(!wide && on ? null : view + x.id)}>
      ${x.p ? html`<${Ava} n=${x.title} />` : null}<span class="pname"><b>${x.title}</b><span class="small muted">${sub}</span></span>${pct === null ? null : html`${bar(pct)}<b class="ppct">${pct}%</b>`}</button>
    ${on && !wide ? html`<div class="pmore">${view === "tap" ? tapNums(x) : nums(x.r)}</div>` : null}</div>`; };
  const nothing = say("Belum ada tugas jatuh tempo", "No tasks due yet");
  return html`<div class="perf" ref=${root}>
    <section class="card psum">${all.due ? html`<b class="huge"><${Num} v=${all.pct} suf="%" /></b><span class="small muted">${say("tepat waktu, 35 hari terakhir.", "on time, last 35 days.")} ${all.late} ${say("terlambat", "late")}, ${all.overdue_open} ${say("masih terbuka", "still open")}.</span>` : html`<span class="small muted">${nothing}.</span>`}</section>
    ${team ? html`<div class="ftabs" role="group" aria-label=${say("Tampilan performa", "Performance view")}>${[["sec", say("Per seksi", "By section")], ["per", say("Per orang", "By person")], ["tap", say("Notifikasi", "Notifications")]].map(([k, l]) => html`<button class=${"chip" + (view === k ? " on" : "")} aria-pressed=${view === k} onClick=${() => { setView(k); setOpenP(null); }}>${l}</button>`)}</div>
    <div class="psplit"><section class="card flush plist">
      ${view === "sec" ? secs.map((x) => row(x, x.r.due ? `${x.r.late} ${say("terlambat", "late")}` : nothing, x.r.due ? x.r.pct : null)) : null}
      ${view === "per" ? html`${ranked.map((x) => row(x, `${x.r.late} ${say("terlambat", "late")}`, x.r.pct))}${rest.length ? html`<p class="rest">${nothing}: ${rest.map((x) => x.title).join(", ")}.</p>` : null}` : null}
      ${view === "tap" ? html`<p class="rest">${since}</p>${taps.map((x) => row(x, say(`${x.tapped} dari ${x.sent} diketuk`, `${x.tapped} of ${x.sent} tapped`), x.pct))}` : null}
    </section>
    ${cur ? html`<aside class="card ppane" aria-label="Detail" key=${view + cur.id}><h2>${cur.title}</h2>${view === "tap" ? html`<div class="pmore">${tapNums(cur)}</div>` : cur.r.due ? html`<div class="pmore">${nums(cur.r)}</div>` : html`<p class="small muted">${nothing}.</p>`}</aside>` : null}</div>` : null}
    <h2 class="kh">${say("KPI lainnya", "Other KPIs")}</h2><${Kpi} slim=${true} L=${L} d=${d} t=${t} name=${name} posName=${posName} ppl=${ppl} />
    <details class="how"><summary>${say("Cara hitung", "How it is calculated")}</summary>
      <p><b>${say("% tepat waktu:", "% on time:")}</b> ${say("tugas yang selesai sebelum atau pada deadline, dibagi tugas yang jatuh tempo dalam 35 hari terakhir.", "tasks finished on or before the deadline, divided by tasks that came due in the last 35 days.")}</p>
      ${team ? html`<p><b>${say("Notifikasi:", "Notifications:")}</b> ${say("pesan bot yang salah satu tombolnya ditekan, dibagi pesan bot bertombol yang terkirim dalam 35 hari terakhir. Telegram tidak memberi tanda dibaca, jadi pesan yang hanya dibaca tidak terhitung.", "bot messages where one of the buttons was pressed, divided by the bot messages with buttons sent in the last 35 days. Telegram gives no read receipts, so a message that was only read is not counted.")}</p>` : null}
      ${team ? html`<p><b>${say("Per seksi:", "By section:")}</b> ${say("gabungan angka orang di seksi itu. Tugas yang dikerjakan beberapa orang terhitung untuk tiap orang.", "the figures of the people in that section added together. A task shared by several people counts for each of them.")}</p>` : null}</details>
  </div>`;
}
// ---------- Back button: one history entry per opened thing, so Back closes it instead of leaving ----------
const BACK = {
  stack: [], pending: 0, ignore: false, on: false,
  tg() { return window.Telegram?.WebApp?.BackButton; },
  mark() { const b = this.tg(); if (b) this.stack.length ? b.show() : b.hide(); },
  listen() {
    if (this.on) return; this.on = true;
    try { history.scrollRestoration = "manual"; } catch {} // closing a panel must not move the page
    window.addEventListener("popstate", () => { if (this.ignore) { this.ignore = false; return; } const e = this.stack.pop(); if (e) e.close(); this.mark(); });
    this.tg()?.onClick(() => history.back());
  },
  push(close) {
    this.listen(); const e = { close }; this.stack.push(e);
    if (this.pending) this.pending--; else try { history.pushState({ d: this.stack.length }, ""); } catch {}
    this.mark(); return e;
  },
  remove(e) {
    const i = this.stack.indexOf(e); if (i < 0) return; // already closed by Back
    this.stack.splice(i, 1); this.pending++;
    setTimeout(() => { if (!this.pending) return; const n = this.pending; this.pending = 0; this.ignore = true; try { history.go(-n); } catch { this.ignore = false; } }, 0);
    this.mark();
  },
};
function useBack(open, close) {
  const fn = useRef(close); fn.current = close;
  useEffect(() => { if (!open) return; const e = BACK.push(() => fn.current()); return () => BACK.remove(e); }, [!!open]);
}
// ---------- a task opens in place, under its own row ----------
function Expand({ x, t, L, name, act, me, d, close, onOne }) {
  return html`<div class="xpand" onClick=${(e) => e.stopPropagation()}>
    <${Detail} onOne=${onOne} x=${x} t=${t} L=${L} name=${name} act=${act} close=${close} me=${me} fds=${d.admin ? d.admin.falseDones : null} ext=${(d.extReqs || []).filter((r) => r.task_id === x.id)} />
  </div>`;
}
// ---------- floating "Tambah": always there, choices fan out from it ----------
const DIAL = { task: "task", event: "cal", xl: "report", meeting: "meet", leave: "leave", rem: "rem" };
function SpeedDial({ items, open, setOpen, pick, label }) {
  useBack(open, () => setOpen(false));
  return html`${open ? html`<div class="dialbg" onClick=${() => setOpen(false)}></div>` : null}
    <div class=${"dial" + (open ? " open" : "")}>
      ${open ? html`<div class="dialopts" role="menu" aria-label=${label}>${items.map(([k, l, hint], i) => html`<button role="menuitem" class="dopt" style=${`--i:${items.length - 1 - i}`} title=${hint} onClick=${() => pick(k)}><span class="dlab">${l}</span><span class="dic"><${Ico} k=${DIAL[k]} s=${19} /></span></button>`)}</div>` : null}
      <button class="dfab" aria-expanded=${open} aria-label=${open ? say("Tutup", "Close") : label} onClick=${() => setOpen(!open)}><span class="plus" aria-hidden="true">＋</span><span class="dtext">${label}</span></button>
    </div>`;
}

// ---------- predictive text: suggestions from history under every text field ----------
// Ranked by how often a value was used, then how recently. Free text always stays allowed.
const AC_NOLEARN = ["search", "find"];
(() => {
  if (window.__ac) return; window.__ac = true;
  const KEY = "tt_hist";
  const mem = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const at = (s) => (s ? Date.parse(s) || 0 : 0);
  const history = (kind) => {
    const m = new Map();
    const add = (v, n = 1, t = 0) => { v = String(v || "").trim(); if (!v) return; const k = v.toLowerCase(), e = m.get(k) || { v, n: 0, t: 0 }; e.n += n; if (t >= e.t) { e.t = t; e.v = v; } m.set(k, e); };
    const d = window.__acData || {}, A = d.admin || {};
    if (!d.me) return [];
    if (["task", "search", "find"].includes(kind)) { for (const x of d.tasks || []) add(x.title, 1, at(x.activeDue)); for (const x of A.templates || []) add(x.title); }
    if (kind === "search") for (const p of d.people || []) add(p.name);
    if (kind === "event") { for (const x of d.events || []) add(x.title, 1, at(x.at)); for (const x of d.ruleDates || []) add(x.title, 1, at(x.at)); }
    if (kind === "eventnote") for (const x of d.events || []) add(x.note, 1, at(x.at));
    if (kind === "meeting") for (const x of d.meetings || []) add(x.topic, 1, at(x.when_at));
    if (kind === "reminder") for (const x of d.reminders || []) add(x.message, 1, at(x.next_at));
    if (kind === "leave") for (const x of (d.leave && d.leave.leaves) || []) add(x.note, 1, at(x.from_d));
    if (kind === "person") for (const p of d.people || []) add(p.name);
    if (kind === "position") for (const p of d.positions || []) add(p.name);
    if (kind === "holiday") for (const h of d.holidays || []) add(h.name, 1, at(h.d));
    for (const [v, e] of Object.entries(mem()[kind] || {})) add(v, e[0], e[1]);
    return [...m.values()].sort((a, b) => b.n - a.n || b.t - a.t || a.v.localeCompare(b.v));
  };
  let box = null, input = null, items = [], sel = -1, silent = false;
  const field = (el) => HUB && el && el.dataset && el.dataset.h && !el.readOnly && !el.disabled;
  const close = () => { if (box) box.remove(); if (input) input.setAttribute("aria-expanded", "false"); box = null; input = null; items = []; sel = -1; };
  const place = () => {
    if (!box) return; if (!input.isConnected || !input.offsetParent) return close();
    const r = input.getBoundingClientRect(), vv = window.visualViewport;
    const top = vv ? vv.offsetTop : 0, bottom = vv ? vv.offsetTop + vv.height : innerHeight;
    if (r.bottom < top || r.top > bottom) return close();
    const below = bottom - r.bottom - 8, above = r.top - top - 8, want = Math.min(box.scrollHeight + 2, 264);
    const up = below < want && above > below;
    const h = Math.max(80, Math.min(264, up ? above : below));
    box.classList.toggle("up", up); box.style.left = r.left + "px"; box.style.width = r.width + "px"; box.style.maxHeight = h + "px";
    box.style.top = (up ? r.top - Math.min(h, want) - 4 : r.bottom + 4) + "px";
  };
  const mark = () => { if (!box) return; [...box.children].forEach((c, i) => c.setAttribute("aria-selected", i === sel ? "true" : "false")); if (sel >= 0) box.children[sel].scrollIntoView({ block: "nearest" }); };
  const accept = (i) => {
    const el = input, v = items[i]; if (!el || v === undefined) return;
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
    close(); silent = true; el.dispatchEvent(new Event("input", { bubbles: true })); silent = false; learn(el); el.focus();
  };
  const show = (el) => {
    const q = el.value.trim().toLowerCase();
    const list = q ? history(el.dataset.h).filter((e) => e.v.toLowerCase().includes(q) && e.v.toLowerCase() !== q).slice(0, 6) : [];
    if (!list.length) return close();
    if (input !== el) close();
    input = el; items = list.map((e) => e.v); sel = -1;
    if (!box) {
      box = document.createElement("div"); box.className = "ac"; box.setAttribute("role", "listbox"); box.setAttribute("aria-label", say("Saran dari riwayat", "Suggestions from history"));
      for (const ev of ["pointerdown", "mousedown"]) box.addEventListener(ev, (e) => e.preventDefault());
      document.body.appendChild(box); el.setAttribute("aria-expanded", "true");
    }
    box.textContent = "";
    items.forEach((v, i) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "option"); b.tabIndex = -1;
      const k = v.toLowerCase().indexOf(q), m = document.createElement("mark"); m.textContent = v.slice(k, k + q.length);
      b.append(v.slice(0, k), m, v.slice(k + q.length));
      b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); accept(i); });
      box.appendChild(b);
    });
    place();
  };
  function learn(el) {
    const kind = el.dataset.h, v = el.value.trim();
    if (AC_NOLEARN.includes(kind) || v.length < 3) return;
    const all = mem(), k = (all[kind] = all[kind] || {}), prev = k[v] || [0, 0];
    if (Date.now() - prev[1] < 2000) return; // the same entry, reported twice
    k[v] = [prev[0] + 1, Date.now()];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  }
  document.addEventListener("input", (e) => { if (!silent && field(e.target)) show(e.target); }, true);
  document.addEventListener("change", (e) => { if (!silent && field(e.target)) learn(e.target); }, true);
  document.addEventListener("focusout", (e) => { if (e.target === input) close(); }, true);
  document.addEventListener("pointerdown", (e) => { if (box && e.target !== input && !box.contains(e.target)) close(); }, true);
  document.addEventListener("keydown", (e) => {
    if (!box || e.target !== input || e.isComposing) return;
    const n = items.length;
    if (e.key === "ArrowDown") sel = (sel + 1) % n;
    else if (e.key === "ArrowUp") sel = (sel <= 0 ? n : sel) - 1;
    else if ((e.key === "Enter" || e.key === "Tab") && sel >= 0) { e.preventDefault(); e.stopPropagation(); return accept(sel); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
    else { if (e.key === "Enter") close(); return; }
    e.preventDefault(); mark();
  }, true);
  addEventListener("scroll", (e) => { if (box && e.target !== box) place(); }, true);
  addEventListener("resize", place); if (window.visualViewport) visualViewport.addEventListener("resize", place);
  addEventListener("popstate", close);
})();

// ---------- settings (Acct Mgr only; the server checks this too) ----------
// Excel upload (parsed in the browser, checked on the server, only ready rows are saved). Used in Settings and in the "＋" menu.
function ImportPanel({ d, t, L, act }) {
  const [imp, setImp] = useState(null);
  // Excel import: parse in the browser, validate on the server, save only ready rows.
  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = "";
    if (!file) return;
    try {
      const lib = window.readXlsxFile; const fn = typeof lib === "function" ? lib : lib && (lib.default || lib.readSheet);
      // The template's first sheet is "Petunjuk": read the "Tasklist" sheet, and fall back to the first sheet
      // for files that do not have one.
      let res; try { res = await fn(file, { sheet: "Tasklist" }); } catch { res = await fn(file); }
      let rows = res;
      if (Array.isArray(res) && res[0] && !Array.isArray(res[0]) && res[0].data) rows = (res.find((x) => x.sheet === "Tasklist") || res[0]).data;
      const out = parseRows(rows || []);
      const specs = out.filter((r) => r.spec).map((r) => r.spec);
      const v = specs.length ? await call("task.xl.validate", { rows: specs, lang: L }) : { results: [] };
      let i = 0;
      out.forEach((r) => { if (r.spec) { r.err = r.err || v.results[i]; i++; } });
      setImp({ name: file.name, rows: out });
    } catch { setImp({ name: file.name, rows: [], err: t.impBad }); }
  };
  const parseRows = (rows) => {
    const s = (v) => (v == null ? "" : v instanceof Date ? v : String(v).trim());
    const iso = (v) => { if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`; if (typeof v === "number") { const x = new Date(Math.round((v - 25569) * 864e5)); return iso(x); } const m = String(v).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`; const n = String(v).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); return n ? `${n[3]}-${pad(+n[2])}-${pad(+n[1])}` : ""; };
    const hhmm = (v) => { if (v === "" || v == null) return ""; if (v instanceof Date) return `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}`; if (typeof v === "number") { const m = Math.round((v % 1) * 1440); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; } const m = String(v).match(/^(\d{1,2})[:.](\d{2})$/); return m ? `${pad(+m[1])}:${m[2]}` : "bad"; };
    const SECMAP = { ar: "AR", inventory: "INV", inv: "INV", gl: "GL", audit: "AUDIT" };
    const FREQ = { sekali: "once", once: "once", harian: "d", daily: "d", mingguan: "w", weekly: "w", bulanan: "m", monthly: "m" };
    let h = rows.findIndex((r) => r && String(r[0] || "").toLowerCase().startsWith("judul")); if (h < 0) h = 0;
    const out = [];
    for (let i = h + 1; i < rows.length; i++) {
      const r = (rows[i] || []).map(s);
      if (!r.some((v) => v !== "" && v != null)) continue;
      const title = String(r[0] || "");
      if (title.toLowerCase().startsWith("contoh")) { out.push({ no: i + 1, title, skip: true }); continue; }
      const posRaw = String(r[2] || ""), nmRaw = String(r[3] || "");
      const perUnit = /^per\s*outlet/i.test(posRaw.trim());
      const pos = posRaw && !perUnit ? d.positions.find((p) => p.name.toLowerCase() === posRaw.toLowerCase()) : null;
      const allPos = /^(semua|all)$/i.test(posRaw.trim());
      const names = nmRaw ? nmRaw.split(/[,/]/).map((x) => x.trim()).filter(Boolean) : [];
      // "SEMUA" / "ALL" (or both columns empty) = everyone active, no exceptions. "SEMUA <seksi>" = everyone in that section.
      const allTok = (x) => /^(semua|all)(\s+(ar|inv|inventory|gl|audit))?$/i.test(x);
      const wantAll = !perUnit && (allPos || (!posRaw && !names.length) || names.some(allTok));
      const ids = wantAll ? [] : names.map((n) => d.people.find((p) => p.name.toLowerCase() === n.toLowerCase())?.id);
      let err = "";
      let everyone = [];
      if (wantAll) {
        const toks = names.filter(allTok).map((x) => x.split(/\s+/)[1]).filter(Boolean).map((x) => SECMAP[x.toLowerCase()]);
        const sections = toks.length && toks.length === names.length ? toks : [];
        everyone = d.people.filter((p) => (sections.length ? sections.includes(p.section) : true)).map((p) => p.id);
        names.filter((n) => !allTok(n)).forEach((n) => { const id = d.people.find((p) => p.name.toLowerCase() === n.toLowerCase())?.id; if (id && !everyone.includes(id)) everyone.push(id); });
      }
      if (posRaw && !pos && !perUnit && !allPos) err = `${t.fPos}: ${posRaw}?`;
      if (!wantAll && ids.some((x) => !x)) err = `${t.fName}: ${names.filter((_, k) => !ids[k]).join(", ")}?`;
      const time = hhmm(r[7]);
      const spec = { title, section: SECMAP[String(r[1] || "").toLowerCase()] || (r[1] ? "x" : undefined), position: pos?.id, people: perUnit ? undefined : (wantAll ? everyone : ids.filter(Boolean)), per_unit: perUnit || undefined,
        mode: /^(semua|every)/i.test(String(r[4] || "")) || (wantAll && !String(r[4] || "").trim()) ? "all" : "any", rotate: /^(bergilir|rotat)/i.test(String(r[4] || "")) || undefined, freq: FREQ[String(r[5] || "").toLowerCase()] || "", date: iso(r[6]), time: time === "bad" ? "99:99" : time || undefined, levels: wantAll && everyone.some((id) => (d.people.find((p) => p.id === id)?.level || 0) >= 4) ? "0" : r[8] === "" ? "" : String(Number(r[8])), note: String(r[9] || "") };
      const kindRaw = String(r[10] || "").trim().toLowerCase();
      const isEv = /^(event|acara|kegiatan)$/.test(kindRaw);
      if (kindRaw && !isEv && !/^(tugas|task)$/.test(kindRaw)) err = err || t.xlKind;
      if (isEv) {
        const secOnly = wantAll && names.length > 0 && names.every((x) => allTok(x) && /\s/.test(x.trim()));
        spec.kind = "event"; spec.section = undefined; spec.levels = undefined; spec.mode = undefined; spec.rotate = undefined; spec.per_unit = undefined;
        spec.freq = FREQ[String(r[5] || "").toLowerCase()] || (String(r[5] || "").trim() ? "x" : "once");
        if (perUnit) err = err || t.xlEvUnit;
        else if (wantAll && !secOnly) { spec.all = true; spec.people = undefined; }
      }
      out.push({ no: i + 1, title, spec, err, kind: isEv ? "event" : "task", all: wantAll ? everyone.length : 0 });
    }
    const byTitle = {};
    for (const r of out) if (r.spec && r.spec.freq && r.spec.freq !== "once") (byTitle[r.title.toLowerCase()] = byTitle[r.title.toLowerCase()] || []).push(r);
    for (const rs of Object.values(byTitle)) if (rs.length > 1) for (const r of rs) r.err = r.err || t.dupRep(rs.length, t.freq[r.spec.freq]);
    return out;
  };
  const ready = imp ? imp.rows.filter((r) => r.spec && !r.err) : [];
  const nT = ready.filter((r) => r.kind !== "event").length, nE = ready.length - nT;
  const batches = d.xlBatches || [];
  const undo = async (b) => {
    if (!(await ask(t.xlUndoQ(b.file_name || "Excel")))) return;
    await act("task.xl.undo", { batch: b.id }, (j) => t.xlUndone(j.result || {}));
  };
  return html`<div class="xlp" style="display:flex;flex-direction:column;gap:10px">
    <div class="btns">
      <a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" href="./Template_Tasklist_Tim_Akunting.xlsx" download onClick=${(e) => dlFile(e, "./Template_Tasklist_Tim_Akunting.xlsx", "Template_Tasklist_Tim_Akunting.xlsx")}>${t.dlTpl}</a>
      <label class="btn p" style="display:inline-flex;align-items:center;cursor:pointer">${t.upLabel}<input class="sr" type="file" accept=".xlsx" onChange=${onFile} /></label>
    </div>
    ${imp ? html`<div style="border:1px solid var(--border);border-radius:var(--rc);padding:12px;background:var(--soft);display:flex;flex-direction:column;gap:10px">
      <b>${imp.name}</b>
      ${imp.err ? html`<p class="err" role="alert">${imp.err}</p>` : null}
      ${imp.rows.length ? html`<div class="tblw"><table style="min-width:600px;background:var(--surface)"><thead><tr><th>${t.hRow}</th><th>${t.hTitle}</th><th>${t.xlKindH}</th><th>${t.hStatus}</th></tr></thead><tbody>
        ${imp.rows.map((r) => html`<tr><td>${r.no}</td><td><b>${r.title}</b></td><td>${r.skip ? "" : r.kind === "event" ? t.xlEv : t.xlTask}</td><td class=${r.skip ? "muted" : r.err ? "late" : ""} style=${"min-width:200px;white-space:normal;" + (!r.skip && !r.err ? "color:var(--successtext);font-weight:600" : "")}>${r.skip ? t.stSkip : r.err || (t.stOk + (r.all ? ` · ${t.impAll(r.all)}` : ""))}</td></tr>`)}
      </tbody></table></div>` : null}
      ${imp.rows.length ? html`<p class="small muted" style="margin:0">${t.xlSum(nT, nE, imp.rows.filter((r) => r.spec && r.err).length)}</p>` : null}
      <div class="btns">
        ${ready.length ? html`<button class="btn p" onClick=${async () => { const j = await act("task.xl.import", { rows: ready.map((r) => r.spec), file: imp.name }, (x) => t.xlSaved(x.result || {})); if (j) setImp(null); }}>${t.impBtn} (${ready.length})</button>` : null}
        <button class="btn" onClick=${() => setImp(null)}>${t.cancel}</button>
      </div>
    </div>` : null}
    ${batches.length ? html`<div style="display:flex;flex-direction:column;gap:6px"><b class="small">${t.xlLast}</b>
      ${batches.map((b) => html`<div class="kv" style="align-items:center;gap:8px;flex-wrap:wrap"><span class="small" style="flex:1;min-width:160px">${b.file_name || "Excel"} · ${fmt(b.at, L)} · ${t.xlCnt(b.n_tasks, b.n_events)}${d.admin && b.by_person ? " · " + (d.people.find((p) => p.id === b.by_person)?.name || "") : ""}</span><button class="btn sm d" onClick=${() => undo(b)}>${t.xlUndoBtn}</button></div>`)}
      <p class="small muted" style="margin:0">${t.xlUndoNote}</p></div>` : null}
  </div>`;
}

function Settings({ formOnly, done, d, t, L, act, posName, name, grp, setGrp, only }) {
  const a = d.admin;
  const [pf, setPf] = useState({ name: "", position: "invacct" });
  const [qf, setQf] = useState({ name: "", section: "AUDIT", level: "1" });
  const [tf, setTf] = useState({ title: "", to: "pos:arbank", people: [], mode: "any", freq: "d", date: "", time: "", levels: "1", note: "", wd: "4", dom: "15" });
  const [mf, setMf] = useState({ date: "", from: "19:00", to: "19:30" });
  const [ef, setEf] = useState({ title: "", date: "", time: "", audience: "all", note: "" });
  const [rf, setRf] = useState({ message: "", time: "16:00", schedule: "pre", audience: "AR" });
  const [hf, setHf] = useState({ date: "", name: "", kind: "nat" });
  const [appUrl, setAppUrl] = useState(d.appUrl || "");
  const [copied, setCopied] = useState("");
  const [deact, setDeact] = useState(""), [deTo, setDeTo] = useState(""), [del, setDel] = useState(""), [bak, setBak] = useState(null);
  const [te, setTe] = useState(null), [lf, setLf] = useState({ person: "", from: "", to: "", note: "" });
  const notReady = d.people.filter((p) => p.level >= 2 && !p.ready);
  const holders = (pid) => d.people.filter((p) => p.position === pid).map((p) => p.name);
  const posOpts = d.positions.map((p) => ({ v: p.id, l: `${p.name} · ${t.lvName[p.level]}${p.section !== "ALL" ? " · " + (SEC[p.section] || p.section) : ""}` }));
  const toOpts = d.positions.map((p) => ({ v: "pos:" + p.id, l: `${t.optPos}: ${p.name} (${holders(p.id).join(", ") || t.vacant})` })).concat(d.people.map((p) => ({ v: "per:" + p.id, l: `${t.optPer}: ${p.name} · ${posName(p.position)}` })));
  const audOpts = ["all", "AR", "INV", "GL", "AUDIT"].map((k) => ({ v: k, l: t.aud[k] }));
  const inviteLink = (code) => `https://t.me/${d.bot}?start=${code}`;
  const sched = (p) => p.freq === "d" ? t.freq.d : p.freq === "w" ? `${t.freq.w}, ${DAY[L][new Date(p.anchor_date + "T00:00:00Z").getUTCDay()]}` : `${t.freq.m}, ${t.dom} ${Number(p.anchor_date.slice(8, 10))}`;
  const toLabel = (p) => p.target_position_id ? `${posName(p.target_position_id)} (${holders(p.target_position_id).join(", ") || t.vacant})` : p.rotate ? `${t.rot}: ${p.target_people.map(name).join(" → ")}` : p.target_people.map(name).join(", ");
  const specFromForm = () => ({ title: tf.title.trim(), position: tf.to.startsWith("pos:") ? tf.to.slice(4) : undefined, people: tf.to === "people" ? tf.people : undefined, mode: tf.mode === "rot" ? "any" : tf.mode, rotate: tf.mode === "rot" && tf.to === "people" && tf.freq !== "once" ? true : undefined, freq: tf.freq, date: anchorFor(tf.freq, tf.date || (tf.freq === "once" ? "" : wibDate()), tf.wd, tf.dom), time: tf.time || undefined, levels: tf.levels, note: tf.note });
  if (formOnly) return html`<div class="addform">
      <${Field} label=${t.fTi}><input ...${acf("task")} class="inp" value=${tf.title} onInput=${(e) => setTf({ ...tf, title: e.target.value })} /><//>
      <div class="fgrid">
        <${Field} label=${t.fTo}><${Sel} label=${t.fTo} value=${tf.to} opts=${toOpts.filter((o) => o.v.startsWith("pos:")).concat([{ v: "people", l: t.optMany }])} onChange=${(v) => setTf({ ...tf, to: v })} /><//>
        <${Field} label=${t.fMode}><${Sel} label=${t.fMode} value=${tf.mode} opts=${["any", "all"].map((k) => ({ v: k, l: t.mode[k] })).concat(tf.to === "people" && tf.freq !== "once" ? [{ v: "rot", l: t.rot }] : [])} onChange=${(v) => setTf({ ...tf, mode: v })} /><//>
        <${Field} label=${t.fFreq}><${Sel} label=${t.fFreq} value=${tf.freq} opts=${["once", "d", "w", "m"].map((k) => ({ v: k, l: t.freq[k] }))} onChange=${(v) => setTf({ ...tf, freq: v })} /><//>
        ${tf.freq === "w" ? html`<${Field} label=${t.fWd}><${Sel} label=${t.fWd} value=${tf.wd} opts=${WDAYS.map((w) => ({ v: String(w), l: DAY[L][w] }))} onChange=${(v) => setTf({ ...tf, wd: v })} /><//>` : null}
        ${tf.freq === "m" ? html`<${Field} label=${t.fDom}><${Sel} label=${t.fDom} value=${tf.dom} opts=${Array.from({ length: 31 }, (_, i) => ({ v: String(i + 1), l: String(i + 1) }))} onChange=${(v) => setTf({ ...tf, dom: v })} /><//>` : null}
        <${Field} label=${tf.freq === "once" ? t.date : t.fStart}><input class="inp" type="date" value=${tf.date} onInput=${(e) => setTf({ ...tf, date: e.target.value })} /><//>
        <${Field} label=${t.newTime}><input class="inp" type="time" value=${tf.time} onInput=${(e) => setTf({ ...tf, time: e.target.value })} /><//>
        <${Field} label=${t.fLv}><${Sel} label=${t.fLv} value=${tf.levels} opts=${[0, 1, 2, 3].map((n) => ({ v: String(n), l: t.lvOpt[n] }))} onChange=${(v) => setTf({ ...tf, levels: v })} /><//>
      </div>
      ${tf.to.startsWith("pos:") && holders(tf.to.slice(4)).length > 1 ? html`<div class="warn" role="status"><span class="small">${t.posMulti(holders(tf.to.slice(4)).length)}</span></div>` : null}
      ${tf.to === "people" ? html`<fieldset style="border:1px solid var(--line);border-radius:var(--rc);padding:8px 10px;margin:0"><legend class="small"><b>${t.pickPeople}</b>${tf.people.length ? ` · ${tf.people.length}` : ""}</legend>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:2px 12px">${d.people.slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => html`<label class="small" style="display:flex;gap:8px;align-items:center;margin:3px 0"><input type="checkbox" checked=${tf.people.includes(p.id)} onChange=${(e) => setTf({ ...tf, people: e.target.checked ? [...tf.people, p.id] : tf.people.filter((x) => x !== p.id) })} />${p.name} <span class="muted">· ${posName(p.position)}</span></label>`)}</div>
      </fieldset>` : null}
      ${tf.mode === "rot" && tf.to === "people" && tf.freq !== "once" ? html`<p class="subtle" style="margin:0">${t.rotNote}${tf.people.length ? ` ${t.rotOrder}: ${tf.people.map(name).join(" → ")}` : ""}</p>` : null}
      <p class="subtle" style="margin:0">${t.fDateHint}${tf.freq === "m" && Number(tf.dom) > 28 ? " " + t.domNote : ""}</p>
      <${Field} label=${t.note}><textarea ...${acf("tasknote")} class="inp" rows="2" placeholder=${t.opt} value=${tf.note} onInput=${(e) => setTf({ ...tf, note: e.target.value })}></textarea><//>
      <div><button class="btn p" onClick=${async () => { if (tf.to === "people" && !tf.people.length) { await ask(t.needPeople); return; } if (await act("admin.task.add", { spec: specFromForm() })) setTf({ ...tf, title: "", date: "", time: "", note: "", people: [] }), done && done(); }}>${t.addTask}</button></div>
</div>`;
  return html`
  ${only ? null : html`<section class="card"><h2 style="font-size:18px">${t.tSet}</h2>
    <nav class="seg2" role="tablist" style="flex-wrap:wrap">${[["team", t.gTeam], ["cal", t.gCal], ...(a.owner ? [["sys", t.gSys]] : [])].map(([k, l]) => html`<button role="tab" aria-selected=${grp === k} class=${"chip" + (grp === k ? " on" : "")} onClick=${() => setGrp(k)}>${l}</button>`)}</nav>
  </section>`}

  ${grp === "sys" && a.owner && a.health ? html`<${Health} h=${a.health} t=${t} L=${L} act=${act} />` : null}
  ${grp === "team" && a.consents && d.consentMode !== "off" ? html`<section class="card" id="s-consent"><h2 style="font-size:16px">${t.sConsent}</h2><p class="small muted" style="margin:0">${t.cAdminNote}</p>
    <div class="tblw"><table style="min-width:520px"><thead><tr><th>${t.hName}</th><th>${t.cVer}</th><th>${t.cAt}</th><th>${t.hAcc}</th></tr></thead>
    <tbody>${a.consents.slice().sort((x, y) => name(x.id).localeCompare(name(y.id))).map((r) => html`<tr><td><b>${name(r.id)}</b></td><td class=${r.current ? "" : "late"}>${r.version ? r.version + (r.current ? "" : ` (${t.cOld})`) : t.cNone}</td><td class="muted">${r.at ? fmt(r.at, L) : "-"}</td><td class=${r.accuracy === false ? "late" : r.accuracy == null ? "muted" : ""}>${r.accuracy === true ? t.cYes : r.accuracy === false ? t.cNo : t.cNone}</td></tr>`)}</tbody></table></div>
  </section>` : null}
  <section class="card" id="s-people" style=${grp === "team" ? "" : "display:none"}><h2 style="font-size:16px">${t.sPeople}</h2><p class="small muted" style="margin:0">${t.posHint}</p>
    ${notReady.length ? html`<div class="warn" role="status"><b>${t.notReady} ${notReady.map((p) => p.name).join(", ")}</b><span class="small">${t.notReadyHint}</span></div>` : null}
    <div class="tblw ptab"><table style="min-width:860px"><thead><tr><th>${t.fName}</th><th>${t.fPos}</th><th>${t.hTg}</th><th>${t.invite}</th><th>${t.hLogin}</th><th></th></tr></thead><tbody>
      ${d.people.map((p) => { const inv = a.invites[p.id] || {}; const self = p.id === d.me.id; return html`<tr>
        <td><b>${p.name}</b>${p.admin && p.level < 4 ? html` <span class="pill p-changed">${t.adminBadge}</span>` : null}${p.away ? html` <span class="pill p-returned">${t.onLeave}</span>` : null}</td>
        <td>${self ? posName(p.position) : html`<${Sel} label=${t.fPos + " " + p.name} value=${p.position} opts=${posOpts} onChange=${(v) => act("admin.person.position", { id: p.id, position: v })} />`}</td>
        <td class=${inv.linked ? "" : "muted"}>${inv.linked ? t.tgYes : "-"}</td>
        <td>${inv.code ? html`<button class="btn sm" onClick=${() => { try { navigator.clipboard.writeText(inviteLink(inv.code)); setCopied(p.id); } catch {} }}>${copied === p.id ? t.copied : t.copy}</button>` : null}</td>
        <td>${inv.pw ? html`<span class="small"><b>${inv.username}</b></span>${self ? null : html` <button class="btn sm d" onClick=${async () => (await ask(`${t.pwResetQ}: ${p.name}?`)) && act("admin.person.pwreset", { id: p.id })}>${t.pwReset}</button>`}` : html`<span class="small muted">${t.pwNone}</span>`}</td>
        <td style="text-align:right;white-space:nowrap">${self ? null : html`<button class="btn sm" onClick=${() => act("admin.person.invite", { id: p.id })}>${t.newInvite}</button> ${deact === p.id ? null : html`<button class="btn sm d" onClick=${() => { setDeact(p.id); setDel(""); setDeTo(""); }}>${t.deactivate}</button>`} ${del === p.id ? null : html`<button class="btn sm d" onClick=${() => { setDel(p.id); setDeact(""); setDeTo(""); }}>${t.delPerson}</button>`}`}
          ${deact === p.id ? html`<div class="btns" style="justify-content:flex-end;margin-top:6px">
            <${Sel} label=${t.moveTo} value=${deTo} onChange=${setDeTo} opts=${[{ v: "", l: `${t.moveTo}: ${t.noMove}` }].concat(d.people.filter((q) => q.id !== p.id).sort((a2, b2) => (b2.position === p.position) - (a2.position === p.position)).map((q) => ({ v: q.id, l: `${t.moveTo}: ${q.name}` })))} />
            <button class="btn sm d" onClick=${async () => { if (!(await ask(`${t.deactivate}: ${p.name}?`))) return; const j = await act("admin.person.deactivate", { id: p.id, to: deTo || undefined }, (r) => t.movedTxt(r.result?.moved?.tasks || 0, r.result?.moved?.templates || 0)); if (j) setDeact(""); }}>${t.doDeact}</button>
            <button class="btn sm" onClick=${() => setDeact("")}>${t.cancel}</button></div>` : null}
          ${del === p.id ? html`<div class="btns" style="justify-content:flex-end;margin-top:6px">
            <${Sel} label=${t.moveTo} value=${deTo} onChange=${setDeTo} opts=${[{ v: "", l: `${t.moveTo}: ${t.noMove}` }].concat(d.people.filter((q) => q.id !== p.id).sort((a2, b2) => (b2.position === p.position) - (a2.position === p.position)).map((q) => ({ v: q.id, l: `${t.moveTo}: ${q.name}` })))} />
            <button class="btn sm d" onClick=${async () => { if (!(await ask(`${t.delQ}: ${p.name}?`))) return; const j = await act("admin.person.delete", { id: p.id, to: deTo || undefined }, (r) => t.movedTxt(r.result?.moved?.tasks || 0, r.result?.moved?.templates || 0)); if (j) setDel(""); }}>${t.doDelete}</button>
            <button class="btn sm" onClick=${() => setDel("")}>${t.cancel}</button></div>` : null}</td>
      </tr>`; })}
    </tbody></table></div>
    <div class="sep"><b>${t.addPerson}</b><div class="fgrid">
      <${Field} label=${t.fName}><input ...${acf("person")} class="inp" value=${pf.name} onInput=${(e) => setPf({ ...pf, name: e.target.value })} /><//>
      <${Field} label=${t.fPos}><${Sel} label=${t.fPos} value=${pf.position} opts=${posOpts} onChange=${(v) => setPf({ ...pf, position: v })} /><//>
    </div><div><button class="btn p" onClick=${async () => { if (await act("admin.person.add", pf)) setPf({ ...pf, name: "" }); }}>${t.addPerson}</button></div></div>
    <div class="sep"><b>${t.sPos}</b><div class="tblw"><table style="min-width:480px"><thead><tr><th>${t.fPos}</th><th>${t.section}</th><th>${t.fLevel}</th><th>${t.hHolder}</th></tr></thead><tbody>
      ${d.positions.map((p) => { const h = holders(p.id); return html`<tr><td><b>${p.name}</b></td><td>${p.section === "ALL" ? t.aud.all : SEC[p.section]}</td><td>${t.lvName[p.level]}</td><td class=${h.length ? "" : "late"}>${h.join(", ") || t.vacant}</td></tr>`; })}
    </tbody></table></div>
    <div class="fgrid">
      <${Field} label=${t.fPos}><input ...${acf("position")} class="inp" value=${qf.name} onInput=${(e) => setQf({ ...qf, name: e.target.value })} /><//>
      <${Field} label=${t.section}><${Sel} label=${t.section} value=${qf.section} opts=${["AR", "INV", "GL", "AUDIT"].map((k) => ({ v: k, l: SEC[k] }))} onChange=${(v) => setQf({ ...qf, section: v })} /><//>
      <${Field} label=${t.fLevel}><${Sel} label=${t.fLevel} value=${qf.level} opts=${[1, 2, 3].map((n) => ({ v: String(n), l: t.lvName[n] }))} onChange=${(v) => setQf({ ...qf, level: v })} /><//>
    </div><div><button class="btn" onClick=${async () => { if (await act("admin.position.add", qf)) setQf({ ...qf, name: "" }); }}>${t.addPos}</button></div></div>
  </section>

  <section class="card" id="s-leave" style=${grp === "team" ? "" : "display:none"}><h2 style="font-size:16px">${t.sLeave}</h2><p class="small muted" style="margin:0">${t.lvHelp}</p>
    ${(d.leave?.leaves || []).filter((l) => l.status === "approved" && l.to_d >= wibDate()).map((l) => html`<div class="kv"><span><b>${name(l.person_id)}</b> · ${l.from_d} – ${l.to_d}${l.note ? " · " + l.note : ""}</span>${l.from_d > wibDate() ? html`<button class="btn sm d" onClick=${() => act("admin.leave.delete", { id: l.id })}>${t.lvCancel}</button>` : null}</div>`)}
    <div class="fgrid">
      <${Field} label=${t.fName}><${Sel} label=${t.fName} value=${lf.person} onChange=${(v) => setLf({ ...lf, person: v })} opts=${[{ v: "", l: "-" }].concat(d.people.filter((p) => p.id !== d.me.id).sort((x, y) => x.name.localeCompare(y.name)).map((p) => ({ v: p.id, l: p.name })))} /><//>
      <${Field} label=${t.leaveFrom}><input class="inp" type="date" value=${lf.from} onInput=${(e) => setLf({ ...lf, from: e.target.value })} /><//>
      <${Field} label=${t.leaveTo}><input class="inp" type="date" value=${lf.to} onInput=${(e) => setLf({ ...lf, to: e.target.value })} /><//>
      <${Field} label=${t.note}><input ...${acf("leave")} class="inp" value=${lf.note} onInput=${(e) => setLf({ ...lf, note: e.target.value })} /><//>
    </div><div><button class="btn" onClick=${async () => { if (await act("admin.leave.add", lf)) setLf({ person: "", from: "", to: "", note: "" }); }}>${t.leaveAdd}</button></div>
  </section>

  <section class="card" id="s-tasks" style=${grp === "tasks" ? "" : "display:none"}><h2 style="font-size:16px">${t.sTask}</h2><p class="small muted" style="margin:0">${t.taskNote}</p>
    <div class="tblw"><table style="min-width:720px"><thead><tr><th>${t.hTitle}</th><th>${t.hTo}</th><th>${t.hSched}</th><th>${t.hDl}</th><th>${t.hCk}</th><th>${t.hMode}</th><th></th></tr></thead><tbody>
      ${a.templates.map((p) => te && te.id === p.id ? html`<tr><td colspan="7"><div class="fgrid">
          <${Field} label=${t.fTi}><input ...${acf("task")} class="inp" value=${te.title} onInput=${(e) => setTe({ ...te, title: e.target.value })} /><//>
          <${Field} label=${t.fTo}><${Sel} label=${t.fTo} value=${te.to} opts=${[{ v: "keep", l: t.keep }].concat(toOpts)} onChange=${(v) => setTe({ ...te, to: v })} /><//>
          <${Field} label=${t.newTime}><input class="inp" type="time" value=${te.time} onInput=${(e) => setTe({ ...te, time: e.target.value })} /><//>
          <${Field} label=${t.fLv}><${Sel} label=${t.fLv} value=${String(te.levels)} opts=${[0, 1, 2, 3].map((n) => ({ v: String(n), l: t.lvOpt[n] }))} onChange=${(v) => setTe({ ...te, levels: v })} /><//>
          <${Field} label=${t.fMode}><${Sel} label=${t.fMode} value=${te.mode} opts=${["any", "all"].map((k) => ({ v: k, l: t.mode[k] }))} onChange=${(v) => setTe({ ...te, mode: v })} /><//>
        </div><p class="subtle" style="margin:4px 0">${t.tplNote}</p><div class="btns"><button class="btn p sm" onClick=${async () => { const keepTo = te.to === "keep"; if (await act("admin.template.edit", { id: p.id, title: te.title, time: te.time, levels: te.levels, mode: te.mode, ...(keepTo ? {} : te.to.startsWith("pos:") ? { position: te.to.slice(4), people: [] } : { position: "", people: [te.to.slice(4)] }) })) setTe(null); }}>${t.tplSave}</button><button class="btn sm" onClick=${() => setTe(null)}>${t.cancel}</button></div></td></tr>`
        : html`<tr><td><b>${p.title}</b></td><td>${toLabel(p)}</td><td>${sched(p)}</td><td>${L === "id" ? p.due_time.replace(":", ".") : p.due_time}</td><td>${p.check_levels}</td><td>${t.mode[p.mode]}</td><td style="text-align:right;white-space:nowrap"><button class="btn sm" onClick=${() => setTe({ id: p.id, title: p.title, to: p.target_position_id ? "pos:" + p.target_position_id : p.target_people.length === 1 ? "per:" + p.target_people[0] : "keep", time: p.due_time, levels: p.check_levels, mode: p.mode })}>${t.tplEdit}</button> <button class="btn sm d" onClick=${() => act("admin.template.delete", { id: p.id })}>${t.del}</button></td></tr>`)}
      ${!a.templates.length ? html`<tr><td colspan="7" class="subtle">${t.none}</td></tr>` : null}
    </tbody></table></div>
  </section>

  <section class="card" id="s-xl" style="display:none"><h2 style="font-size:16px">${t.sXl}</h2><p class="small muted" style="margin:0">${t.xlNote}</p>
    <${ImportPanel} d=${d} t=${t} L=${L} act=${act} />
  </section>

  <section class="card" id="s-ev" style="display:none"><h2 style="font-size:16px">${t.sEv}</h2>
    <div class="tblw"><table style="min-width:560px"><thead><tr><th>${t.hWhen}</th><th>${t.hEv}</th><th>${t.hAud}</th><th></th></tr></thead><tbody>
      ${a.allEvents.map((e) => html`<tr><td style="white-space:nowrap">${fmt(e.at, L)}</td><td><b>${e.title}</b></td><td>${t.aud[e.audience]}</td><td style="text-align:right">${e.source === "team" ? html`<button class="btn sm d" onClick=${() => act("admin.event.delete", { id: e.id })}>${t.del}</button>` : null}</td></tr>`)}
      ${!a.allEvents.length ? html`<tr><td colspan="4" class="subtle">${t.none}</td></tr>` : null}
    </tbody></table></div>
    <div class="fgrid">
      <${Field} label=${t.hEv}><input ...${acf("event")} class="inp" value=${ef.title} onInput=${(e) => setEf({ ...ef, title: e.target.value })} /><//>
      <${Field} label=${t.date}><input class="inp" type="date" value=${ef.date} onInput=${(e) => setEf({ ...ef, date: e.target.value })} /><//>
      <${Field} label=${t.time}><input class="inp" type="time" value=${ef.time} onInput=${(e) => setEf({ ...ef, time: e.target.value })} /><//>
      <${Field} label=${t.hAud}><${Sel} label=${t.hAud} value=${ef.audience} opts=${audOpts} onChange=${(v) => setEf({ ...ef, audience: v })} /><//>
    </div>
    <div><button class="btn p" onClick=${async () => { if (await act("admin.event.add", ef)) setEf({ ...ef, title: "", date: "", time: "" }); }}>${t.addEv}</button></div>
  </section>

  <section class="card" id="s-rule" style=${grp === "cal" ? "" : "display:none"}><h2 style="font-size:16px">${t.sRule}</h2><p class="small muted" style="margin:0">${t.ruleNote}</p>
    ${a.rules.map((r) => html`<div style="border:1px solid var(--border);border-radius:var(--rc);padding:12px;display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between">
      <div style="flex:1 1 300px"><b>${r.message}</b>${r.is_system ? html` <span class="pill p-changed">${t.builtin}</span>` : null}
        <div class="small">${L === "id" ? r.at_time.replace(":", ".") : r.at_time} · ${t.when[r.schedule]}</div>
        <div class="subtle">${t.hWho}: ${t.aud[r.audience]}</div></div>
      ${r.is_system ? null : html`<button class="btn sm d" onClick=${() => act("admin.rule.delete", { id: r.id })}>${t.del}</button>`}
    </div>`)}
    <div class="sep"><b>${t.addRule}</b>
      <${Field} label=${t.hMsg}><input ...${acf("reminder")} class="inp" value=${rf.message} onInput=${(e) => setRf({ ...rf, message: e.target.value })} /><//>
      <div class="fgrid">
        <${Field} label=${t.time}><input class="inp" type="time" value=${rf.time} onInput=${(e) => setRf({ ...rf, time: e.target.value })} /><//>
        <${Field} label=${t.fWhen}><${Sel} label=${t.fWhen} value=${rf.schedule} opts=${["pre", "work"].map((k) => ({ v: k, l: t.when[k] }))} onChange=${(v) => setRf({ ...rf, schedule: v })} /><//>
        <${Field} label=${t.hWho}><${Sel} label=${t.hWho} value=${rf.audience} opts=${audOpts} onChange=${(v) => setRf({ ...rf, audience: v })} /><//>
      </div>
      <div><button class="btn p" onClick=${async () => { if (await act("admin.rule.add", rf)) setRf({ ...rf, message: "" }); }}>${t.addRule}</button></div>
    </div>
  </section>

  <section class="card" id="s-hol" style=${grp === "cal" ? "" : "display:none"}><h2 style="font-size:16px">${t.sHol}</h2><p class="small muted" style="margin:0">${t.holNote}</p>
    <div class="tblw"><table style="min-width:480px"><thead><tr><th>${t.date}</th><th>${t.hName}</th><th>${t.hType}</th><th></th></tr></thead><tbody>
      ${d.holidays.filter((h) => h.d >= wibDate()).map((h) => html`<tr><td style="white-space:nowrap">${fmtD(h.d, L)}</td><td><b>${h.name}</b></td><td>${t.holType[h.kind]}</td><td style="text-align:right"><button class="btn sm d" onClick=${async () => (await ask(`${t.del}: ${h.name}?`)) && act("admin.holiday.delete", { date: h.d })}>${t.del}</button></td></tr>`)}
    </tbody></table></div>
    <div class="fgrid">
      <${Field} label=${t.date}><input class="inp" type="date" value=${hf.date} onInput=${(e) => setHf({ ...hf, date: e.target.value })} /><//>
      <${Field} label=${t.hName}><input ...${acf("holiday")} class="inp" value=${hf.name} onInput=${(e) => setHf({ ...hf, name: e.target.value })} /><//>
      <${Field} label=${t.hType}><${Sel} label=${t.hType} value=${hf.kind} opts=${["nat", "cb"].map((k) => ({ v: k, l: t.holType[k] }))} onChange=${(v) => setHf({ ...hf, kind: v })} /><//>
    </div>
    <div><button class="btn" onClick=${async () => { if (await act("admin.holiday.add", hf)) setHf({ date: "", name: "", kind: hf.kind }); }}>${t.addHol}</button></div>
  </section>

  ${a.backup && grp === "sys" ? html`<section class="card" id="s-bak"><h2 style="font-size:16px">${t.sBak}</h2><p class="small muted" style="margin:0">${t.bakNote}</p>
    <p class="small" style="margin:0"><b>${t.bakLast}:</b> ${d.admin.backup.last ? fmt(d.admin.backup.last, L) : t.bakNever}</p>
    ${d.admin.backup.owner ? html`<div class="btns"><button class="btn sm" onClick=${async () => { if (d.admin.backup.hasKey && !(await ask(t.bakRe))) return; const j = await act("admin.backup.newkey", {}); if (j?.result) setBak(j.result); }}>${t.bakNew}</button></div>` : html`<p class="small muted" style="margin:0">${t.bakOwner}</p>`}
    ${bak ? html`<div class="warn" role="status" style="flex-direction:column;align-items:stretch">
      ${[[t.bakKey, bak.key], [t.bakUrl, bak.url]].map(([l, v]) => html`<div><div class="small"><b>${l}</b></div><div class="btns" style="flex-wrap:nowrap"><input class="inp" readonly value=${v} style="font-family:monospace;font-size:12px" /><button class="btn sm" onClick=${() => navigator.clipboard?.writeText(v)}>${t.bakCopy}</button></div></div>`)}</div>` : null}
  </section>` : null}
  <section class="card" id="s-maint" style=${grp === "sys" ? "" : "display:none"}><h2 style="font-size:16px">${t.sMaint}</h2><p class="small muted" style="margin:0">${t.maintNote}</p>
    <p style="margin:8px 0"><b class=${d.maintenance?.until ? "late" : ""}>${d.maintenance?.until ? `${t.maintOn} ${fmt(d.maintenance.until, L)}` : t.maintOff}</b>${d.maintenance?.planFrom ? html`<br /><span class="small">${t.maintPlanned}: ${fmt(d.maintenance.planFrom, L)}–${hm(d.maintenance.planTo, L)}</span>` : null}</p>
    <div class="btns">${d.maintenance?.until ? html`<button class="btn" onClick=${() => act("admin.maint.stop", {})}>${t.maintStop}</button>` : html`<button class="btn" onClick=${() => act("admin.maint.start", { minutes: 30 })}>${t.maintStart}</button>`}${d.maintenance?.planFrom ? html`<button class="btn d" onClick=${() => act("admin.maint.cancel", {})}>${t.maintCancel}</button>` : null}</div>
    <div class="fgrid"><${Field} label=${t.date}><input class="inp" type="date" value=${mf.date} onInput=${(e) => setMf({ ...mf, date: e.target.value })} /><//><${Field} label=${t.maintFrom}><input class="inp" type="time" value=${mf.from} onInput=${(e) => setMf({ ...mf, from: e.target.value })} /><//><${Field} label=${t.maintTo}><input class="inp" type="time" value=${mf.to} onInput=${(e) => setMf({ ...mf, to: e.target.value })} /><//></div>
    <div><button class="btn p" onClick=${() => act("admin.maint.plan", { ...mf })}>${t.maintPlan}</button></div>
  </section>
  <section class="card" id="s-app" style=${grp === "sys" ? "" : "display:none"}><h2 style="font-size:16px">${t.sApp}</h2><p class="small muted" style="margin:0">${t.appNote}</p>
    <div class="fgrid"><${Field} label="URL"><input class="inp" placeholder="https://task-tracker-rmb.example.workers.dev" value=${appUrl} onInput=${(e) => setAppUrl(e.target.value)} /><//></div>
    <div><button class="btn" onClick=${() => act("admin.settings.appurl", { url: appUrl })}>${t.save}</button></div>
  </section>`;
}

// Never leave a blank screen: show what went wrong and a reload button.
function showFatal(msg) {
  const el = document.getElementById("app");
  if (!el) return;
  el.innerHTML = "";
  const box = document.createElement("div");
  box.style.cssText = "font-family:system-ui,sans-serif;padding:24px;max-width:480px;margin:10vh auto;line-height:1.5";
  const h = document.createElement("h1"); h.textContent = "Something went wrong"; h.style.fontSize = "20px";
  const p = document.createElement("p"); p.textContent = "Close this window and open the app again. If it keeps happening, send a screenshot of this screen to the Acct Mgr.";
  const pre = document.createElement("pre"); pre.textContent = `v${CFG.version} · ${String(msg).slice(0, 300)}`; pre.style.cssText = "white-space:pre-wrap;font-size:12px;background:#f1f4f8;padding:8px;border-radius:6px";
  const btn = document.createElement("button"); btn.textContent = "Reload"; btn.style.cssText = "min-height:44px;padding:0 16px;font-weight:600";
  btn.onclick = () => location.reload();
  box.append(h, p, pre, btn); el.append(box);
}
window.addEventListener("error", (e) => showFatal(e.message || "error"));
window.addEventListener("unhandledrejection", (e) => showFatal((e.reason && e.reason.message) || "error"));

function Root() {
  const [err] = useErrorBoundary();
  if (err) { setTimeout(() => showFatal(err.message || err), 0); return null; }
  return html`<${App} />`;
}
try { render(html`<${Root} />`, document.getElementById("app")); } catch (e) { showFatal(e.message); }
