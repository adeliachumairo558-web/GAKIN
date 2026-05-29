import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Search, Database, Users, ChevronDown, ChevronUp, CheckCircle, SlidersHorizontal, Filter, Check, MapPin, RotateCcw, AlertTriangle, X, Download } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router";
import { getUsers, getKuesionerResult, isCamatRole, getCurrentKecamatan, deleteAllKuesionerResults } from "../../../../services/StorageService";
import { calcFullScore } from "../../../../services/ScoringService";
import type { UserRecord } from "../../../../services/StorageService";
import { getKecamatanByKota, getKelurahanByKecamatan } from "../../../../data/wilayahData";
import { exportFilteredHasilToExcel } from "../../../../services/ExportService";

function toTitleCase(str: string): string {
  if (!str) return str;
  return str.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

/** Cari nama resmi wilayah (dari wilayahData) untuk nilai yang tersimpan.
 *  Matching dilakukan dengan strip spasi + lowercase, jadi "ASEM ROWO" → "Asemrowo" */
function normalizeWilayah(value: string, list: string[]): string {
  if (!value || value === "-") return value;
  const key = value.trim().toLowerCase().replace(/\s+/g, "");
  const match = list.find(item => item.toLowerCase().replace(/\s+/g, "") === key);
  return match ?? toTitleCase(value);
}

interface DataItem {
  id: string;
  nik: string;
  nama: string;
  kecamatan: string;
  kelurahan: string;
  alamatKtp: string;
  type: "GAKIN" | "Non-GAKIN";
  usia: number;
  jenisKelamin: string;
  phone: string;
  pendidikan: string;
  agama: string;
  bidangUsaha: string;
  klaster: number | null;
  scores: { grit: number; tipi: number; kewira: number } | null;
}

function calcUsia(tanggalLahir: string): number {
  if (!tanggalLahir) return 0;
  const bday = new Date(tanggalLahir);
  const today = new Date();
  let age = today.getFullYear() - bday.getFullYear();
  const m = today.getMonth() - bday.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < bday.getDate())) age--;
  return age;
}

const SURABAYA_KECAMATANS = getKecamatanByKota("Kota Surabaya", "Jawa Timur");

async function buildDataItems(): Promise<DataItem[]> {
  const users = await getUsers();
  const items: DataItem[] = [];
  for (const u of users) {
    // Normalisasi kecamatan ke nama resmi wilayah
    const kecRaw = u.kecamatanKtp || "-";
    const kecList = SURABAYA_KECAMATANS;
    const kecamatan = normalizeWilayah(kecRaw, kecList);
    // Normalisasi kelurahan berdasarkan kecamatan yang sudah dinormalisasi
    const kelRaw = u.kelurahanKtp || "-";
    const kelList = kecamatan !== "-"
      ? getKelurahanByKecamatan(kecamatan, "Kota Surabaya", "Jawa Timur")
      : [];
    const kelurahan = normalizeWilayah(kelRaw, kelList);

    const result = await getKuesionerResult(u.nik);
    if (!result) {
      items.push({
        id: u.nik, nik: u.nik, nama: u.fullName,
        kecamatan, kelurahan,
        alamatKtp: u.alamatKtp || "-",
        type: (u.gakinStatus as "GAKIN" | "Non-GAKIN") || "Non-GAKIN",
        usia: calcUsia(u.tanggalLahir), jenisKelamin: u.jenisKelamin || "-",
        phone: u.phone || "-", pendidikan: u.pendidikan || "-",
        agama: u.agama || "-", bidangUsaha: u.bidangUsaha || "-",
        klaster: null, scores: null,
      });
    } else {
      const full = calcFullScore(result.data);
      const gritPct  = Math.round((full.gritScore / 60) * 100);
      const kwuPct   = Math.round((full.kwuScore  / 60) * 100);
      const tipiAvg  = Object.values(full.tipiAspects).reduce((a, b) => a + b, 0) / 5;
      const tipiPct  = Math.round((tipiAvg / 14) * 100);
      items.push({
        id: u.nik, nik: u.nik, nama: u.fullName,
        kecamatan, kelurahan,
        alamatKtp: u.alamatKtp || "-",
        type: (u.gakinStatus as "GAKIN" | "Non-GAKIN") || "Non-GAKIN",
        usia: calcUsia(u.tanggalLahir), jenisKelamin: u.jenisKelamin || "-",
        phone: u.phone || "-", pendidikan: u.pendidikan || "-",
        agama: u.agama || "-", bidangUsaha: u.bidangUsaha || "-",
        klaster: full.kluster,
        scores: { grit: gritPct, tipi: tipiPct, kewira: kwuPct },
      });
    }
  }
  return items;
}

async function resetAllRespondents() {
  await deleteAllKuesionerResults();
}

type FilterKlasterTab = "Keseluruhan" | "Klaster 1" | "Klaster 2" | "Klaster 3" | "Klaster 4";

const KLASTER_OPTIONS: { key: FilterKlasterTab; label: string; klasterVal: number | null }[] = [
  { key: "Keseluruhan", label: "Keseluruhan", klasterVal: null },
  { key: "Klaster 1", label: "Klaster 1", klasterVal: 1 },
  { key: "Klaster 2", label: "Klaster 2", klasterVal: 2 },
  { key: "Klaster 3", label: "Klaster 3", klasterVal: 3 },
  { key: "Klaster 4", label: "Klaster 4", klasterVal: 4 },
];

const ROWS_OPTIONS = [10, 25, 50];

type ColumnKey = "nama" | "nik" | "kecamatan" | "kelurahan" | "alamatKtp" | "type" | "usia" | "jenisKelamin" | "phone" | "pendidikan" | "agama" | "bidangUsaha" | "klaster";
const ALL_COLUMNS: { key: ColumnKey; label: string; sortable?: boolean }[] = [
  { key: "nama",        label: "Nama Lengkap",  sortable: true },
  { key: "nik",         label: "NIK",            sortable: true },
  { key: "kecamatan",   label: "Kecamatan" },
  { key: "kelurahan",   label: "Kelurahan" },
  { key: "type",        label: "Tipe Data" },
  { key: "klaster",     label: "Skor Klaster" },
  { key: "usia",        label: "Usia" },
  { key: "jenisKelamin",label: "Jenis Kelamin" },
  { key: "phone",       label: "No. Telepon" },
  { key: "pendidikan",  label: "Pendidikan" },
  { key: "agama",       label: "Agama" },
  { key: "bidangUsaha", label: "Bidang Usaha" },
  { key: "alamatKtp",   label: "Alamat KTP" },
];

const DEFAULT_VISIBLE = new Set<ColumnKey>(["nama", "nik", "kecamatan", "kelurahan", "type", "klaster"]);


export default function Respondent() {
  const navigate = useNavigate();  
  const [searchTerm, setSearchTerm] = useState("");
  const [activeKlasterTab, setActiveKlasterTab] = useState<FilterKlasterTab>("Keseluruhan");
  const [showResetAllModal, setShowResetAllModal] = useState(false);
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [isAlertExiting, setIsAlertExiting] = useState(false);
  const [alertMsg, setAlertMsg] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [showErrorAlert, setShowErrorAlert] = useState(false);
  const [errorAlertMessage, setErrorAlertMessage] = useState("");
  const [isErrorAlertExiting, setIsErrorAlertExiting] = useState(false);

  const triggerErrorAlert = (msg: string) => {
    setErrorAlertMessage(msg);
    setShowErrorAlert(true);
    setIsErrorAlertExiting(false);
    setTimeout(() => setIsErrorAlertExiting(true), 3500);
    setTimeout(() => { setShowErrorAlert(false); setIsErrorAlertExiting(false); }, 4000);
  };
  
  const isCamat = isCamatRole();
  const camatKec = getCurrentKecamatan().trim().toUpperCase();

  // ── Kecamatan / Kelurahan filter (cascading) ──
  const [kecFilter, setKecFilter] = useState("");
  const [kelFilter, setKelFilter] = useState("");
  const [showKecDropdown, setShowKecDropdown] = useState(false);
  const [showKelDropdown, setShowKelDropdown] = useState(false);
  const kecBtnRef = useRef<HTMLButtonElement>(null);
  const kelBtnRef = useRef<HTMLButtonElement>(null);
  const kecDropdownRef = useRef<HTMLDivElement>(null);
  const kelDropdownRef = useRef<HTMLDivElement>(null);

  const availableKelurahans = kecFilter
    ? getKelurahanByKecamatan(kecFilter, "Kota Surabaya", "Jawa Timur")
    : [];

  const handleKelFilterSelect = (kel: string) => {
    setKelFilter(kel);
    setShowKelDropdown(false);
    setCurrentPage(1);
    if (!kecFilter && kel) {
      for (const kec of SURABAYA_KECAMATANS) {
        const kels = getKelurahanByKecamatan(kec, "Kota Surabaya", "Jawa Timur");
        if (kels.map(k => k.toLowerCase()).includes(kel.toLowerCase())) {
          setKecFilter(kec);
          break;
        }
      }
    }
  };

  const getDropdownPos = (ref: React.RefObject<HTMLButtonElement | null>) => {
    if (!ref.current) return { top: 0, left: 0 };
    const rect = ref.current.getBoundingClientRect();
    return { top: rect.bottom + 8, left: rect.left };
  };

  const [allItems, setAllItems] = useState<DataItem[]>([]);

  useEffect(() => {
    const load = async () => {
      let items = await buildDataItems();
      // Camat: restrict to their own kecamatan
      if (isCamat && camatKec) {
        items = items.filter(item => item.kecamatan.trim().toUpperCase() === camatKec);
      }
      setAllItems(items);
    };
    load();
  }, [isCamat, camatKec, refreshKey]);
  
  const [sortCol, setSortCol] = useState<ColumnKey | "">("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [visibleColsSet, setVisibleColsSet] = useState<Set<ColumnKey>>(() => {
    try {
      const saved = localStorage.getItem("viz_cols_respondent");
      if (saved) {
        const arr = JSON.parse(saved) as ColumnKey[];
        const valid = arr.filter(k => ALL_COLUMNS.some(c => c.key === k));
        if (valid.length > 0) return new Set<ColumnKey>(valid);
      }
    } catch {}
    return new Set<ColumnKey>(DEFAULT_VISIBLE);
  });
  const [showColDropdown, setShowColDropdown] = useState(false);
  const colDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem("viz_cols_respondent", JSON.stringify([...visibleColsSet]));
  }, [visibleColsSet]);
  const [showRowsDropdown, setShowRowsDropdown] = useState(false);
  const rowsDropdownRef = useRef<HTMLDivElement>(null);
  const rowsBtnRef = useRef<HTMLButtonElement>(null);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [animKey, setAnimKey] = useState(0);

  const triggerAlert = (msg: string) => {
    setAlertMsg(msg); setShowSuccessAlert(true); setIsAlertExiting(false);
    setTimeout(() => setIsAlertExiting(true), 3500);
    setTimeout(() => { setShowSuccessAlert(false); setIsAlertExiting(false); }, 4000);
  };

  const handleResetAll = async () => {
    await resetAllRespondents();
    setRefreshKey(k => k + 1);
    setShowResetAllModal(false);
    triggerAlert("Seluruh data kuesioner berhasil direset.");
  };

  const handleExportResponden = () => {
    if (filteredData.length === 0) {
      triggerErrorAlert("Maaf, tidak ada data yang bisa di ekspor karena data kosong.");
      return;
    }
    exportFilteredHasilToExcel(new Set(filteredData.map(d => d.nik)));
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (colDropdownRef.current && !colDropdownRef.current.contains(target)) setShowColDropdown(false);
      if (rowsBtnRef.current && !rowsBtnRef.current.contains(target) && (!rowsDropdownRef.current || !rowsDropdownRef.current.contains(target))) setShowRowsDropdown(false);
      if (kecBtnRef.current && !kecBtnRef.current.contains(target) && (!kecDropdownRef.current || !kecDropdownRef.current.contains(target))) setShowKecDropdown(false);
      if (kelBtnRef.current && !kelBtnRef.current.contains(target) && (!kelDropdownRef.current || !kelDropdownRef.current.contains(target))) setShowKelDropdown(false);
    };
    const handleScroll = (e: Event) => {
      const target = e.target as Node;
      const openRefs = [kecDropdownRef.current, kelDropdownRef.current].filter(Boolean);
      const isInsideDropdown = openRefs.some(ref => ref && ref.contains(target));
      if (!isInsideDropdown) { setShowKecDropdown(false); setShowKelDropdown(false); }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", () => { setShowKecDropdown(false); setShowKelDropdown(false); });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  const nrm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  let filteredData = allItems.filter(item => {
    const matchesSearch = item.nama.toLowerCase().includes(searchTerm.toLowerCase()) || item.nik.includes(searchTerm);
    if (!matchesSearch) return false;
    if (activeKlasterTab !== "Keseluruhan" && item.klaster === null) return false;
    if (activeKlasterTab === "Klaster 1" && item.klaster !== 1) return false;
    if (activeKlasterTab === "Klaster 2" && item.klaster !== 2) return false;
    if (activeKlasterTab === "Klaster 3" && item.klaster !== 3) return false;
    if (activeKlasterTab === "Klaster 4" && item.klaster !== 4) return false;
    if (kecFilter && nrm(item.kecamatan) !== nrm(kecFilter)) return false;
    if (kelFilter && nrm(item.kelurahan) !== nrm(kelFilter)) return false;
    return true;
  });

  if (sortCol) {
    filteredData = [...filteredData].sort((a: DataItem, b: DataItem) => {
      if (sortCol === "klaster") {
        const aVal = a.klaster ?? (sortDir === "asc" ? 999 : -1);
        const bVal = b.klaster ?? (sortDir === "asc" ? 999 : -1);
        return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      }
      const valA = (a as unknown as Record<string, unknown>)[sortCol];
      const valB = (b as unknown as Record<string, unknown>)[sortCol];
      if (typeof valA === "number") {
        const numA = Number(valA) || 0;
        const numB = Number(valB) || 0;
        return sortDir === "asc" ? numA - numB : numB - numA;
      }
      const strA = String(valA ?? "");
      const strB = String(valB ?? "");
      return sortDir === "asc" ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }

  const totalPages = Math.max(1, Math.ceil(filteredData.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedData = filteredData.slice(startIndex, startIndex + rowsPerPage);
  
  // Smart ellipsis pagination
  const getPageNumbers = (): (number | "...")[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const delta = 1;
    const range: number[] = [];
    for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) range.push(i);
    const items: (number | "...")[] = [1];
    if (range[0] > 2) items.push("...");
    items.push(...range);
    if (range[range.length - 1] < totalPages - 1) items.push("...");
    items.push(totalPages);
    return items;
  };

  const handleKlasterTabChange = (tab: FilterKlasterTab) => { setActiveKlasterTab(tab); setCurrentPage(1); setAnimKey(k => k + 1); };
  const handleRowsChange = (val: number) => { setRowsPerPage(val); setCurrentPage(1); };

  const handleSort = (col: ColumnKey) => {
    if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(col); setSortDir("asc"); }
  };

  const toggleColumn = (col: ColumnKey) => {
    setVisibleColsSet(prev => {
      const next = new Set(prev);
      next.has(col) ? next.delete(col) : next.add(col);
      return next;
    });
  };

  // ── THEME CLASSES ──
  const textPrimary   = "text-gray-900";
  const textSecondary = "text-gray-600";
  const bgCard        = "bg-white/95 border-gray-300 shadow-sm";
  const bgTableCard   = "bg-white/95 border-gray-300 shadow-md";
  const tableHeader   = "border-b border-gray-300 text-gray-700 bg-gray-100/50";
  const borderCol     = "border-gray-300";
  const rowHoverBg    = "hover:bg-gray-100/50 shadow-sm";
  const dropdownBg    = "bg-white border-gray-300 text-gray-800 shadow-xl";
  const dropdownHover = "hover:bg-gray-50";
  const inputBg       = "bg-white border-gray-300 text-gray-900 placeholder:text-gray-500 focus:border-blue-500 hover:border-gray-400 shadow-sm";
  const btnOutline    = "bg-white border-gray-300 text-gray-800 hover:bg-gray-50 hover:border-gray-400 shadow-sm";

  const renderBatteryScore = (item: DataItem) => {
    if (!item.klaster || !item.scores) {
      return (
        <div className="flex items-center gap-2">
          <span className={`text-xs italic shadow-sm px-3 py-1.5 rounded-md border ${"bg-gray-50 border-gray-200 text-gray-500"}`}>
            Belum Mengisi Kuesioner
          </span>
        </div>
      );
    }

    const { grit, tipi, kewira } = item.scores;
    const avgScore = (grit + tipi + kewira) / 3;
    
    const clusterColors: Record<number, { gradient: string; solid: string }> = {
      1: { gradient: "from-blue-600 to-blue-400", solid: "text-blue-400" },
      2: { gradient: "from-orange-500 to-orange-400", solid: "text-orange-400" },
      3: { gradient: "from-amber-400 to-yellow-400", solid: "text-amber-400" },
      4: { gradient: "from-emerald-500 to-emerald-400", solid: "text-emerald-400" },
    };
    
    const colors = clusterColors[item.klaster] || { gradient: "from-gray-500 to-gray-400", solid: "text-gray-500" };
    
    return (
      <div className="flex flex-col gap-1 max-w-[200px]">
        <div className="flex justify-between items-center mb-1">
          <span className={`text-xs font-bold ${colors.solid}`}>Klaster {item.klaster}</span>
        </div>
        <div className={`h-2.5 w-full rounded-full border overflow-hidden relative ${"bg-gray-200 border-gray-300"}`}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${avgScore}%` }} transition={{ duration: 0.8, ease: "easeOut" }}
            className={`h-full bg-gradient-to-r ${colors.gradient} rounded-full`} />
        </div>
      </div>
    );
  };

  const displayCols = ALL_COLUMNS.map(c => c.key).filter(c => visibleColsSet.has(c));

  const renderCellContent = (item: DataItem, col: ColumnKey) => {
    switch (col) {
      case "nama": return <p className={`font-semibold transition-colors ${"text-gray-800 group-hover:text-blue-500"}`}>{item.nama}</p>;
      case "nik": return <span className={`font-mono text-xs shadow-sm px-2 py-1 rounded-md border ${"bg-gray-50 text-gray-600 border-gray-200"}`}>{item.nik}</span>;
      case "kecamatan": return <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-gray-400" /><span className={textSecondary}>{toTitleCase(item.kecamatan)}</span></div>;
      case "kelurahan": return <span className={textSecondary}>{toTitleCase(item.kelurahan)}</span>;
      case "alamatKtp": return <span className={`truncate max-w-[150px] inline-block ${textSecondary}`} title={item.alamatKtp}>{item.alamatKtp || "-"}</span>;
      case "type": return <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border backdrop-blur-sm shadow-sm whitespace-nowrap inline-block ${item.type === "GAKIN" ? "bg-blue-500/10 text-blue-500 border-blue-500/20" : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"}`}>{item.type}</span>;
      case "usia": return <span className={textSecondary}>{item.usia ? `${item.usia} thn` : "-"}</span>;
      case "jenisKelamin": return <span className={textSecondary}>{item.jenisKelamin || "-"}</span>;
      case "phone": return <span className={textSecondary}>{item.phone || "-"}</span>;
      case "pendidikan": return <span className={textSecondary}>{item.pendidikan || "-"}</span>;
      case "agama": return <span className={textSecondary}>{item.agama || "-"}</span>;
      case "bidangUsaha": return <span className={textSecondary}>{item.bidangUsaha || "-"}</span>;
      case "klaster": return renderBatteryScore(item);
      default: return <span className={textSecondary}>{String((item as unknown as Record<string, unknown>)[col] ?? "-")}</span>;
    }
  };

  return (
    <>
      {/* SUCCESS ALERT */}
      {showSuccessAlert && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[150] w-[90%] max-w-sm transition-all duration-500 ${isAlertExiting ? 'opacity-0 -translate-y-8 blur-sm scale-95' : 'opacity-100 translate-y-0'}`}>
          <div className="backdrop-blur-xl border border-emerald-500/40 shadow-2xl rounded-2xl p-4 flex items-start gap-4 bg-emerald-900/30">
            <div className={`p-2 rounded-xl border shrink-0 ${"border-emerald-200 bg-emerald-100"}`}><CheckCircle className={`w-6 h-6 ${"text-emerald-600"}`} /></div>
            <div><h3 className="text-white font-bold text-sm mb-1">Berhasil</h3><p className={`text-xs ${"text-emerald-900"}`}>{alertMsg}</p></div>
          </div>
        </div>
      )}

      {/* ERROR ALERT */}
      {showErrorAlert && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[151] w-[90%] max-w-sm transition-all duration-500 ${isErrorAlertExiting ? 'opacity-0 -translate-y-8 blur-sm scale-95' : 'animate-bounce-in opacity-100 translate-y-0 blur-none scale-100'}`}>
          <div className="backdrop-blur-xl border border-red-500/40 shadow-2xl shadow-red-900/20 rounded-2xl p-4 flex items-start gap-4 bg-red-900/30">
            <div className="p-2 rounded-xl backdrop-blur-md border shadow-inner flex-shrink-0 bg-red-100 border-red-200"><AlertTriangle className="w-6 h-6 text-red-600" /></div>
            <div className="flex-1">
              <h3 className="text-white font-bold text-sm mb-1">Ekspor Gagal</h3>
              <p className="text-red-100 text-xs font-medium leading-relaxed">{errorAlertMessage}</p>
            </div>
          </div>
        </div>
      )}
      
      {/* ── HEADER SUMMARY ── */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
          <h1 className={`text-2xl font-bold flex items-center gap-3 ${textPrimary}`}>
            <div className="p-2 bg-blue-500/20 rounded-lg text-blue-500 border border-blue-500/30"><Users className="w-6 h-6 shadow-inner" /></div>
            Hasil Klasifikasi Kuesioner
          </h1>
          {/* Hide Reset for camat (view-only) */}
          {!isCamat && (
            <button onClick={() => setShowResetAllModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-purple-500/10 border border-purple-500/20 text-purple-500 hover:text-purple-400 hover:bg-purple-500/20 transition-all shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
              <RotateCcw className="w-4 h-4" /> Reset Semua Kuesioner
            </button>
          )}
        </div>
        <p className={`mt-1 max-w-2xl text-sm leading-relaxed ${textSecondary}`}>
          Kelola data subjek dan pantau secara langsung hasil analisis baterai dari kuesioner. Hanya responden yang telah melengkapi data yang akan masuk dalam skoring klaster.
        </p>
      </motion.div>

      {/* ── KLASTER FILTER TABS + COLUMN TOGGLE ── */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="shadow-sm backdrop-blur-xl rounded-xl p-1.5 flex items-center gap-1 border bg-white/80 border-gray-200">
          <Users className={`w-4 h-4 mx-2 ${textSecondary}`} />
          {KLASTER_OPTIONS.map((opt) => (
            <button key={opt.key} onClick={() => handleKlasterTabChange(opt.key)}
              className={`relative px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-all duration-300 ${activeKlasterTab === opt.key ? "text-blue-600" : "text-gray-500 hover:text-blue-600"}`}>
              {activeKlasterTab === opt.key && (
                <motion.div layoutId="active-respondent-filter" className="absolute inset-0 rounded-lg bg-blue-500/15 border border-blue-500/20 shadow-sm backdrop-blur-md"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }} />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          ))}
        </div>

      </motion.div>

      {/* ── SEARCH BAR + KEC/KEL FILTERS ── */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        {/* Search */}
        <div className="relative w-full sm:max-w-xs group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
          <input type="text" placeholder="Cari Nama atau NIK..." value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className={`w-full pl-10 pr-4 py-2.5 shadow-sm backdrop-blur-md border rounded-xl focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all outline-none ${inputBg}`} />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Kecamatan filter */}
          {!isCamat && (
            <button ref={kecBtnRef}
              onClick={() => { setShowKecDropdown(v => !v); setShowKelDropdown(false); }}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border shadow-sm transition-all ${
                kecFilter ? "bg-blue-500/10 border-blue-400/40 text-blue-600" : btnOutline
              }`}>
              <MapPin className="w-3.5 h-3.5" />
              {kecFilter || "Kecamatan"}
              {kecFilter && (
                <span onClick={(e) => { e.stopPropagation(); setKecFilter(""); setKelFilter(""); setCurrentPage(1); }}
                  className="ml-1 p-0.5 rounded-full hover:bg-blue-500/20 text-blue-400 hover:text-blue-600 transition-colors cursor-pointer">
                  <X className="w-3 h-3" />
                </span>
              )}
              {!kecFilter && <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}

          {/* Kelurahan filter */}
          <button ref={kelBtnRef}
            onClick={() => { setShowKelDropdown(v => !v); setShowKecDropdown(false); }}
            disabled={!kecFilter && !isCamat}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border shadow-sm transition-all ${
              kelFilter ? "bg-blue-500/10 border-blue-400/40 text-blue-600" :
              (!kecFilter && !isCamat) ? "opacity-40 cursor-not-allowed " + btnOutline : btnOutline
            }`}>
            <Filter className="w-3.5 h-3.5" />
            {kelFilter || "Kelurahan"}
            {kelFilter && (
              <span onClick={(e) => { e.stopPropagation(); setKelFilter(""); setCurrentPage(1); }}
                className="ml-1 p-0.5 rounded-full hover:bg-blue-500/20 text-blue-400 hover:text-blue-600 transition-colors cursor-pointer">
                <X className="w-3 h-3" />
              </span>
            )}
            {!kelFilter && <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {/* Export Excel */}
          {!isCamat && (
            <button onClick={handleExportResponden}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shadow-sm border transition-all bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-700 hover:shadow-lg hover:shadow-emerald-500/20">
              <Download className="w-3.5 h-3.5" /> Export Excel
            </button>
          )}

          {/* Columns Toggle */}
          <div className="relative" ref={colDropdownRef}>
            <button onClick={() => setShowColDropdown(!showColDropdown)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold shadow-sm backdrop-blur-md border transition-all ${btnOutline}`}>
              <SlidersHorizontal className="w-3.5 h-3.5" /> Columns
            </button>
            <AnimatePresence>
              {showColDropdown && (
                <motion.div initial={{ opacity: 0, y: -5, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -5, scale: 0.95 }} transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-2 w-44 shadow-2xl rounded-2xl z-50 py-1.5 overflow-hidden bg-white/70 backdrop-blur-2xl border border-white/60 shadow-gray-200/60">
                  <p className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border-b mb-0.5 ${textSecondary} border-gray-200/60`}>Toggle Columns</p>
                  <div className="max-h-48 overflow-y-auto">
                    {ALL_COLUMNS.map(col => (
                      <button key={col.key} onClick={() => toggleColumn(col.key)}
                        className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center gap-2.5 hover:bg-white/80`}>
                        <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all flex-shrink-0 ${visibleColsSet.has(col.key) ? "bg-blue-500/80 border-blue-500/50 shadow-sm" : "border-gray-300 bg-white/60"}`}>
                          {visibleColsSet.has(col.key) && <Check className="w-2.5 h-2.5 text-white" />}
                        </div>
                        <span className={`${visibleColsSet.has(col.key) ? textPrimary : textSecondary} text-[12px]`}>{col.label}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <span className={`text-sm font-medium ${textSecondary}`}>{filteredData.length} data</span>
        </div>
      </div>

      {/* ── ACTIVE FILTER CHIPS ── */}
      {(kecFilter || kelFilter || searchTerm.trim()) && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {kecFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              {toTitleCase(kecFilter)}
              <button onClick={() => { setKecFilter(""); setKelFilter(""); setCurrentPage(1); }} className="ml-0.5 rounded-full p-0.5 hover:bg-blue-100 text-blue-400 hover:text-blue-600 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          )}
          {kelFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              {toTitleCase(kelFilter)}
              <button onClick={() => { setKelFilter(""); setCurrentPage(1); }} className="ml-0.5 rounded-full p-0.5 hover:bg-blue-100 text-blue-400 hover:text-blue-600 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          )}
          {searchTerm.trim() && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              "{searchTerm}"
              <button onClick={() => { setSearchTerm(""); setCurrentPage(1); }} className="ml-0.5 rounded-full p-0.5 hover:bg-blue-100 text-blue-400 hover:text-blue-600 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          )}
          <button onClick={() => { setKecFilter(""); setKelFilter(""); setSearchTerm(""); setCurrentPage(1); }} className="text-xs text-red-500 hover:text-red-700 font-medium ml-1">Reset</button>
        </div>
      )}

      {/* ── DATA TABLE ── */}
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className={`shadow-sm backdrop-blur-xl rounded-2xl border overflow-hidden ${bgTableCard}`}>
        <div className="overflow-x-auto dark-scrollbar pb-2">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead className={`text-xs font-semibold ${tableHeader}`}>
              <tr>
                <th className="px-6 py-4 w-16">No</th>
                {ALL_COLUMNS.filter(c => visibleColsSet.has(c.key)).map(col => (
                  <th key={col.key} className="px-6 py-4">
                    {col.sortable ? (
                      <button onClick={() => handleSort(col.key)} className="flex items-center gap-1.5 hover:text-blue-500 transition-colors group text-xs font-bold text-inherit">
                        {col.label}
                        <span className="inline-flex flex-col ml-0.5">
                          <ChevronUp className={`w-2.5 h-2.5 -mb-0.5 ${
                            sortCol === col.key && sortDir === "asc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"
                          }`} />
                          <ChevronDown className={`w-2.5 h-2.5 ${
                            sortCol === col.key && sortDir === "desc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"
                          }`} />
                        </span>
                      </button>
                    ) : ( col.label )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y text-sm ${"divide-gray-100"}`}>
              {paginatedData.length > 0 ? (
                paginatedData.map((item, index) => (
                  <tr key={item.id}
                    onClick={() => navigate(`/admin/respondent-score/${item.nik}`)}
                    className={`transition-all group cursor-pointer ${rowHoverBg}`}>
                    <td className={`px-6 py-4 font-mono text-xs ${textSecondary}`}>{startIndex + index + 1}</td>
                    {displayCols.map(colKey => <td key={colKey} className="px-6 py-4">{renderCellContent(item, colKey)}</td>)}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={displayCols.length + 1} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Database className="w-12 h-12 text-gray-500 drop-shadow-lg opacity-50" />
                      <p className={`font-medium ${textSecondary}`}>Tidak ada data responden yang ditemukan.</p>
                      <button onClick={() => { setSearchTerm(""); setActiveKlasterTab("Keseluruhan"); setKecFilter(""); setKelFilter(""); }} 
                        className="mt-2 text-xs text-blue-500 hover:text-blue-400 flex items-center gap-1 font-semibold transition-colors">
                        Reset Filter
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Fixed portal dropdowns for Kecamatan & Kelurahan */}
        {showKecDropdown && typeof document !== "undefined" && createPortal(
          <div ref={kecDropdownRef}
            className="fixed z-[200] w-56 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-1.5 overflow-hidden"
            style={{ top: getDropdownPos(kecBtnRef).top, left: getDropdownPos(kecBtnRef).left }}>
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-0.5">Pilih Kecamatan</p>
            <div className="max-h-60 overflow-y-auto">
              {SURABAYA_KECAMATANS.map(kec => (
                <button key={kec} onClick={() => { setKecFilter(kec); setKelFilter(""); setShowKecDropdown(false); setCurrentPage(1); }}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between ${
                    kecFilter === kec ? "text-blue-600 bg-blue-50 font-bold" : "text-gray-700 hover:bg-gray-50"
                  }`}>
                  {kec}
                  {kecFilter === kec && <Check className="w-3 h-3 text-blue-600" />}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}

        {showKelDropdown && typeof document !== "undefined" && createPortal(
          <div ref={kelDropdownRef}
            className="fixed z-[200] w-56 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-1.5 overflow-hidden"
            style={{ top: getDropdownPos(kelBtnRef).top, left: getDropdownPos(kelBtnRef).left }}>
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-0.5">Pilih Kelurahan</p>
            <div className="max-h-60 overflow-y-auto">
              {availableKelurahans.length > 0 ? availableKelurahans.map(kel => (
                <button key={kel} onClick={() => handleKelFilterSelect(kel)}
                  className={`w-full text-left px-3 py-2 text-xs transition-colors flex items-center justify-between ${
                    kelFilter === kel ? "text-blue-600 bg-blue-50 font-bold" : "text-gray-700 hover:bg-gray-50"
                  }`}>
                  {kel}
                  {kelFilter === kel && <Check className="w-3 h-3 text-blue-600" />}
                </button>
              )) : (
                <p className="px-3 py-3 text-xs text-gray-400 text-center">Pilih kecamatan dulu</p>
              )}
            </div>
          </div>,
          document.body
        )}

        {showRowsDropdown && (
          <div ref={rowsDropdownRef} className="fixed z-[200] w-24 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-2" style={{ top: getDropdownPos(rowsBtnRef).top - 170, left: getDropdownPos(rowsBtnRef).left }}>
            <p className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-1">Rows</p>
            {ROWS_OPTIONS.map(n => (
              <button key={n} onClick={() => { handleRowsChange(n); setShowRowsDropdown(false); }} className={`w-full text-left px-4 py-2 text-sm transition-all flex items-center justify-between ${rowsPerPage === n ? "text-blue-600 bg-blue-50 font-bold" : "text-gray-700 hover:bg-gray-50"}`}>
                {n}
                {rowsPerPage === n && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </button>
            ))}
          </div>
        )}

        {/* ── PAGINATION ── */}
        <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t ${borderCol}`}>
          <div className="flex items-center gap-3">
            <span className={`text-sm font-medium ${textSecondary}`}>Rows</span>
            <button ref={rowsBtnRef} onClick={(e) => { e.stopPropagation(); setShowRowsDropdown(!showRowsDropdown); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-white text-gray-700 shadow-sm border border-gray-300 hover:bg-gray-50 transition-all`}>
              {rowsPerPage} <ChevronDown className="w-4 h-4 text-gray-500" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => { setCurrentPage(p => Math.max(1, p - 1)); setAnimKey(k => k + 1); }} disabled={currentPage === 1}
              className={`px-3 py-2 text-sm font-medium rounded-lg border shadow-sm backdrop-blur-md transition-all disabled:opacity-30 disabled:cursor-not-allowed ${btnOutline}`}>
              Previous
            </button>
            <div className="hidden sm:flex items-center gap-1">
              {getPageNumbers().map((num, idx) =>
                num === "..." ? (
                  <span key={`ellipsis-${idx}`} className={`w-9 h-9 flex items-center justify-center text-sm font-medium select-none ${textSecondary}`}>…</span>
                ) : (
                  <button key={num} onClick={() => { setCurrentPage(num); setAnimKey(k => k + 1); }}
                    className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-bold transition-all ${
                      currentPage === num ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/25" : btnOutline
                    }`}>{num}</button>
                )
              )}
            </div>
            <span className={`sm:hidden text-sm font-medium px-2 ${textSecondary}`}>
              {currentPage} / {totalPages}
            </span>
            <button onClick={() => { setCurrentPage(p => Math.min(totalPages, p + 1)); setAnimKey(k => k + 1); }} disabled={currentPage === totalPages || totalPages === 0}
              className={`px-3 py-2 text-sm font-medium rounded-lg border shadow-sm backdrop-blur-md transition-all disabled:opacity-30 disabled:cursor-not-allowed ${btnOutline}`}>
              Next
            </button>
          </div>
        </div>
      </motion.div>
      
      {/* ═══ RESET ALL MODAL ═══ */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {showResetAllModal && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute -inset-10 bg-black/60 backdrop-blur-md" onClick={() => setShowResetAllModal(false)} />
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} 
                className="w-full max-w-md relative z-10 shadow-2xl backdrop-blur-md border rounded-3xl p-6 text-center bg-white/5 border-white/20 overflow-hidden"
              >
                <div className="absolute inset-x-0 -top-20 h-40 bg-white/10 rounded-full blur-3xl pointer-events-none" />
                <div className="w-16 h-16 rounded-full bg-purple-500/20 border border-purple-500/30 flex items-center justify-center mx-auto mb-4 shadow-inner">
                  <AlertTriangle className="w-8 h-8 text-purple-300" />
                </div>
                <h3 className="text-lg font-bold mb-2 text-white">Reset Seluruh Kuesioner?</h3>
                <p className="text-[13px] text-blue-100/80 mb-6 leading-relaxed">
                  Semua data terkait <strong>kuesioner baterai dan klaster</strong> akan dihapus dari seluruh responden. Data subjek asalnya akan tetap ada. Tindakan ini tidak dapat dibatalkan.
                </p>
                <div className="flex gap-3 justify-center">
                  <button onClick={() => setShowResetAllModal(false)} 
                    className="px-5 py-2.5 rounded-xl font-semibold text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-sm">
                    Batal
                  </button>
                  <button onClick={handleResetAll} 
                    className="px-5 py-2.5 rounded-xl font-semibold text-white bg-purple-600 hover:bg-purple-500 border border-purple-400/50 shadow-lg shadow-purple-500/30 transition-all text-sm flex items-center gap-2">
                    <RotateCcw className="w-4 h-4" /> Reset Semua
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
