import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Search, Database, ChevronDown, ChevronUp, MapPin, Plus, X, CheckCircle, Download, SlidersHorizontal, Check, Filter, Trash2, AlertTriangle, UserMinus, ArrowDownToLine } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router";
import { getDataItems } from "../../../../data/mockRespondents";
import { deleteUser, updateUser, saveUser, findUserByNIK, getUsers, getKuesionerResult, isOPDRole, getCurrentOPDName } from "../../../../services/StorageService";
import { AddDataModal } from "./components/AddDataModal";
import { getKecamatanByKota, getKelurahanByKecamatan } from "../../../../data/wilayahData";
import { calcFullScore } from "../../../../services/ScoringService";

function toTitleCase(str: string): string {
  if (!str) return str;
  return str.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

type FilterTab = "Keseluruhan" | "GAKIN" | "Non-GAKIN";

const FILTER_OPTIONS: { key: FilterTab; label: string }[] = [
  { key: "Keseluruhan", label: "Keseluruhan" },
  { key: "GAKIN", label: "GAKIN" },
  { key: "Non-GAKIN", label: "Non-GAKIN" },
];

const ROWS_OPTIONS = [10, 25, 50];

type ColumnKey = "nama" | "nik" | "kecamatan" | "kelurahan" | "type" | "usia" | "jenisKelamin" | "phone" | "pendidikan" | "agama" | "skor" | "klaster";
const ALL_COLUMNS: { key: ColumnKey; label: string; sortable?: boolean }[] = [
  { key: "nama",        label: "Nama Lengkap",  sortable: true },
  { key: "nik",         label: "NIK",            sortable: true },
  { key: "kecamatan",   label: "Kecamatan" },
  { key: "kelurahan",   label: "Kelurahan" },
  { key: "type",        label: "Tipe Data" },
  { key: "usia",        label: "Usia" },
  { key: "jenisKelamin",label: "Jenis Kelamin" },
  { key: "phone",       label: "No. Telepon" },
  { key: "pendidikan",  label: "Pendidikan" },
  { key: "agama",       label: "Agama" },
];

const DEFAULT_VISIBLE = new Set<ColumnKey>(["nama", "nik", "kecamatan", "kelurahan", "type", "usia"]);

// Extended DataItem with computed skor and klaster
interface EnrichedDataItem {
  id: number;
  nik: string;
  nama: string;
  kecamatan: string;
  kelurahan: string;
  usia: number;
  type: "GAKIN" | "Non-GAKIN";
  jenisKelamin: string;
  phone: string;
  pendidikan: string;
  agama: string;
  skor: number | null;
  klaster: number | null;
}

async function buildEnrichedItems(): Promise<EnrichedDataItem[]> {
  const items = await getDataItems();
  const enriched: EnrichedDataItem[] = [];
  for (const item of items) {
    const result = await getKuesionerResult(item.nik);
    if (result) {
      const score = calcFullScore(result.data);
      const skor = score.gritScore + score.kwuScore;
      enriched.push({ ...item, skor, klaster: score.kluster ?? null });
    } else {
      enriched.push({ ...item, skor: null, klaster: null });
    }
  }
  return enriched;
}

// Daftar 31 kecamatan Surabaya dari wilayahData
const SURABAYA_KECAMATANS = getKecamatanByKota("Kota Surabaya", "Jawa Timur");

export default function AdminData() {
  const navigate = useNavigate();
  const [allData, setAllData] = useState<EnrichedDataItem[]>([]);

  useEffect(() => {
    buildEnrichedItems().then(setAllData);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === "users" || e.key === "kuesioner_results") buildEnrichedItems().then(setAllData);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") buildEnrichedItems().then(setAllData);
    };
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("Keseluruhan");
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [visibleColsSet, setVisibleColsSet] = useState<Set<ColumnKey>>(() => {
    try {
      const saved = localStorage.getItem("viz_cols_admindata");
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
    localStorage.setItem("viz_cols_admindata", JSON.stringify([...visibleColsSet]));
  }, [visibleColsSet]);

  const userRole = localStorage.getItem("role") || "";
  const adminKecamatan = (localStorage.getItem("adminKecamatan") || "").trim().toUpperCase();
  const isCamat = userRole === "camat";
  const isDinsos = isOPDRole() && getCurrentOPDName() === "Dinas Sosial";

  // canManageGakin = admin_web atau OPD Dinsos
  const canManageGakin = !isCamat && (userRole === "admin_web" || isDinsos);

  const [kecFilter, setKecFilter] = useState<string>("");
  const [kelFilter, setKelFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [jkFilter, setJkFilter] = useState<string>("");

  const [showKecDropdown, setShowKecDropdown] = useState(false);
  const [showKelDropdown, setShowKelDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showJkDropdown, setShowJkDropdown] = useState(false);
  const [showRowsDropdown, setShowRowsDropdown] = useState(false);

  const [sortCol, setSortCol] = useState<ColumnKey | "">("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [showAddModal, setShowAddModal] = useState(false);
  const [modalOrigin, setModalOrigin] = useState({ x: 0, y: 0 });

  const [itemToDelete, setItemToDelete] = useState<EnrichedDataItem | null>(null);

  const kecBtnRef = useRef<HTMLButtonElement>(null);
  const kelBtnRef = useRef<HTMLButtonElement>(null);
  const typeBtnRef = useRef<HTMLButtonElement>(null);
  const jkBtnRef = useRef<HTMLButtonElement>(null);
  const rowsBtnRef = useRef<HTMLButtonElement>(null);

  const kecDropdownRef = useRef<HTMLDivElement>(null);
  const kelDropdownRef = useRef<HTMLDivElement>(null);
  const typeDropdownRef = useRef<HTMLDivElement>(null);
  const jkDropdownRef = useRef<HTMLDivElement>(null);
  const rowsDropdownRef = useRef<HTMLDivElement>(null);

  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [successAlertMessage, setSuccessAlertMessage] = useState("Data berhasil disimpan.");
  const [isAlertExiting, setIsAlertExiting] = useState(false);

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

  // Close all dropdowns on scroll or resize
  const closeAllDropdowns = useCallback(() => {
    setShowKecDropdown(false);
    setShowKelDropdown(false);
    setShowTypeDropdown(false);
    setShowJkDropdown(false);
    setShowRowsDropdown(false);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (colDropdownRef.current && !colDropdownRef.current.contains(target)) setShowColDropdown(false);
      if (kecBtnRef.current && !kecBtnRef.current.contains(target) && (!kecDropdownRef.current || !kecDropdownRef.current.contains(target))) setShowKecDropdown(false);
      if (kelBtnRef.current && !kelBtnRef.current.contains(target) && (!kelDropdownRef.current || !kelDropdownRef.current.contains(target))) setShowKelDropdown(false);
      if (typeBtnRef.current && !typeBtnRef.current.contains(target) && (!typeDropdownRef.current || !typeDropdownRef.current.contains(target))) setShowTypeDropdown(false);
      if (jkBtnRef.current && !jkBtnRef.current.contains(target) && (!jkDropdownRef.current || !jkDropdownRef.current.contains(target))) setShowJkDropdown(false);
      if (rowsBtnRef.current && !rowsBtnRef.current.contains(target) && (!rowsDropdownRef.current || !rowsDropdownRef.current.contains(target))) setShowRowsDropdown(false);
    };
    // Only close when scrolling OUTSIDE the dropdown containers
    const handleScroll = (e: Event) => {
      const target = e.target as Node;
      const openRefs = [
        kecDropdownRef.current,
        kelDropdownRef.current,
        typeDropdownRef.current,
        jkDropdownRef.current,
        rowsDropdownRef.current,
      ].filter(Boolean);
      const isInsideDropdown = openRefs.some(ref => ref && ref.contains(target));
      if (!isInsideDropdown) {
        closeAllDropdowns();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", closeAllDropdowns);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", closeAllDropdowns);
    };
  }, [closeAllDropdowns]);

  // ── Cascading: kecamatan list (selalu 31 kecamatan Surabaya dari wilayahData)
  // ── Cascading: kelurahan list bergantung kecFilter
  const availableKelurahans = kecFilter
    ? getKelurahanByKecamatan(
        // cari nama kecamatan yang cocok (case-insensitive)
        kecFilter,
        "Kota Surabaya",
        "Jawa Timur"
      )
    : [...new Set(allData.map(d => d.kelurahan))].sort();

  // Otomatis set kecFilter saat kelurahan dipilih
  const handleKelFilterSelect = (kel: string) => {
    setKelFilter(kel);
    setShowKelDropdown(false);
    setCurrentPage(1);
    // Auto-set kecamatan yang memuat kelurahan ini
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

  const allTypes = [...new Set(allData.map(d => d.type))].sort();
  const allJk = [...new Set(allData.map(d => d.jenisKelamin))].sort();

  const nrm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  let filteredData = allData.filter(item => {
    const matchesSearch = item.nama.toLowerCase().includes(searchTerm.toLowerCase()) || item.nik.includes(searchTerm);
    if (!matchesSearch) return false;
    if (activeTab === "GAKIN" && item.type !== "GAKIN") return false;
    if (activeTab === "Non-GAKIN" && item.type !== "Non-GAKIN") return false;
    if (isCamat && adminKecamatan && item.kecamatan.trim().toUpperCase() !== adminKecamatan) return false;
    if (kecFilter && nrm(item.kecamatan) !== nrm(kecFilter)) return false;
    if (kelFilter && nrm(item.kelurahan) !== nrm(kelFilter)) return false;
    if (typeFilter && item.type !== typeFilter) return false;
    if (jkFilter && item.jenisKelamin !== jkFilter) return false;
    return true;
  });

  if (sortCol) {
    filteredData = [...filteredData].sort((a, b) => {
      const aVal = (a as any)[sortCol];
      const bVal = (b as any)[sortCol];
      if (typeof aVal === "number") return sortDir === "asc" ? aVal - bVal : bVal - aVal;
      return sortDir === "asc" ? String(aVal).localeCompare(String(bVal)) : String(bVal).localeCompare(String(aVal));
    });
  }

  const totalPages = Math.max(1, Math.ceil(filteredData.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedData = filteredData.slice(startIndex, startIndex + rowsPerPage);

  const handleTabChange = (tab: FilterTab) => { setActiveTab(tab); setCurrentPage(1); };
  const handleRowsChange = (val: number) => { setRowsPerPage(val); setCurrentPage(1); };

  const getPaginationItems = (): (number | "...")[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const delta = 2;
    const range: number[] = [];
    for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
      range.push(i);
    }
    const items: (number | "...")[] = [1];
    if (range[0] > 2) items.push("...");
    items.push(...range);
    if (range[range.length - 1] < totalPages - 1) items.push("...");
    items.push(totalPages);
    return items;
  };

  const toggleColumn = (col: ColumnKey) => {
    setVisibleColsSet(prev => {
      const next = new Set(prev);
      next.has(col) ? next.delete(col) : next.add(col);
      return next;
    });
  };

  const handleSort = (col: ColumnKey) => {
    if (sortCol === col) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(col); setSortDir("asc"); }
  };

  const handleAddDataSuccess = (msg: string) => {
    buildEnrichedItems().then(setAllData);
    setSuccessAlertMessage(msg);
    setShowSuccessAlert(true);
    setIsAlertExiting(false);
    setTimeout(() => setIsAlertExiting(true), 3500);
    setTimeout(() => { setShowSuccessAlert(false); setIsAlertExiting(false); }, 4000);
  };

  const confirmDeletePermanent = async () => {
    if (!itemToDelete) return;
    await deleteUser(itemToDelete.nik);
    setAllData(await buildEnrichedItems());
    setItemToDelete(null);
    setSuccessAlertMessage(`Data ${itemToDelete.nama} berhasil dihapus secara permanen.`);
    setShowSuccessAlert(true);
    setIsAlertExiting(false);
    setTimeout(() => setIsAlertExiting(true), 3500);
    setTimeout(() => { setShowSuccessAlert(false); setIsAlertExiting(false); }, 4000);
  };

  const confirmMoveToNonGakin = async () => {
    if (!itemToDelete) return;
    const existingUser = await findUserByNIK(itemToDelete.nik);
    if (existingUser) {
      await updateUser(itemToDelete.nik, { gakinStatus: "Non-GAKIN" });
    }
    setAllData(await buildEnrichedItems());
    setItemToDelete(null);
    setSuccessAlertMessage(`${itemToDelete.nama} dipindahkan ke Non-GAKIN. User harus daftar ulang untuk mengakses kuesioner.`);
    setShowSuccessAlert(true);
    setIsAlertExiting(false);
    setTimeout(() => setIsAlertExiting(true), 3500);
    setTimeout(() => { setShowSuccessAlert(false); setIsAlertExiting(false); }, 4000);
  };

  const handleExport = () => {
    if (filteredData.length === 0) {
      triggerErrorAlert("Maaf, tidak ada data yang bisa di ekspor karena data kosong.");
      return;
    }
    const cols = ALL_COLUMNS.map(c => c.key).filter(c => visibleColsSet.has(c)).filter(c => activeTab !== "Keseluruhan" ? c !== "type" : true);
    const colLabelMap: Record<string, string> = {
      nama: "Nama Lengkap", nik: "NIK", kecamatan: "Kecamatan", kelurahan: "Kelurahan",
      type: "Tipe Data", usia: "Usia", jenisKelamin: "Jenis Kelamin", phone: "No. Telepon",
      pendidikan: "Pendidikan", agama: "Agama",
    };
    import("xlsx").then(XLSX => {
      const rows = filteredData.map((item, i) => {
        const row: Record<string, string | number> = { No: i + 1 };
        cols.forEach(c => {
          const label = colLabelMap[c] || c;
          if (c === "nik") row[label] = `'${item.nik}`;
          else row[label] = String((item as any)[c] ?? "-");
        });
        return row;
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Data Responden");
      XLSX.writeFile(wb, `Data_Responden_${activeTab.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    });
  };

  const displayCols = ALL_COLUMNS.map(c => c.key).filter(c => visibleColsSet.has(c)).filter(c => activeTab !== "Keseluruhan" ? c !== "type" : true);

  // ── THEME CLASSES ──
  const textPrimary   = "text-gray-900";
  const textSecondary = "text-gray-600";
  const bgTableCard   = "bg-white/95 border-gray-300 shadow-md";
  const tableHeader   = "border-b border-gray-300 text-gray-700 bg-gray-100/50";
  const borderCol     = "border-gray-300";
  const rowHoverBg    = "hover:bg-gray-100/50";
  const dropdownBg    = "bg-white border-gray-300 text-gray-800 shadow-xl";
  const dropdownHover = "hover:bg-gray-50";
  const inputBg       = "bg-white border-gray-300 text-gray-900 placeholder:text-gray-500 focus:border-blue-500 hover:border-gray-400";
  const btnOutline    = "bg-white border-gray-300 text-gray-800 hover:bg-gray-50 hover:border-gray-400 shadow-sm";

  const renderCellContent = (item: EnrichedDataItem, col: ColumnKey) => {
    switch (col) {
      case "nama": return <p className={`font-semibold transition-colors ${"text-gray-800 group-hover:text-blue-500"}`}>{toTitleCase(String(item.nama))}</p>;
      case "nik": return <span className={`font-mono text-xs shadow-sm px-2 py-1 rounded-md border ${"bg-gray-50 text-gray-600 border-gray-200"}`}>{item.nik}</span>;
      case "kecamatan": return <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-gray-400" /><span className={textSecondary}>{toTitleCase(String(item.kecamatan))}</span></div>;
      case "kelurahan": return <span className={textSecondary}>{toTitleCase(String(item.kelurahan))}</span>;
      case "type": return <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border backdrop-blur-sm whitespace-nowrap inline-block ${item.type === "GAKIN" ? "bg-blue-500/10 text-blue-500 border-blue-500/20" : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"}`}>{item.type}</span>;
      case "skor": return item.skor !== null
        ? <span className={`font-semibold text-sm ${textPrimary}`}>{item.skor}</span>
        : <span className="text-xs text-gray-400 italic">Belum Mengisi</span>;
      case "klaster": return item.klaster !== null
        ? (
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border whitespace-nowrap ${
            item.klaster === 1 ? "bg-blue-500/10 text-blue-600 border-blue-500/20" :
            item.klaster === 2 ? "bg-violet-500/10 text-violet-600 border-violet-500/20" :
            item.klaster === 3 ? "bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/20" :
            "bg-pink-500/10 text-pink-600 border-pink-500/20"
          }`}>Klaster {item.klaster}</span>
          )
        : <span className="text-xs text-gray-400 italic">-</span>;
      case "usia": return <span className={textSecondary}>{item.usia} <span className="text-[10px]">thn</span></span>;
      case "jenisKelamin": return <span className={textSecondary}>{item.jenisKelamin}</span>;
      case "phone": return <span className={`text-xs font-mono ${textSecondary}`}>{item.phone}</span>;
      case "pendidikan": return <span className={textSecondary}>{item.pendidikan}</span>;
      case "agama": return <span className={textSecondary}>{item.agama}</span>;
      default: return <span className={textSecondary}>{(item as any)[col] ?? "-"}</span>;
    }
  };

  const getDropdownPos = (ref: React.RefObject<HTMLButtonElement | null>) => {
    if (!ref.current) return { top: 0, left: 0 };
    const rect = ref.current.getBoundingClientRect();
    return { top: rect.bottom + 8, left: rect.left };
  };

  const renderHeaderCell = (col: ColumnKey) => {
    const label = ALL_COLUMNS.find(c => c.key === col)?.label || col;
    if (col === "jenisKelamin") {
      return (
        <button ref={jkBtnRef} onClick={(e) => { e.stopPropagation(); setShowJkDropdown(v => !v); setShowKecDropdown(false); setShowKelDropdown(false); setShowTypeDropdown(false); }}
          className="flex items-center gap-1 hover:text-blue-500 transition-colors text-inherit font-inherit">
          {label} {jkFilter && <span className="text-blue-500 text-[10px]">●</span>}
          <Filter className="w-3.5 h-3.5" />
        </button>
      );
    }
    const isSortable = ALL_COLUMNS.find(c => c.key === col)?.sortable;
    if (isSortable) {
      return (
        <button onClick={() => handleSort(col)} className="flex items-center gap-1.5 hover:text-blue-500 transition-colors outline-none group text-xs font-bold text-inherit">
          {label}
          <span className="inline-flex flex-col ml-0.5">
            <ChevronUp className={`w-2.5 h-2.5 -mb-0.5 ${
              sortCol === col && sortDir === "asc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"
            }`} />
            <ChevronDown className={`w-2.5 h-2.5 ${
              sortCol === col && sortDir === "desc" ? "text-blue-500" : "text-gray-300 group-hover:text-gray-400"
            }`} />
          </span>
        </button>
      );
    }
    return label;
  };

  return (
    <>

      {/* ── SUCCESS ALERT ── */}
      {showSuccessAlert && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[150] w-[90%] max-w-sm transition-all duration-500 ease-in-out ${isAlertExiting ? 'opacity-0 -translate-y-8 blur-sm scale-95' : 'animate-bounce-in opacity-100 translate-y-0 blur-none scale-100'}`}>
          <div className="backdrop-blur-xl border border-emerald-500/40 shadow-2xl shadow-emerald-900/20 rounded-2xl p-4 flex items-start gap-4 bg-emerald-900/30">
            <div className={`p-2 rounded-xl backdrop-blur-md border shadow-inner flex-shrink-0 ${"bg-emerald-100 border-emerald-200"}`}><CheckCircle className={`w-6 h-6 ${"text-emerald-600"}`} /></div>
            <div className="flex-1">
                <h3 className="text-white font-bold text-sm mb-1">Berhasil</h3>
                <p className="text-emerald-100 text-xs font-medium leading-relaxed">{successAlertMessage}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── ERROR ALERT ── */}
      {showErrorAlert && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[151] w-[90%] max-w-sm transition-all duration-500 ease-in-out ${isErrorAlertExiting ? 'opacity-0 -translate-y-8 blur-sm scale-95' : 'animate-bounce-in opacity-100 translate-y-0 blur-none scale-100'}`}>
          <div className="backdrop-blur-xl border border-red-500/40 shadow-2xl shadow-red-900/20 rounded-2xl p-4 flex items-start gap-4 bg-red-900/30">
            <div className="p-2 rounded-xl backdrop-blur-md border shadow-inner flex-shrink-0 bg-red-100 border-red-200"><AlertTriangle className="w-6 h-6 text-red-600" /></div>
            <div className="flex-1">
              <h3 className="text-white font-bold text-sm mb-1">Ekspor Gagal</h3>
              <p className="text-red-100 text-xs font-medium leading-relaxed">{errorAlertMessage}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE MODAL ── */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {itemToDelete && (
            <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 perspective-[1000px]">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
                className="absolute -inset-10 bg-black/60" onClick={() => setItemToDelete(null)} />
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="w-full max-w-sm relative z-10 border shadow-2xl rounded-3xl p-6 text-center bg-white/5 backdrop-blur-md border-white/20 overflow-hidden"
              >
                <div className="absolute inset-x-0 -top-20 h-40 bg-white/10 rounded-full blur-3xl pointer-events-none" />
                <div className="w-16 h-16 rounded-full bg-blue-500/20 border border-blue-500/30 flex items-center justify-center mx-auto mb-4 shadow-inner">
                  <AlertTriangle className="w-8 h-8 text-blue-200" />
                </div>
                <h3 className="text-lg font-bold mb-2 text-white">Hapus Data?</h3>
                <p className="text-[13px] text-blue-100/80 mb-5 leading-relaxed">
                  Pilih tindakan untuk data responden <span className="font-semibold text-white">{itemToDelete.nama}</span>:
                </p>

                {itemToDelete.type === "GAKIN" && (
                  <button onClick={confirmMoveToNonGakin}
                    className="w-full mb-3 px-4 py-3 rounded-xl font-semibold text-white bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/30 transition-all text-sm flex items-center gap-3 group">
                    <div className="w-9 h-9 rounded-lg bg-orange-500/20 border border-orange-400/30 flex items-center justify-center shrink-0">
                      <ArrowDownToLine className="w-4 h-4 text-orange-300" />
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-orange-200">Pindah ke Non-GAKIN</p>
                      <p className="text-[11px] text-orange-100/60">User tetap ada tapi harus daftar ulang.</p>
                    </div>
                  </button>
                )}

                <button onClick={confirmDeletePermanent}
                  className="w-full mb-4 px-4 py-3 rounded-xl font-semibold text-white bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 transition-all text-sm flex items-center gap-3 group">
                  <div className="w-9 h-9 rounded-lg bg-red-500/20 border border-red-400/30 flex items-center justify-center shrink-0">
                    <UserMinus className="w-4 h-4 text-red-300" />
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-red-200">Hapus Permanen</p>
                    <p className="text-[11px] text-red-100/60">Data hilang selamanya, user harus daftar ulang.</p>
                  </div>
                </button>

                <button onClick={() => setItemToDelete(null)}
                  className="w-full px-4 py-2.5 rounded-xl font-semibold text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors text-sm">
                  Batal
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
      <AddDataModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onDataAdded={handleAddDataSuccess}
        origin={modalOrigin}
      />

      {/* ── PAGE HEADER ── */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className={`text-2xl font-bold mb-2 flex items-center gap-3 ${textPrimary}`}>
          <div className="p-2 bg-blue-500/20 rounded-lg text-blue-500 border border-blue-500/30"><Database className="w-6 h-6" /></div>
          Manajemen Data Responden
        </h1>
        <p className={`mt-1 ${textSecondary}`}>Kelola dan lacak data diri seluruh penduduk yang terdaftar.</p>
      </motion.div>

      {/* ── FILTER TABS + ACTIONS ── */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="flex flex-wrap items-center justify-between gap-4 mb-6">
        {/* Tabs — jelly spring slider (same as Respondent.tsx) */}
        <div className="shadow-sm backdrop-blur-xl rounded-xl p-1.5 flex items-center gap-1 border bg-white/80 border-gray-200">
          <Database className={`w-4 h-4 mx-2 ${textSecondary}`} />
          {FILTER_OPTIONS.map((opt) => (
            <button key={opt.key} onClick={() => handleTabChange(opt.key)}
              className={`relative px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-all duration-300 ${
                activeTab === opt.key ? "text-blue-600" : "text-gray-500 hover:text-blue-600"
              }`}>
              {activeTab === opt.key && (
                <motion.div
                  layoutId="active-admindata-filter"
                  initial={false}
                  className="absolute inset-0 rounded-lg bg-blue-500/15 border border-blue-500/20 shadow-sm backdrop-blur-md"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {canManageGakin && (
            <button onClick={(e) => {
                if (activeTab !== "GAKIN") return;
                const rect = e.currentTarget.getBoundingClientRect();
                setModalOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                setShowAddModal(true);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all border ${
                activeTab === "GAKIN" ? "bg-blue-600 hover:bg-blue-700 text-white border-blue-500/50 shadow-lg shadow-blue-900/20" : `shadow-sm cursor-not-allowed opacity-50 ${btnOutline}`
              }`}>
              <Plus className="w-4 h-4" /> Tambah Data
            </button>
          )}
        </div>
      </motion.div>

      {/* ── SEARCH BAR + KEC/KEL FILTERS ── */}
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div className="relative w-full sm:max-w-xs group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-blue-500 transition-colors" />
          <input type="text" placeholder="Cari Nama atau NIK..." value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className={`w-full pl-10 pr-4 py-2.5 shadow-sm backdrop-blur-md border rounded-xl focus:ring-1 focus:ring-blue-500/50 focus:border-blue-500/50 text-sm transition-all outline-none bg-white border-gray-200 text-gray-900 placeholder-gray-400`} />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Kecamatan filter */}
          {!isCamat && (
            <button ref={kecBtnRef}
              onClick={() => { setShowKecDropdown(v => !v); setShowKelDropdown(false); setShowTypeDropdown(false); setShowJkDropdown(false); }}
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
            onClick={() => { setShowKelDropdown(v => !v); setShowKecDropdown(false); setShowTypeDropdown(false); setShowJkDropdown(false); }}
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
            <button onClick={handleExport}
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
      {(kecFilter || kelFilter || typeFilter || jkFilter || searchTerm.trim()) && (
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
          {typeFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              {typeFilter}
              <button onClick={() => { setTypeFilter(""); setCurrentPage(1); }} className="ml-0.5 rounded-full p-0.5 hover:bg-blue-100 text-blue-400 hover:text-blue-600 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          )}
          {jkFilter && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              {jkFilter}
              <button onClick={() => { setJkFilter(""); setCurrentPage(1); }} className="ml-0.5 rounded-full p-0.5 hover:bg-blue-100 text-blue-400 hover:text-blue-600 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          )}
          {searchTerm.trim() && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              "{searchTerm}"
              <button onClick={() => { setSearchTerm(""); setCurrentPage(1); }} className="ml-0.5 rounded-full p-0.5 hover:bg-blue-100 text-blue-400 hover:text-blue-600 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          )}
          <button onClick={() => { setKecFilter(""); setKelFilter(""); setTypeFilter(""); setJkFilter(""); setSearchTerm(""); setCurrentPage(1); }} className="text-xs text-red-500 hover:text-red-700 font-medium ml-1">Reset</button>
        </div>
      )}

      {/* ── FIXED FILTER DROPDOWNS ── */}
      {showKecDropdown && (
        <div ref={kecDropdownRef} className="fixed z-[200] w-56 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-2 max-h-64 overflow-y-auto" style={{ top: getDropdownPos(kecBtnRef).top, left: getDropdownPos(kecBtnRef).left }}>
          <p className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-1">Kecamatan</p>
          <button onClick={() => { setKecFilter(""); setKelFilter(""); setShowKecDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${!kecFilter ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>Semua{!kecFilter && <Check className="w-4 h-4 text-blue-500" />}</button>
          {SURABAYA_KECAMATANS.map(k => (
            <button key={k} onClick={() => { setKecFilter(k); setKelFilter(""); setShowKecDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${kecFilter === k ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>
              {toTitleCase(k)}{kecFilter === k && <Check className="w-4 h-4 text-blue-500" />}
            </button>
          ))}
        </div>
      )}
      {showKelDropdown && (
        <div ref={kelDropdownRef} className="fixed z-[200] w-56 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-2 max-h-64 overflow-y-auto" style={{ top: getDropdownPos(kelBtnRef).top, left: getDropdownPos(kelBtnRef).left }}>
          <p className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-1">Kelurahan</p>
          <button onClick={() => { setKelFilter(""); setShowKelDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${!kelFilter ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>Semua{!kelFilter && <Check className="w-4 h-4 text-blue-500" />}</button>
          {availableKelurahans.map(k => (
            <button key={k} onClick={() => handleKelFilterSelect(k)} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${kelFilter === k ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>
              {toTitleCase(k)}{kelFilter === k && <Check className="w-4 h-4 text-blue-500" />}
            </button>
          ))}
        </div>
      )}
      {showTypeDropdown && (
        <div ref={typeDropdownRef} className="fixed z-[200] w-56 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-2 max-h-64 overflow-y-auto" style={{ top: getDropdownPos(typeBtnRef).top, left: getDropdownPos(typeBtnRef).left }}>
          <p className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-1">Tipe Data</p>
          <button onClick={() => { setTypeFilter(""); setShowTypeDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${!typeFilter ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>Semua{!typeFilter && <Check className="w-4 h-4 text-blue-500" />}</button>
          {allTypes.map(t => <button key={t} onClick={() => { setTypeFilter(t); setShowTypeDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${typeFilter === t ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>{t}{typeFilter === t && <Check className="w-4 h-4 text-blue-500" />}</button>)}
        </div>
      )}
      {showJkDropdown && (
        <div ref={jkDropdownRef} className="fixed z-[200] w-56 bg-white/95 backdrop-blur-2xl border border-gray-200 rounded-2xl shadow-2xl shadow-gray-300/40 py-2 max-h-64 overflow-y-auto" style={{ top: getDropdownPos(jkBtnRef).top, left: getDropdownPos(jkBtnRef).left }}>
          <p className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-100 mb-1">Jenis Kelamin</p>
          <button onClick={() => { setJkFilter(""); setShowJkDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${!jkFilter ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>Semua{!jkFilter && <Check className="w-4 h-4 text-blue-500" />}</button>
          {allJk.map(j => <button key={j} onClick={() => { setJkFilter(j); setShowJkDropdown(false); setCurrentPage(1); }} className={`w-full text-left px-4 py-2.5 text-sm transition-all flex items-center justify-between ${jkFilter === j ? "text-blue-600 bg-blue-50 font-semibold" : "text-gray-600 hover:bg-gray-50"}`}>{j}{jkFilter === j && <Check className="w-4 h-4 text-blue-500" />}</button>)}
        </div>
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

      {/* ── DATA TABLE ── */}
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className={`shadow-sm backdrop-blur-xl rounded-2xl border overflow-hidden ${bgTableCard}`} onClick={() => { setShowKecDropdown(false); setShowKelDropdown(false); setShowTypeDropdown(false); setShowJkDropdown(false); }}>
        <div className="overflow-x-auto dark-scrollbar pb-2">
          <table className="w-full text-left whitespace-nowrap min-w-[700px]">
            <thead className={`text-xs font-semibold ${tableHeader}`}>
              <tr>
                <th className="px-6 py-4">No</th>
                {displayCols.map(col => <th key={col} className="px-6 py-4">{renderHeaderCell(col)}</th>)}
                {(userRole === "admin_web" || (canManageGakin && activeTab === "GAKIN")) && <th className="px-6 py-4 text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className={`divide-y text-sm ${"divide-gray-100"}`}>
              {paginatedData.length > 0 ? (
                paginatedData.map((item, index) => (
                  <motion.tr key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={() => navigate(`/admin/respondent/${item.nik}`)}
                    className={`transition-colors group cursor-pointer ${rowHoverBg}`}>
                    <td className={`px-6 py-4 font-mono text-xs ${textSecondary}`}>{startIndex + index + 1}</td>
                    {displayCols.map(col => <td key={col} className="px-6 py-4">{renderCellContent(item, col)}</td>)}
                    {(userRole === "admin_web" || (canManageGakin && activeTab === "GAKIN")) && (
                      <td className="px-6 py-4 text-center">
                        <button onClick={(e) => { e.stopPropagation(); setItemToDelete(item); }} className="p-2 text-gray-500 hover:text-blue-500 hover:bg-blue-500/10 rounded-lg transition-colors group/btn">
                          <Trash2 className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                        </button>
                      </td>
                    )}
                  </motion.tr>
                ))
              ) : (
                <tr>
                  <td colSpan={displayCols.length + ((userRole === "admin_web" || (canManageGakin && activeTab === "GAKIN")) ? 2 : 1)} className={`px-6 py-16 text-center text-sm ${textSecondary}`}>
                    <div className="flex flex-col items-center justify-center gap-3"><Database className="w-10 h-10 opacity-30" /><p className="font-medium">Tidak ada data yang ditemukan.</p></div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION ── */}
        <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t ${borderCol}`}>
          <div className="flex items-center gap-3">
            <span className={`text-sm font-medium ${textSecondary}`}>Rows</span>
            <button ref={rowsBtnRef} onClick={(e) => { e.stopPropagation(); setShowRowsDropdown(!showRowsDropdown); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-white text-gray-700 shadow-sm border ${borderCol} hover:bg-gray-50 transition-all`}>
              {rowsPerPage} <ChevronDown className="w-4 h-4 text-gray-500" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
              className={`px-3 py-2 text-sm font-medium rounded-lg border shadow-sm backdrop-blur-md transition-all disabled:opacity-30 disabled:cursor-not-allowed ${btnOutline}`}>Previous</button>
            <div className="hidden sm:flex items-center gap-1">
              {getPaginationItems().map((page, idx) =>
                page === "..." ? (
                  <span key={`ellipsis-${idx}`} className={`w-9 h-9 flex items-center justify-center text-sm font-medium select-none ${textSecondary}`}>…</span>
                ) : (
                  <button key={page} onClick={() => setCurrentPage(page)}
                    className={`w-9 h-9 text-sm font-bold rounded-lg border transition-all ${currentPage === page ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/25" : btnOutline}`}>{page}</button>
                )
              )}
            </div>
            <span className={`sm:hidden text-sm font-medium px-2 ${textSecondary}`}>{currentPage} / {totalPages}</span>
            <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
              className={`px-3 py-2 text-sm font-medium rounded-lg border shadow-sm backdrop-blur-md transition-all disabled:opacity-30 disabled:cursor-not-allowed ${btnOutline}`}>Next</button>
          </div>
        </div>
      </motion.div>
    </>
  );
}