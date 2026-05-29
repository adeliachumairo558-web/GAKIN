import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { GlassDropdown } from "../../components/GlassDropdown";
import { motion, AnimatePresence } from "motion/react";
import {
  ClipboardCheck, Search, Plus, Pencil, Trash2, X, Check, AlertCircle, Building2,
  Tag, FileText, Layers, MapPin, CalendarDays, CheckCircle2, History, Sparkles, ChevronDown, ChevronUp, Download, SlidersHorizontal
} from "lucide-react";
import { getUsers, getAllKuesionerResults } from "../../../../services/StorageService";
import { getKelurahanByKecamatan, getKecamatanByKota } from "../../../../data/wilayahData";
import { calcFullScore } from "../../../../services/ScoringService";
import { isOPDRole, getCurrentOPDName, getCurrentOPDKlasters, isCamatRole, getCurrentKecamatan } from "../../../../services/StorageService";
import {
  getAssignmentMap, assignToKegiatan, reassignToKegiatan, removeAssignment,
  completeActiveKegiatan, getActiveKegiatanByOPD, createActiveKegiatan,
  getRiwayatByNIK, getCustomKegiatanNames, addCustomKegiatanName,
  editCustomKegiatanName, removeCustomKegiatanName, getPesertaCount,
  type KegiatanAssignment, type ActiveKegiatan, type RiwayatKegiatan,
} from "../../../../services/KegiatanService";
import { getTindakLanjutByOPD } from "../../../../data/tindakLanjutConfig";

// ── Types ────────────────────────────────────────────────────────
interface Row { nik: string; nama: string; klaster: number; kecamatan: string; kelurahan: string; usia: number; jenisKelamin: string; pendidikan: string; agama: string; phone: string; }
type FilterStatus = "all" | "belum" | "sudah";

const ROWS_OPTIONS = [10, 25, 50, 100];
const KC: Record<number, { bg: string; text: string; border: string; dot: string }> = {
  1: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", dot: "bg-blue-500" },
  2: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", dot: "bg-emerald-500" },
  3: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", dot: "bg-amber-500" },
  4: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", dot: "bg-purple-500" },
};

function calcUsiaTL(t: string): number {
  if (!t) return 0;
  const b = new Date(t), d = new Date();
  let a = d.getFullYear() - b.getFullYear();
  const m = d.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && d.getDate() < b.getDate())) a--;
  return a;
}

const TL_COLS = [
  { key: "nik" as const, label: "NIK" },
  { key: "kecamatan" as const, label: "Kecamatan" },
  { key: "kelurahan" as const, label: "Kelurahan" },
  { key: "klaster" as const, label: "Klaster" },
  { key: "usia" as const, label: "Usia" },
  { key: "jenisKelamin" as const, label: "Jenis Kelamin" },
  { key: "pendidikan" as const, label: "Pendidikan" },
  { key: "agama" as const, label: "Agama" },
  { key: "phone" as const, label: "No. Telepon" },
];

export default function TindakLanjut() {
  const isOPD = isOPDRole();
  const isCamat = isCamatRole();
  const opdNama = getCurrentOPDName();
  const opdKlasters = getCurrentOPDKlasters();
  const camatKec = getCurrentKecamatan().trim().toUpperCase();

  // ── Respondent data (async from API) ─────────────────────
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    (async () => {
      const allUsers = await getUsers();
      const allResults = await getAllKuesionerResults();
      const resultMap = new Map(allResults.map(r => [r.nik, r]));
      const out: Row[] = [];
      for (const u of allUsers) {
        if (u.gakinStatus !== "GAKIN") continue;
        const res = resultMap.get(u.nik);
        if (!res) continue;
        const s = calcFullScore(res.data);
        if (isOPD && !opdKlasters.includes(s.kluster)) continue;
        if (isCamat && camatKec && (u.kecamatanKtp || "").trim().toUpperCase() !== camatKec) continue;
        out.push({ nik: u.nik, nama: u.fullName, klaster: s.kluster, kecamatan: u.kecamatanKtp || "-", kelurahan: u.kelurahanKtp || "-",
          usia: u.tanggalLahir ? calcUsiaTL(u.tanggalLahir) : 0, jenisKelamin: u.jenisKelamin || "-",
          pendidikan: u.pendidikan || "-", agama: u.agama || "-", phone: u.phone || "-" });
      }
      setRows(out);
    })();
  }, [isOPD, opdKlasters, isCamat, camatKec]);

  // Full Surabaya kecamatan list (always all 31 kecamatan, regardless of data)
  const uKec = getKecamatanByKota("Kota Surabaya", "Jawa Timur");
  // Always show all 4 klasters (or only OPD's klasters when OPD is logged in)
  const uKlaster = isOPD ? opdKlasters : [1, 2, 3, 4];

  // ── State ───────────────────────────────────────────────
  const [aMap, setAMap] = useState<Record<string, KegiatanAssignment>>({});
  const [fStatus, setFStatus] = useState<FilterStatus>("all");
  const [fKlaster, setFKlaster] = useState("0");
  const [fKec, setFKec] = useState("");
  const [fKel, setFKel] = useState("");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<"nama" | "nik" | "">("" );
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const handleSort = (col: "nama" | "nik") => {
    if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(col); setSortDir("asc"); }
  };

  // Cascading: kelurahan — full list from wilayahData for selected kecamatan
  const uKel = useMemo(() => {
    if (fKec) return getKelurahanByKecamatan(fKec, "Kota Surabaya", "Jawa Timur");
    return [];
  }, [fKec]);
  const [page, setPage] = useState(1);
  const [rpp, setRpp] = useState(15);
  const [modalNik, setModalNik] = useState<string | null>(null);
  const [modalEdit, setModalEdit] = useState(false);
  const [selKegId, setSelKegId] = useState("");
  const [showNewKeg, setShowNewKeg] = useState(false);
  const [newKegName, setNewKegName] = useState("");
  const [newKegDate, setNewKegDate] = useState(new Date().toISOString().split("T")[0]);
  const [completeId, setCompleteId] = useState<string | null>(null);
  const [deleteNik, setDeleteNik] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [showAddNameModal, setShowAddNameModal] = useState(false);
  const [customNameInput, setCustomNameInput] = useState("");
  const [detailNik, setDetailNik] = useState<string | null>(null);
  const [showManageNamesModal, setShowManageNamesModal] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null); // the name being edited
  const [editNameInput, setEditNameInput] = useState("");
  const [activeKeg, setActiveKeg] = useState<ActiveKegiatan[]>([]);
  const [riwayatMap, setRiwayatMap] = useState<Record<string, RiwayatKegiatan[]>>({});
  const [pesertaCounts, setPesertaCounts] = useState<Record<string, number>>({});
  const [showColDropdown, setShowColDropdown] = useState(false);
  const colDropdownRef = useRef<HTMLDivElement>(null);
  const [visibleTLCols, setVisibleTLCols] = useState<Set<string>>(() => {
    try { const s = localStorage.getItem("tl_vis_cols"); if (s) return new Set(JSON.parse(s)); } catch {}
    return new Set(TL_COLS.map(c => c.key));
  });
  const toggleTLCol = (key: string) => setVisibleTLCols(prev => {
    const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key);
    localStorage.setItem("tl_vis_cols", JSON.stringify([...n])); return n;
  });
  useEffect(() => {
    const h = (e: MouseEvent) => { if (colDropdownRef.current && !colDropdownRef.current.contains(e.target as Node)) setShowColDropdown(false); };
    document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h);
  }, []);

  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(""), 3000); return () => clearTimeout(t); } }, [msg]);
  useEffect(() => { if (errMsg) { const t = setTimeout(() => setErrMsg(""), 4000); return () => clearTimeout(t); } }, [errMsg]);

  const refresh = useCallback(async () => {
    const map = await getAssignmentMap();
    setAMap(map);
    if (isOPD) {
      const keg = await getActiveKegiatanByOPD(opdNama);
      setActiveKeg(keg);
      // Update peserta counts
      const counts: Record<string, number> = {};
      for (const k of keg) counts[k.id] = await getPesertaCount(k.id);
      setPesertaCounts(counts);
    }
  }, [isOPD, opdNama]);

  // Initial data load
  useEffect(() => { refresh(); }, [refresh]);

  // Load riwayat for detail popup
  useEffect(() => {
    if (detailNik) {
      getRiwayatByNIK(detailNik).then(rw => setRiwayatMap(prev => ({ ...prev, [detailNik]: rw })));
    }
  }, [detailNik]);

  // ── Kegiatan name options (for creating new cards) ──────
  const getNameOptions = useCallback((klaster?: number): string[] => {
    if (!isOPD || !opdNama) return [];
    const all = new Set<string>();
    const klasters = klaster ? [klaster] : opdKlasters;
    for (const k of klasters) {
      for (const n of getTindakLanjutByOPD(k, opdNama)) all.add(n);
    }
    for (const c of getCustomKegiatanNames(opdNama)) all.add(c);
    return [...all];
  }, [isOPD, opdNama, opdKlasters]);

  // ── Filtering ───────────────────────────────────────────
  const nrm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  const filtered = useMemo(() => {
    let d = rows;
    const fk = parseInt(fKlaster);
    if (fk > 0) d = d.filter(r => r.klaster === fk);
    if (fKec) d = d.filter(r => nrm(r.kecamatan) === nrm(fKec));
    if (fKel) d = d.filter(r => nrm(r.kelurahan) === nrm(fKel));
    if (fStatus === "belum") d = d.filter(r => !aMap[r.nik]);
    else if (fStatus === "sudah") d = d.filter(r => !!aMap[r.nik]);
    if (search.trim()) { const q = search.trim().toLowerCase(); d = d.filter(r => r.nama.toLowerCase().includes(q) || r.nik.includes(q)); }
    return d;
  }, [rows, fKlaster, fKec, fKel, fStatus, search, aMap]);

  const tp = Math.max(1, Math.ceil(filtered.length / rpp));
  const sortedFiltered = useMemo(() => {
    if (!sortCol) return filtered;
    return [...filtered].sort((a, b) => {
      const aV = a[sortCol].toLowerCase();
      const bV = b[sortCol].toLowerCase();
      return sortDir === "asc" ? aV.localeCompare(bV) : bV.localeCompare(aV);
    });
  }, [filtered, sortCol, sortDir]);
  const paged = useMemo(() => sortedFiltered.slice((page - 1) * rpp, page * rpp), [sortedFiltered, page, rpp]);
  useEffect(() => { setPage(1); }, [fKlaster, fKec, fKel, fStatus, search, rpp]);
  // Reset kelurahan when kecamatan changes
  useEffect(() => { setFKel(""); }, [fKec]);

  // ── Handlers ────────────────────────────────────────────
  const openAssign = (nik: string) => { setModalNik(nik); setModalEdit(false); setSelKegId(""); };
  const openEdit = (nik: string) => { setModalNik(nik); setModalEdit(true); setSelKegId(aMap[nik]?.kegiatanId || ""); };
  const closeModal = () => { setModalNik(null); setSelKegId(""); };

  const handleSave = () => {
    if (!selKegId || !modalNik) return;
    if (modalEdit) { reassignToKegiatan(modalNik, selKegId); setMsg("Berhasil diperbarui!"); }
    else { assignToKegiatan(modalNik, selKegId); setMsg("Berhasil di-assign!"); }
    refresh(); closeModal();
  };
  const handleDelete = (nik: string) => { removeAssignment(nik); refresh(); setDeleteNik(null); setMsg("Tindak lanjut dihapus!"); };
  const handleComplete = async (id: string) => {
    const r = await completeActiveKegiatan(id);
    setMsg(`"${r.kegiatanNama}" selesai! ${r.affected} peserta mendapat riwayat.`);
    await refresh(); setCompleteId(null);
  };
  const handleAddKeg = () => {
    if (!newKegName.trim() || !newKegDate) return;
    const today = new Date().toISOString().split("T")[0];
    if (newKegDate < today) {
      setErrMsg("Tanggal kegiatan tidak boleh di masa lampau. Pilih tanggal hari ini atau yang akan datang.");
      return;
    }
    createActiveKegiatan(newKegName.trim(), newKegDate, opdNama);
    setMsg(`Kegiatan "${newKegName.trim()}" ditambahkan!`);
    setNewKegName(""); setNewKegDate(new Date().toISOString().split("T")[0]);
    setShowNewKeg(false); refresh();
  };
  const handleAddCustomName = () => {
    setCustomNameInput("");
    setShowAddNameModal(true);
  };
  const confirmAddCustomName = () => {
    if (!customNameInput.trim()) return;
    addCustomKegiatanName(opdNama, customNameInput.trim());
    setMsg(`"${customNameInput.trim()}" ditambah ke daftar pilihan!`);
    setCustomNameInput("");
    setShowAddNameModal(false);
  };

  const selRow = rows.find(r => r.nik === modalNik);
  const totalS = rows.filter(r => !!aMap[r.nik]).length;
  const totalB = rows.length - totalS;

  const fmtDate = (d: string) => { try { return new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }); } catch { return d; } };

  const handleExportTL = () => {
    if (filtered.length === 0) {
      setErrMsg("Maaf, tidak ada data yang bisa di ekspor karena data kosong.");
      return;
    }
    import("xlsx").then(XLSX => {
      const exportRows = filtered.map((r, i) => ({
        No: i + 1, "Nama Lengkap": r.nama, NIK: r.nik,
        Kecamatan: r.kecamatan, Kelurahan: r.kelurahan, Klaster: r.klaster,
        Usia: r.usia || "-", "Jenis Kelamin": r.jenisKelamin,
        Pendidikan: r.pendidikan, Agama: r.agama, Telepon: r.phone,
        Status: aMap[r.nik] ? "Sudah" : "Belum",
        OPD: aMap[r.nik]?.opd || "-", Kegiatan: aMap[r.nik]?.kegiatan || "-",
      }));
      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Tindak Lanjut");
      XLSX.writeFile(wb, `Tindak_Lanjut_${new Date().toISOString().slice(0, 10)}.xlsx`);
    });
  };

  const pageNums = (): (number | "...")[] => {
    const p: (number | "...")[] = [];
    if (tp <= 7) { for (let i = 1; i <= tp; i++) p.push(i); return p; }
    p.push(1);
    if (page > 3) p.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(tp - 1, page + 1); i++) p.push(i);
    if (page < tp - 2) p.push("...");
    p.push(tp);
    return p;
  };

  // ── Active kegiatan dropdown options ────────────────────
  const kegDropdownOpts = activeKeg.map(k => ({ value: k.id, label: `${k.nama} — ${fmtDate(k.tanggal)}` }));

  // ══════════════════════════════════════════════════════════
  //  RENDER
  // ══════════════════════════════════════════════════════════
  return (
    <>
      {/* SUCCESS ALERT */}
      <AnimatePresence>
        {msg && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md">
            <div className="backdrop-blur-xl border border-emerald-500/40 shadow-2xl rounded-2xl p-4 flex items-start gap-4 bg-emerald-900/30">
              <div className="p-2 rounded-xl bg-emerald-500/30 border border-white/20 shrink-0"><Check className="w-6 h-6 text-emerald-200" /></div>
              <div className="flex-1"><h3 className="text-white font-bold text-sm mb-1">Berhasil</h3><p className="text-white/80 text-xs">{msg}</p></div>
              <button onClick={() => setMsg("")} className="text-white/40 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ERROR ALERT */}
      <AnimatePresence>
        {errMsg && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[101] w-[90%] max-w-md">
            <div className="backdrop-blur-xl border border-red-500/40 shadow-2xl shadow-red-900/20 rounded-2xl p-4 flex items-start gap-4 bg-red-900/30">
              <div className="p-2 rounded-xl bg-red-500/30 border border-white/20 shrink-0"><AlertCircle className="w-6 h-6 text-red-200" /></div>
              <div className="flex-1"><h3 className="text-white font-bold text-sm mb-1">Ekspor Gagal</h3><p className="text-red-100 text-xs">{errMsg}</p></div>
              <button onClick={() => setErrMsg("")} className="text-white/40 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <h1 className="text-2xl font-bold mb-2 flex items-center gap-3 text-gray-900">
          <div className="p-2 bg-blue-500/20 rounded-lg text-blue-500 border border-blue-500/30"><ClipboardCheck className="w-6 h-6" /></div>
          Tindak Lanjut {isOPD ? `— ${opdNama.split(",")[0]}` : isCamat ? `— Kecamatan ${camatKec.split(' ').map((w:string) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ')}` : "Klaster"}
        </h1>
        <p className="mt-1 text-sm text-gray-600 max-w-2xl">
          {isOPD
            ? `Kelola kegiatan tindak lanjut untuk responden klaster ${opdKlasters.join(" & ")}.`
            : isCamat
            ? "Lihat status tindak lanjut responden di wilayah kecamatan Anda. (Mode hanya-lihat)"
            : "Pantau seluruh tindak lanjut hasil klasterisasi responden berdasarkan OPD terkait."}
        </p>
      </motion.div>

      {/* STATS */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total Responden", val: rows.length, icon: <ClipboardCheck className="w-5 h-5 text-blue-600" />, bgI: "bg-blue-50 border-blue-200" },
          { label: "Sudah Ditindaklanjuti", val: totalS, icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />, bgI: "bg-emerald-50 border-emerald-200" },
          { label: "Belum Ditindaklanjuti", val: totalB, icon: <AlertCircle className="w-5 h-5 text-amber-600" />, bgI: "bg-amber-50 border-amber-200" },
        ].map(s => (
          <div key={s.label} className="bg-white/95 border border-gray-200 shadow-sm rounded-2xl p-5 flex items-center gap-4 hover:shadow-md transition-all">
            <div className={`p-3 rounded-xl border ${s.bgI}`}>{s.icon}</div>
            <div><p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{s.label}</p><p className="text-2xl font-bold text-gray-900">{s.val}</p></div>
          </div>
        ))}
      </motion.div>

      {/* KEGIATAN CARDS (OPD only — hidden for camat) */}
      {isOPD && !isCamat && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mb-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider mb-3 flex items-center gap-2 text-gray-600"><Sparkles className="w-4 h-4" /> Kegiatan Aktif</h2>
          <div className="flex flex-wrap gap-3">
            {activeKeg.map(k => (
              <div key={k.id} className="bg-white/95 border border-gray-200 shadow-sm rounded-xl px-4 py-3 flex items-center gap-3 hover:shadow-md transition-all group min-w-[200px]">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{k.nama}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1"><CalendarDays className="w-3 h-3" /> {fmtDate(k.tanggal)} · {pesertaCounts[k.id] ?? 0} peserta</p>
                </div>
                <button onClick={() => setCompleteId(k.id)}
                  className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-all opacity-0 group-hover:opacity-100">Selesai</button>
              </div>
            ))}
            {/* Add Kegiatan */}
            {!showNewKeg ? (
              <button onClick={() => setShowNewKeg(true)} className="border-2 border-dashed border-gray-300 rounded-xl px-4 py-3 flex items-center gap-2 text-gray-400 hover:text-blue-500 hover:border-blue-400 transition-all">
                <Plus className="w-4 h-4" /><span className="text-sm font-medium">Tambah Kegiatan</span>
              </button>
            ) : (
              <div className="bg-white border border-blue-200 shadow-md rounded-xl p-4 min-w-[280px] space-y-2">
                <div className="flex items-center gap-2">
                  <select value={newKegName} onChange={e => setNewKegName(e.target.value)}
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-blue-500/50">
                    <option value="">Pilih kegiatan...</option>
                    {getNameOptions().map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <button onClick={handleAddCustomName} className="p-2 rounded-lg bg-gray-100 text-gray-500 hover:bg-blue-100 hover:text-blue-600 transition-colors" title="Tambah nama baru"><Plus className="w-3.5 h-3.5" /></button>
                  {getCustomKegiatanNames(opdNama).length > 0 && (
                    <button onClick={() => setShowManageNamesModal(true)} className="p-2 rounded-lg bg-gray-100 text-gray-500 hover:bg-amber-100 hover:text-amber-600 transition-colors" title="Kelola nama kegiatan">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </button>
                  )}
                </div>
                 <input type="date" value={newKegDate} onChange={e => setNewKegDate(e.target.value)}
                   min={new Date().toISOString().split("T")[0]}
                   className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-blue-500/50" />
                <div className="flex gap-2">
                  <button onClick={handleAddKeg} disabled={!newKegName} className="flex-1 px-3 py-2 rounded-lg text-sm font-semibold bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-40 transition-all"><Check className="w-3.5 h-3.5 inline mr-1" />Simpan</button>
                  <button onClick={() => { setShowNewKeg(false); setNewKegName(""); }} className="px-3 py-2 rounded-lg text-sm bg-gray-100 text-gray-500 hover:bg-gray-200 transition-all">Batal</button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* FILTERS */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        {/* Status tabs + Export/Columns on right */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="shadow-sm backdrop-blur-xl rounded-xl p-1.5 flex items-center gap-1 border bg-white/80 border-gray-200">
            <Layers className="w-4 h-4 mx-2 text-gray-500" />
            {(["all", "belum", "sudah"] as FilterStatus[]).map(v => (
              <button key={v} onClick={() => setFStatus(v)}
                className={`relative px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-all duration-300 ${fStatus === v ? "text-blue-600" : "text-gray-500 hover:text-blue-600"}`}>
                {fStatus === v && <motion.div layoutId="tl-status" initial={false} className="absolute inset-0 rounded-lg bg-blue-500/15 border border-blue-500/20 shadow-sm backdrop-blur-md" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
                <span className="relative z-10">{{ all: "Semua", belum: "Belum", sudah: "Sudah" }[v]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {!isCamat && (
              <button onClick={handleExportTL}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shadow-sm border transition-all bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-700 hover:shadow-lg hover:shadow-emerald-500/20">
                <Download className="w-3.5 h-3.5" /> Export Excel
              </button>
            )}
            <div className="relative" ref={colDropdownRef}>
              <button onClick={() => setShowColDropdown(!showColDropdown)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shadow-sm backdrop-blur-md border transition-all bg-white/80 border-gray-200 text-gray-600 hover:border-gray-400">
                <SlidersHorizontal className="w-3.5 h-3.5" /> Columns
              </button>
              <AnimatePresence>
                {showColDropdown && (
                  <motion.div initial={{ opacity: 0, y: -5, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -5, scale: 0.95 }} transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-44 shadow-2xl rounded-2xl z-50 py-1.5 overflow-hidden bg-white/70 backdrop-blur-2xl border border-white/60 shadow-gray-200/60">
                    <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border-b mb-0.5 text-gray-500 border-gray-200/60">Toggle Columns</p>
                    <div className="max-h-48 overflow-y-auto">
                      {TL_COLS.map(col => (
                        <button key={col.key} onClick={() => toggleTLCol(col.key)}
                          className="w-full text-left px-3 py-2 text-xs transition-colors flex items-center gap-2.5 hover:bg-white/80">
                          <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all flex-shrink-0 ${visibleTLCols.has(col.key) ? "bg-blue-500/80 border-blue-500/50 shadow-sm" : "border-gray-300 bg-white/60"}`}>
                            {visibleTLCols.has(col.key) && <Check className="w-2.5 h-2.5 text-white" />}
                          </div>
                          <span className={`${visibleTLCols.has(col.key) ? "text-gray-800" : "text-gray-400"} text-[12px]`}>{col.label}</span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        {/* Search + Glass Dropdowns */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="relative w-full sm:max-w-xs group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
            <input type="text" placeholder="Cari Nama atau NIK..." value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 shadow-sm backdrop-blur-md border border-gray-200 bg-white/80 rounded-xl focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all outline-none text-gray-900 placeholder:text-gray-500 hover:border-gray-400" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <GlassDropdown value={fKlaster} onChange={setFKlaster} placeholder="Semua Klaster"
              options={[{ value: "0", label: "Semua Klaster" }, ...uKlaster.map(k => ({ value: String(k), label: `Klaster ${k}` }))]} />
            <GlassDropdown value={fKec} onChange={v => { setFKec(v); }} placeholder="Semua Kecamatan" icon={<MapPin className="w-4 h-4 text-gray-400 shrink-0" />}
              options={[{ value: "", label: "Semua Kecamatan" }, ...uKec.map(k => ({ value: k, label: k }))]} />
            <GlassDropdown value={fKel} onChange={setFKel} placeholder="Semua Kelurahan"
              options={[{ value: "", label: "Semua Kelurahan" }, ...uKel.map(k => ({ value: k, label: k }))]}
              disabled={!fKec} />
            <span className="text-sm font-medium text-gray-600 whitespace-nowrap">{filtered.length} data</span>
          </div>
        </div>
        {/* Active chips */}
        {(parseInt(fKlaster) > 0 || fKec || fKel || search.trim()) && (
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {parseInt(fKlaster) > 0 && <Chip label={`Klaster ${fKlaster}`} color={KC[parseInt(fKlaster)]} onClear={() => setFKlaster("0")} />}
            {fKec && <Chip label={fKec} onClear={() => setFKec("")} />}
            {fKel && <Chip label={fKel} onClear={() => setFKel("")} />}
            {search.trim() && <Chip label={`"${search}"`} onClear={() => setSearch("")} />}
            <button onClick={() => { setFKlaster("0"); setFKec(""); setFKel(""); setFStatus("all"); setSearch(""); }} className="text-xs text-red-500 hover:text-red-700 font-medium ml-2">Reset</button>
          </div>
        )}
      </motion.div>

      {/* TABLE */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="shadow-sm backdrop-blur-xl rounded-2xl border overflow-hidden bg-white/95 border-gray-300">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-gray-300 text-gray-700 bg-gray-100/50 font-semibold text-[13px]">
              <tr>
                <th className="px-5 py-3.5 w-12">No</th>
                <th className="px-5 py-3.5">
                  <button onClick={() => handleSort("nama")} className="flex items-center gap-1.5 hover:text-blue-500 transition-colors group text-[13px] font-bold text-inherit">
                    Nama Lengkap
                    <span className="inline-flex flex-col ml-0.5">
                      <ChevronUp className={`w-2.5 h-2.5 -mb-0.5 ${sortCol === "nama" && sortDir === "asc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"}`} />
                      <ChevronDown className={`w-2.5 h-2.5 ${sortCol === "nama" && sortDir === "desc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"}`} />
                    </span>
                  </button>
                </th>
                {visibleTLCols.has("nik") && <th className="px-5 py-3.5">
                  <button onClick={() => handleSort("nik")} className="flex items-center gap-1.5 hover:text-blue-500 transition-colors group text-[13px] font-bold text-inherit">
                    NIK
                    <span className="inline-flex flex-col ml-0.5">
                      <ChevronUp className={`w-2.5 h-2.5 -mb-0.5 ${sortCol === "nik" && sortDir === "asc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"}`} />
                      <ChevronDown className={`w-2.5 h-2.5 ${sortCol === "nik" && sortDir === "desc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"}`} />
                    </span>
                  </button>
                </th>}
                {visibleTLCols.has("kecamatan") && <th className="px-5 py-3.5">Kecamatan</th>}
                {visibleTLCols.has("kelurahan") && <th className="px-5 py-3.5">Kelurahan</th>}
                {visibleTLCols.has("klaster") && <th className="px-5 py-3.5 w-24">Klaster</th>}
                {visibleTLCols.has("usia") && <th className="px-5 py-3.5">Usia</th>}
                {visibleTLCols.has("jenisKelamin") && <th className="px-5 py-3.5">Jenis Kelamin</th>}
                {visibleTLCols.has("pendidikan") && <th className="px-5 py-3.5">Pendidikan</th>}
                {visibleTLCols.has("agama") && <th className="px-5 py-3.5">Agama</th>}
                {visibleTLCols.has("phone") && <th className="px-5 py-3.5">No. Telepon</th>}
                <th className="px-5 py-3.5">Status Tindak Lanjut</th>
                {isOPD && !isCamat && <th className="px-5 py-3.5 w-28 text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paged.length === 0 ? (
                <tr><td colSpan={isOPD && !isCamat ? 8 : 7} className="text-center py-16">
                  <div className="flex flex-col items-center gap-3"><FileText className="w-12 h-12 text-gray-300" /><p className="text-gray-500 font-medium">Tidak ada data</p></div>
                </td></tr>
              ) : paged.map((r, i) => {
                const a = aMap[r.nik];
                const rw = riwayatMap[r.nik] || [];
                const kc = KC[r.klaster] || KC[1];
                const locked = isOPD && a && a.opd !== opdNama;
                const own = isOPD && a && a.opd === opdNama;
                return (
                  <tr key={r.nik} className="hover:bg-gray-100/50 transition-colors">
                    <td className="px-5 py-3.5 text-gray-500 font-mono text-xs">{(page - 1) * rpp + i + 1}</td>
                    <td className="px-5 py-3.5"><span className="font-semibold text-gray-800 capitalize">{r.nama.toLowerCase()}</span></td>
                    {visibleTLCols.has("nik") && <td className="px-5 py-3.5"><span className="font-mono text-xs bg-gray-50 text-gray-600 border border-gray-200 px-2 py-1 rounded-md shadow-sm">{r.nik}</span></td>}
                    {visibleTLCols.has("kecamatan") && <td className="px-5 py-3.5"><div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-gray-400" /><span className="text-gray-600 text-xs">{r.kecamatan}</span></div></td>}
                    {visibleTLCols.has("kelurahan") && <td className="px-5 py-3.5 text-gray-600 text-xs">{r.kelurahan}</td>}
                    {visibleTLCols.has("klaster") && <td className="px-5 py-3.5"><span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${kc.bg} ${kc.text} ${kc.border} border`}><span className={`w-1.5 h-1.5 rounded-full ${kc.dot}`} />{r.klaster}</span></td>}
                    {visibleTLCols.has("usia") && <td className="px-5 py-3.5 text-gray-600 text-xs">{r.usia ? `${r.usia} thn` : "-"}</td>}
                    {visibleTLCols.has("jenisKelamin") && <td className="px-5 py-3.5 text-gray-600 text-xs">{r.jenisKelamin}</td>}
                    {visibleTLCols.has("pendidikan") && <td className="px-5 py-3.5 text-gray-600 text-xs">{r.pendidikan}</td>}
                    {visibleTLCols.has("agama") && <td className="px-5 py-3.5 text-gray-600 text-xs">{r.agama}</td>}
                    {visibleTLCols.has("phone") && <td className="px-5 py-3.5 text-gray-600 text-xs">{r.phone}</td>}
                    <td className="px-5 py-3.5">
                      <button onClick={() => setDetailNik(r.nik)} className="text-left w-full group">
                        {a ? (
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 group-hover:bg-blue-100 transition-colors"><Building2 className="w-3 h-3" />{a.opd.split(",")[0]}</div>
                            <div className="flex items-center gap-1.5 text-xs"><Tag className="w-3 h-3 text-emerald-500" /><span className="font-medium text-gray-700 group-hover:text-blue-600 transition-colors">{a.kegiatan}</span></div>
                            <div className="flex items-center gap-1 text-[10px] text-gray-400"><CalendarDays className="w-3 h-3" />{fmtDate(a.tanggal)}</div>
                          </div>
                        ) : rw.length > 0 ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-50 text-gray-600 border border-gray-200 group-hover:bg-gray-100 transition-colors">
                            <History className="w-3 h-3 text-gray-400" />{rw.length} riwayat — klik untuk detail
                          </div>
                        ) : <span className="text-gray-400 text-xs italic">— Belum ada —</span>}
                      </button>
                    </td>
                    {isOPD && !isCamat && (
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-1.5">
                          {locked ? <span className="text-[10px] text-gray-400 italic">Diklaim OPD lain</span>
                            : own ? (<>
                              <button onClick={() => openEdit(r.nik)} className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 border border-amber-200 transition-all"><Pencil className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setDeleteNik(r.nik)} className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                            </>)
                            : !a ? <button onClick={() => openAssign(r.nik)} className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 transition-all"><Plus className="w-3.5 h-3.5" /></button> : null}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* PAGINATION */}
        {filtered.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between px-5 py-4 border-t border-gray-300 bg-gray-50/50 gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-600">Rows</span>
              <GlassDropdown value={String(rpp)} onChange={v => setRpp(Number(v))} placeholder="15"
                options={ROWS_OPTIONS.map(n => ({ value: String(n), label: String(n) }))} />
              <span className="text-xs text-gray-500">{(page - 1) * rpp + 1}–{Math.min(page * rpp, filtered.length)} dari {filtered.length}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-2 text-sm font-medium rounded-lg border shadow-sm transition-all disabled:opacity-30 bg-white border-gray-300 text-gray-800 hover:bg-gray-50">Previous</button>
              <div className="hidden sm:flex items-center gap-1">
                {pageNums().map((n, i) => n === "..." ? <span key={`d${i}`} className="w-9 h-9 flex items-center justify-center text-gray-500">…</span>
                  : <button key={n} onClick={() => setPage(n as number)} className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-bold transition-all ${page === n ? "bg-blue-600 text-white shadow-lg shadow-blue-500/25" : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"}`}>{n}</button>)}
              </div>
              <button onClick={() => setPage(p => Math.min(tp, p + 1))} disabled={page === tp} className="px-3 py-2 text-sm font-medium rounded-lg border shadow-sm transition-all disabled:opacity-30 bg-white border-gray-300 text-gray-800 hover:bg-gray-50">Next</button>
            </div>
          </div>
        )}
      </motion.div>

      {/* ASSIGN/EDIT MODAL */}
      <AnimatePresence>
        {modalNik && selRow && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} />
            <motion.div initial={{ scale: 0.8, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className="relative w-full max-w-lg bg-white/5 backdrop-blur-md border border-white/20 shadow-2xl rounded-3xl p-6 sm:p-8 overflow-hidden z-10">
              <div className="absolute inset-x-0 -top-20 h-40 bg-white/10 rounded-full blur-3xl pointer-events-none" />
              <div className="mx-auto w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mb-5 border border-blue-500/30 shadow-inner">
                {modalEdit ? <Pencil className="w-8 h-8 text-blue-200" /> : <Plus className="w-8 h-8 text-blue-200" />}
              </div>
              <h2 className="text-xl font-bold text-white mb-1 text-center">{modalEdit ? "Edit Kegiatan" : "Assign Kegiatan"}</h2>
              <p className="text-sm text-blue-100/80 mb-6 text-center">Pilih kegiatan aktif untuk responden ini.</p>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6 relative z-10 grid grid-cols-2 gap-3">
                <div><p className="text-[10px] uppercase font-semibold text-blue-200/60 tracking-wider mb-0.5">Nama</p><p className="text-sm font-semibold text-white capitalize">{selRow.nama.toLowerCase()}</p></div>
                <div><p className="text-[10px] uppercase font-semibold text-blue-200/60 tracking-wider mb-0.5">NIK</p><p className="text-sm font-mono text-white/80">{selRow.nik}</p></div>
                <div><p className="text-[10px] uppercase font-semibold text-blue-200/60 tracking-wider mb-0.5">Klaster</p><p className="text-sm font-bold text-white">{selRow.klaster}</p></div>
                <div><p className="text-[10px] uppercase font-semibold text-blue-200/60 tracking-wider mb-0.5">Kecamatan</p><p className="text-sm text-white/80">{selRow.kecamatan}</p></div>
              </div>
              <div className="space-y-4 relative z-10">
                <div>
                  <label className="text-xs font-semibold text-blue-100 ml-1 flex items-center gap-1.5 mb-1.5"><Tag className="w-3.5 h-3.5" /> Kegiatan</label>
                  <select value={selKegId} onChange={e => setSelKegId(e.target.value)}
                    className="w-full bg-black/20 border border-white/10 text-white rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-sm appearance-none cursor-pointer backdrop-blur-md">
                    <option value="" className="bg-gray-900">— Pilih Kegiatan —</option>
                    {kegDropdownOpts.map(o => <option key={o.value} value={o.value} className="bg-gray-900">{o.label}</option>)}
                  </select>
                  {kegDropdownOpts.length === 0 && <p className="text-xs text-amber-300/80 mt-1">⚠ Belum ada kegiatan aktif. Buat dulu di card di atas.</p>}
                </div>
                <div className="flex items-center gap-3 pt-4 border-t border-white/10 mt-6">
                  <button onClick={closeModal} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-sm">Batal</button>
                  <button onClick={handleSave} disabled={!selKegId} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/30 border border-blue-400/50 transition-all text-sm disabled:opacity-40">{modalEdit ? "Perbarui" : "Simpan"}</button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRM */}
      <AnimatePresence>
        {deleteNik && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteNik(null)} />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl p-6 text-center z-10">
              <div className="mx-auto w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mb-4 border border-red-500/30"><Trash2 className="w-7 h-7 text-red-300" /></div>
              <h3 className="text-lg font-bold text-white mb-2">Hapus Tindak Lanjut?</h3>
              <p className="text-[13px] text-blue-100/80 mb-6">Responden bisa di-assign ulang.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteNik(null)} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white/80 bg-white/5 hover:bg-white/10 border border-white/10 text-sm">Batal</button>
                <button onClick={() => handleDelete(deleteNik)} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white bg-red-600 hover:bg-red-500 shadow-lg shadow-red-500/30 border border-red-400/50 text-sm">Ya, Hapus</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* COMPLETE KEGIATAN CONFIRM */}
      <AnimatePresence>
        {completeId && (() => { const ck = activeKeg.find(k => k.id === completeId); if (!ck) return null; return (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setCompleteId(null)} />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm bg-white/10 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl p-6 text-center z-10">
              <div className="mx-auto w-14 h-14 bg-emerald-500/20 rounded-full flex items-center justify-center mb-4 border border-emerald-500/30"><CheckCircle2 className="w-7 h-7 text-emerald-300" /></div>
              <h3 className="text-lg font-bold text-white mb-2">Selesaikan Kegiatan?</h3>
              <p className="text-[13px] text-white mb-1 font-semibold">"{ck.nama}"</p>
              <p className="text-[13px] text-blue-100/80 mb-6">{pesertaCounts[ck.id] ?? 0} peserta akan mendapat label <strong className="text-emerald-300">riwayat</strong>. Kegiatan hilang dari dropdown.</p>
              <div className="flex gap-3">
                <button onClick={() => setCompleteId(null)} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white/80 bg-white/5 hover:bg-white/10 border border-white/10 text-sm">Batal</button>
                <button onClick={() => handleComplete(completeId)} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-500/30 border border-emerald-400/50 text-sm">Ya, Selesaikan</button>
              </div>
            </motion.div>
          </div>
        ); })()}
      </AnimatePresence>

      {/* ── DETAIL POPUP ── */}
      <AnimatePresence>
        {detailNik && (() => {
          const dr = rows.find(r => r.nik === detailNik);
          const da = aMap[detailNik];
          const drw = riwayatMap[detailNik] || [];
          if (!dr) return null;
          return (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/60" onClick={() => setDetailNik(null)} />
              <motion.div initial={{ scale: 0.9, y: 20, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="relative w-full max-w-md bg-black/30 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl overflow-hidden z-10">
                <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0"><History className="w-5 h-5 text-blue-300" /></div>
                    <div>
                      <h3 className="text-sm font-bold text-white capitalize">{dr.nama.toLowerCase()}</h3>
                      <p className="text-[11px] text-white/50 font-mono">{dr.nik}</p>
                    </div>
                  </div>
                  <button onClick={() => setDetailNik(null)} className="text-white/40 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"><X className="w-5 h-5" /></button>
                </div>
                <div className="px-6 py-5 max-h-[60vh] overflow-y-auto space-y-5" style={{ scrollbarWidth: "thin" }}>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300 mb-2">Tindak Lanjut Aktif</p>
                    {da ? (
                      <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 space-y-2">
                        <div className="flex items-start gap-2"><Building2 className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" /><span className="text-sm font-semibold text-white">{da.opd}</span></div>
                        <div className="flex items-start gap-2"><Tag className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" /><span className="text-sm text-white/90">{da.kegiatan}</span></div>
                        <div className="flex items-center gap-2"><CalendarDays className="w-4 h-4 text-orange-300 shrink-0" /><span className="text-xs text-white/70">{fmtDate(da.tanggal)}</span></div>
                      </div>
                    ) : <p className="text-xs text-white/40 italic">Belum ada kegiatan aktif</p>}
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-2">Riwayat Kegiatan ({drw.length})</p>
                    {drw.length === 0 ? (
                      <p className="text-xs text-white/40 italic">Belum ada riwayat</p>
                    ) : (
                      <div className="space-y-2">
                        {[...drw].reverse().map((h, j) => (
                          <div key={j} className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-1.5">
                            <div className="flex items-start gap-2"><Building2 className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" /><span className="text-xs font-semibold text-white/80">{h.opd}</span></div>
                            <div className="flex items-start gap-2"><Tag className="w-3.5 h-3.5 text-emerald-400/70 shrink-0 mt-0.5" /><span className="text-xs text-white/70">{h.kegiatan}</span></div>
                            <div className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-gray-500 shrink-0" /><span className="text-[11px] text-white/50">{fmtDate(h.tanggal)}</span></div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* ── KELOLA NAMA KEGIATAN MODAL ── */}
      <AnimatePresence>
        {showManageNamesModal && (() => {
          const customNames = getCustomKegiatanNames(opdNama);
          const saveEdit = (old: string) => {
            if (!editNameInput.trim() || editNameInput.trim() === old) { setEditingName(null); return; }
            editCustomKegiatanName(opdNama, old, editNameInput.trim());
            setMsg(`"${old}" diubah menjadi "${editNameInput.trim()}"`);
            setEditingName(null);
            refresh();
          };
          const doDelete = (name: string) => {
            removeCustomKegiatanName(opdNama, name);
            setMsg(`"${name}" dihapus dari daftar`);
            refresh();
          };
          return (
            <div className="fixed inset-0 z-[125] flex items-center justify-center p-4">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/60" onClick={() => { setShowManageNamesModal(false); setEditingName(null); }} />
              <motion.div initial={{ scale: 0.9, y: 20, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="relative w-full max-w-sm bg-black/30 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl overflow-hidden z-10">
                <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5 text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">Kelola Nama Kegiatan</h3>
                      <p className="text-xs text-white/50">{customNames.length} nama tersimpan untuk OPD ini</p>
                    </div>
                  </div>
                  <button onClick={() => { setShowManageNamesModal(false); setEditingName(null); }} className="text-white/40 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"><X className="w-5 h-5" /></button>
                </div>
                <div className="px-6 py-5 max-h-[60vh] overflow-y-auto space-y-2" style={{ scrollbarWidth: "thin" }}>
                  {customNames.length === 0 ? (
                    <p className="text-xs text-white/40 italic text-center py-4">Belum ada nama kegiatan custom</p>
                  ) : customNames.map((name, i) => (
                    <div key={i} className="bg-white/5 border border-white/10 rounded-xl p-3">
                      {editingName === name ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editNameInput}
                            onChange={e => setEditNameInput(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") saveEdit(name); if (e.key === "Escape") setEditingName(null); }}
                            className="flex-1 bg-black/20 border border-white/10 text-white text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                            autoFocus
                          />
                          <button onClick={() => saveEdit(name)} className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"><Check className="w-3.5 h-3.5" /></button>
                          <button onClick={() => setEditingName(null)} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/60 transition-colors"><X className="w-3.5 h-3.5" /></button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="flex-1 text-xs text-white/80 font-medium">{name}</span>
                          <button onClick={() => { setEditingName(name); setEditNameInput(name); }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-blue-500/20 text-white/40 hover:text-blue-300 transition-colors" title="Edit">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                          </button>
                          <button onClick={() => doDelete(name)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-300 transition-colors" title="Hapus">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* ── ADD CUSTOM KEGIATAN NAME MODAL ── */}
      <AnimatePresence>
        {showAddNameModal && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60" onClick={() => setShowAddNameModal(false)} />
            <motion.div initial={{ scale: 0.9, y: 20, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className="relative w-full max-w-sm bg-black/30 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl p-6 z-10">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0"><Plus className="w-5 h-5 text-blue-300" /></div>
                <div>
                  <h3 className="text-sm font-bold text-white">Tambah Nama Kegiatan</h3>
                  <p className="text-xs text-white/50">Nama akan tersimpan di daftar pilihan OPD ini</p>
                </div>
              </div>
              <input
                type="text"
                value={customNameInput}
                onChange={e => setCustomNameInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && confirmAddCustomName()}
                placeholder="Nama kegiatan baru..."
                className="w-full bg-black/20 border border-white/10 text-white placeholder:text-white/40 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 mb-5"
                autoFocus
              />
              <div className="flex gap-3">
                <button onClick={() => setShowAddNameModal(false)} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white/70 bg-white/5 hover:bg-white/10 border border-white/10 text-sm">Batal</button>
                <button onClick={confirmAddCustomName} disabled={!customNameInput.trim()} className="flex-1 px-4 py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/30 border border-blue-400/50 text-sm disabled:opacity-40">Tambahkan</button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ── Small helper component ── */
function Chip({ label, color, onClear }: { label: string; color?: { bg: string; text: string; border: string; dot?: string }; onClear: () => void }) {
  const bg = color?.bg || "bg-gray-100";
  const txt = color?.text || "text-gray-700";
  const brd = color?.border || "border-gray-200";
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${bg} ${txt} ${brd} border`}>
      {color?.dot && <span className={`w-1.5 h-1.5 rounded-full ${color.dot}`} />}
      {label}
      <button onClick={onClear} className="ml-0.5 hover:opacity-70"><X className="w-3 h-3" /></button>
    </span>
  );
}
