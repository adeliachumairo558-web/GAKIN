import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  User, Phone, CheckCircle2, X, AlertCircle,
  MapPin, BookOpen, Heart, Users, Calendar, Home, Briefcase,
} from "lucide-react";
import { SearchableSelect } from "../../../../components/shared/SearchableSelect";
import { KOTA_KABUPATEN_INDONESIA } from "../../../../data/indonesiaData"; // still used for tempatLahir
import {
  AGAMA_OPTIONS, PENDIDIKAN_OPTIONS, SUKU_OPTIONS,
  BIDANG_USAHA_OPTIONS, BIDANG_USAHA_DESKRIPSI,
  PENGHASILAN_OPTIONS, LAMA_BERUSAHA_OPTIONS, GANTI_USAHA_OPTIONS,
} from "../../../../entities/common";
import { isLoggedIn, getCurrentRole, getCurrentUserNIK, findUserByNIK, updateUser } from "../../../../services/StorageService";
import type { UserRecord } from "../../../../services/StorageService";
import { ProfileAddress } from "./ProfileAddress";

// ── Empty form default ────────────────────────────────────────────────
const emptyForm = (): Omit<UserRecord, "nik" | "fullName"> => ({
  jenisKelamin: "", tempatLahir: "", tanggalLahir: "", phone: "",
  alamatKtp: "", rtKtp: "", rwKtp: "", kelurahanKtp: "", kecamatanKtp: "",
  kotaKtp: "", provinsiKtp: "", kodePosKtp: "",
  isSurabaya: false,
  pendidikan: "", agama: "", suku: "",
  punyaUsaha: "", bidangUsaha: "", bidangUsahaLainnya: "",
  penghasilanPerHari: "", lamaBerusaha: "", gantiUsaha: "",
});

// ── Component ─────────────────────────────────────────────────────────
interface ProfileProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Profile({ isOpen, onClose }: ProfileProps) {
  const navigate   = useNavigate();
  const dateInputRef = useRef<HTMLInputElement>(null);
  const savedSnapshot = useRef<UserRecord | null>(null);

  const [formData, setFormData] = useState<UserRecord>({ nik: "", fullName: "", ...emptyForm() });
  const [isEditing, setIsEditing]             = useState(false);
  const [showSuccess, setShowSuccess]         = useState(false);
  const [isExiting, setIsExiting]             = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isAlertExiting, setIsAlertExiting]   = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [exitAction, setExitAction] = useState<'close' | 'cancelEdit' | null>(null);

  const hasChanges = () => {
    if (!savedSnapshot.current) return false;
    return JSON.stringify(formData) !== JSON.stringify(savedSnapshot.current);
  };

  // Auto-hide alerts
  useEffect(() => {
    if (validationError) {
      setIsAlertExiting(false);
      const t1 = setTimeout(() => setIsAlertExiting(true), 3500);
      const t2 = setTimeout(() => { setValidationError(null); setIsAlertExiting(false); }, 4000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [validationError]);

  useEffect(() => {
    if (showSuccess) {
      setIsExiting(false);
      const t1 = setTimeout(() => setIsExiting(true), 3500);
      const t2 = setTimeout(() => { setShowSuccess(false); setIsExiting(false); }, 4000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [showSuccess]);

  // Load user data
  useEffect(() => {
    if (!isLoggedIn() || getCurrentRole() !== "user") { navigate("/"); return; }

    const nik  = getCurrentUserNIK();
    const loadUser = async () => {
      const user = await findUserByNIK(nik);
      if (user) {
        setFormData(user);
      } else {
        navigate("/");
      }
    };
    loadUser();
  }, [navigate]);

  const update = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const showErr = (msg: string) => setValidationError(msg);

    if (!formData.tempatLahir)                  return showErr("Harap pilih Tempat Lahir!");
    if (!formData.tanggalLahir)                 return showErr("Harap isi Tanggal Lahir!");
    if (!formData.jenisKelamin)                 return showErr("Harap pilih Jenis Kelamin!");
    if (!formData.phone.trim())                 return showErr("Harap isi Nomor Telepon!");
    if (!formData.alamatKtp.trim())             return showErr("Harap isi Alamat Lengkap (KTP)!");
    if (!formData.rtKtp.trim())                 return showErr("Harap isi RT (KTP)!");
    if (!formData.rwKtp.trim())                 return showErr("Harap isi RW (KTP)!");
    if (!formData.kelurahanKtp)                 return showErr("Harap pilih Kelurahan (Alamat KTP)!");
    if (!formData.kecamatanKtp)                 return showErr("Harap pilih Kecamatan (Alamat KTP)!");
    if (!formData.kotaKtp)                      return showErr("Harap pilih Kota / Kabupaten (Alamat KTP)!");
    if (!formData.provinsiKtp)                  return showErr("Harap pilih Provinsi (Alamat KTP)!");
    if (!formData.kodePosKtp.trim())            return showErr("Harap isi Kode Pos (KTP)!");
    if (!/^\d{5}$/.test(formData.kodePosKtp))  return showErr("Kode Pos KTP harus 5 digit angka!");

    if (!formData.pendidikan)   return showErr("Harap pilih Pendidikan Terakhir!");
    if (!formData.agama)        return showErr("Harap pilih Agama!");
    if (!formData.suku)         return showErr("Harap pilih Suku!");
    if (!formData.punyaUsaha)   return showErr("Harap pilih Punya Usaha!");
    if (formData.punyaUsaha === "ya") {
      if (!formData.bidangUsaha)                                      return showErr("Harap pilih Bidang Usaha!");
      if (formData.bidangUsaha === "Lainnya" && !formData.bidangUsahaLainnya?.trim())
                                                                      return showErr("Harap sebutkan bidang usaha Anda!");
      if (!formData.penghasilanPerHari)                               return showErr("Harap pilih Penghasilan!");
      if (!formData.lamaBerusaha)                                     return showErr("Harap pilih Lama Berusaha!");
      if (!formData.gantiUsaha)                                       return showErr("Harap pilih Berapa Kali Ganti Usaha!");
    }

    await updateUser(formData.nik, formData);
    setIsEditing(false);
    setShowSuccess(true);
  };

  const handleCancelEditClick = () => {
    if (!hasChanges()) {
      // Tidak ada perubahan, langsung batal tanpa konfirmasi
      if (savedSnapshot.current) setFormData(savedSnapshot.current);
      setIsEditing(false);
      return;
    }
    setExitAction('cancelEdit');
    setShowExitConfirm(true);
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      // Simpan snapshot saat mulai edit
      savedSnapshot.current = { ...formData };
    }
    setIsEditing(!isEditing);
  };

  const handleClose = () => {
    if (isEditing && hasChanges()) {
      setExitAction('close');
      setShowExitConfirm(true);
    } else if (isEditing) {
      // Edit mode tapi tidak ada perubahan, langsung tutup
      if (savedSnapshot.current) setFormData(savedSnapshot.current);
      setIsEditing(false);
      onClose();
    } else {
      onClose();
    }
  };

  // ── Styles ────────────────────────────────────────────────────────────
  const inputClass = isEditing
    ? "block w-full px-3 py-3 border border-blue-200/50 bg-white/50 backdrop-blur-md rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors text-sm shadow-sm placeholder:text-gray-400"
    : "block w-full px-3 py-3 border border-transparent bg-white/30 backdrop-blur-sm rounded-lg text-gray-700 font-medium text-sm shadow-sm cursor-default";
  const inputNoIconClass = inputClass; // Just alias for ProfileAddress
  const selectClass = isEditing
    ? "block w-full px-3 py-3 border border-blue-200/50 bg-white/50 backdrop-blur-md rounded-lg focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors text-sm appearance-none shadow-sm"
    : "block w-full px-3 py-3 border border-transparent bg-white/30 backdrop-blur-sm rounded-lg text-gray-700 font-medium text-sm appearance-none shadow-sm cursor-default";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1.5";


  // ── Render (Modal) ──────────────────────────────────────────
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          {/* Backdrop Blur */}
          <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={handleClose} />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 30, filter: "blur(5px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.9, y: 20, filter: "blur(5px)" }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="relative w-full max-w-3xl max-h-[90vh] flex flex-col bg-white/70 backdrop-blur-xl border border-white/50 shadow-2xl rounded-2xl overflow-hidden"
          >

          {/* Header */}
          <div className="flex flex-col sm:flex-row items-center justify-between p-6 border-b border-white/40 bg-white/40 gap-4">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center justify-center w-14 h-14 bg-white/50 backdrop-blur-md border border-white/60 shadow-sm rounded-full">
                <User className="w-7 h-7 text-blue-900" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-0.5">Profil Pengguna</h1>
                <p className="text-gray-600 text-xs">Informasi data diri Anda</p>
              </div>
            </div>
            <motion.div layout className="flex items-center gap-3 w-full sm:w-auto">
              <motion.button layout type="button" onClick={isEditing ? handleCancelEditClick : handleToggleEdit}
                className={`w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm border focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 ${isEditing
                  ? 'bg-gray-100/80 text-gray-600 hover:bg-gray-200 border-gray-200/50 backdrop-blur-sm'
                  : 'bg-blue-600/90 text-white hover:bg-blue-700 border-blue-600/50 backdrop-blur-sm shadow-blue-600/20 hover:scale-[1.02]'}`}>
                {isEditing ? "Batal Edit" : "Edit Profil"}
              </motion.button>
              
              <AnimatePresence mode="popLayout">
                {isEditing && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.5, y: -20, filter: "blur(4px)" }}
                    animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.5, y: 20, filter: "blur(4px)" }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    type="submit" form="profile-form"
                    className="w-full sm:w-auto px-5 py-2 bg-green-600/90 backdrop-blur-sm shadow-md shadow-green-600/20 border border-green-500/50 text-white rounded-xl text-sm font-bold hover:bg-green-700 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all"
                  >
                    Simpan
                  </motion.button>
                )}
              </AnimatePresence>

              <motion.button layout onClick={handleClose}
                className="p-2 text-gray-500 hover:bg-gray-200/50 hover:text-blue-600 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </motion.button>
            </motion.div>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto">
            <form id="profile-form" onSubmit={handleSubmit} className="space-y-8 pb-4" noValidate>

              {/* Data Diri */}
              <div>
                <h2 className="text-base font-semibold text-blue-900 border-b border-blue-100 pb-2 mb-4 flex items-center gap-2">
                  <User className="w-4 h-4" /> Data Diri
                </h2>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>NIK (Tidak dapat diubah)</label>
                      <input type="text" value={formData.nik}
                        className={inputClass + (isEditing ? " opacity-50 cursor-not-allowed bg-white/40" : "")} disabled />
                    </div>
                    <div>
                      <label className={labelClass}>Nama Lengkap (Tidak dapat diubah)</label>
                      <input type="text" value={formData.fullName}
                        className={inputClass + (isEditing ? " opacity-50 cursor-not-allowed bg-white/40" : "")} disabled />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Tempat Lahir {isEditing && !formData.isSurabaya && <span className="text-blue-600">*</span>}</label>
                      {!isEditing || formData.isSurabaya ? (
                        <input type="text" value={formData.tempatLahir} className={inputNoIconClass + (isEditing && formData.isSurabaya ? " bg-slate-50/50 text-gray-400 cursor-not-allowed" : "")} disabled />
                      ) : (
                        <SearchableSelect options={KOTA_KABUPATEN_INDONESIA} value={formData.tempatLahir}
                          onChange={(v) => update("tempatLahir", v)} placeholder="Pilih kota/kabupaten"
                          required />
                      )}
                    </div>
                    <div>
                      <label className={labelClass}>Tanggal Lahir {isEditing && !formData.isSurabaya && <span className="text-blue-600">*</span>}</label>
                      <div className={`${!isEditing || formData.isSurabaya ? '' : 'cursor-pointer'}`} onClick={() => {
                        if (!isEditing || formData.isSurabaya) return;
                        try { dateInputRef.current?.showPicker(); } catch { dateInputRef.current?.focus(); }
                      }}>
                        <input ref={dateInputRef} type="date" value={formData.tanggalLahir}
                          onChange={(e) => update("tanggalLahir", e.target.value)}
                          className={inputClass + (isEditing && !formData.isSurabaya ? " cursor-pointer" : "") + (isEditing && formData.isSurabaya ? " bg-slate-50/50 text-gray-400 cursor-not-allowed" : "")}
                          max={new Date().toISOString().split("T")[0]}
                          required={isEditing && !formData.isSurabaya} disabled={!isEditing || formData.isSurabaya} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Nomor Telepon {isEditing && <span className="text-blue-600">*</span>}</label>
                      <input type="tel" value={formData.phone} onChange={(e) => update("phone", e.target.value)}
                        className={inputClass} placeholder="08xxxxxxxxxx" required={isEditing} disabled={!isEditing} />
                    </div>
                    <div>
                      <label className={labelClass}>Jenis Kelamin {isEditing && !formData.isSurabaya && <span className="text-blue-600">*</span>}</label>
                      <select value={formData.jenisKelamin} onChange={(e) => update("jenisKelamin", e.target.value)}
                        className={selectClass + (isEditing && formData.isSurabaya ? " bg-slate-50/50 text-gray-400 cursor-not-allowed" : "")} required={isEditing && !formData.isSurabaya} disabled={!isEditing || formData.isSurabaya}>
                        <option value="">Pilih</option>
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Alamat KTP */}
              <div>
                <h2 className="text-base font-semibold text-blue-900 border-b border-blue-100 pb-2 mb-4 flex items-center gap-2">
                  <Home className="w-4 h-4" /> Alamat Sesuai KTP
                </h2>
                <ProfileAddress
                  formData={formData} update={update} isEditing={isEditing}
                  prefix="Ktp" disabledSection={false}
                  labelClass={labelClass} inputClass={inputClass} inputNoIconClass={inputNoIconClass}
                />
              </div>

              {/* Alamat KTP (Domisili dihapus) */}

              {/* Informasi Tambahan */}
              <div>
                <h2 className="text-base font-semibold text-blue-900 border-b border-blue-100 pb-2 mb-4 flex items-center gap-2">
                  <BookOpen className="w-4 h-4" /> Informasi Tambahan
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Pendidikan Terakhir {isEditing && <span className="text-blue-600">*</span>}</label>
                    {!isEditing ? (
                      <input type="text" value={formData.pendidikan} className={inputNoIconClass} disabled />
                    ) : (
                      <SearchableSelect options={PENDIDIKAN_OPTIONS} value={formData.pendidikan}
                        onChange={(v) => update("pendidikan", v)} placeholder="Pilih Pendidikan"
                        required />
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Agama {isEditing && <span className="text-blue-600">*</span>}</label>
                    {!isEditing ? (
                      <input type="text" value={formData.agama} className={inputNoIconClass} disabled />
                    ) : (
                      <SearchableSelect options={AGAMA_OPTIONS} value={formData.agama}
                        onChange={(v) => update("agama", v)} placeholder="Pilih Agama"
                        required />
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Suku {isEditing && <span className="text-blue-600">*</span>}</label>
                    {!isEditing ? (
                      <input type="text" value={formData.suku} className={inputNoIconClass} disabled />
                    ) : (
                      <SearchableSelect options={SUKU_OPTIONS} value={formData.suku}
                        onChange={(v) => update("suku", v)} placeholder="Pilih Suku"
                        required />
                    )}
                  </div>
                </div>
              </div>

              {/* Bidang Usaha */}
              <div>
                <h2 className="text-base font-semibold text-blue-900 border-b border-blue-100 pb-2 mb-4 flex items-center gap-2">
                  <Briefcase className="w-4 h-4" /> Bidang Usaha
                </h2>
                <div className="mb-4">
                  <label className={labelClass}>Apakah Anda memiliki bidang usaha? {isEditing && <span className="text-blue-600">*</span>}</label>
                  <div className="flex items-center gap-6 pt-1">
                    {["ya", "tidak"].map((v) => (
                      <label key={v} className={`flex items-center gap-2 group ${!isEditing ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}>
                        <input type="radio" name="punyaUsahaProfile" value={v}
                          checked={formData.punyaUsaha === v} disabled={!isEditing}
                          onChange={() => {
                            if (v === "tidak") {
                              setFormData((prev) => ({
                                ...prev, punyaUsaha: "tidak",
                                bidangUsaha: "", penghasilanPerHari: "", lamaBerusaha: "", gantiUsaha: "", bidangUsahaLainnya: "",
                              }));
                            } else { update("punyaUsaha", v); }
                          }}
                          className="w-4 h-4 text-blue-600 border-gray-300 focus:ring-blue-600 disabled:opacity-70 bg-white" />
                        <span className="text-sm text-gray-700">{v === "ya" ? "Ya, saya punya" : "Tidak"}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {formData.punyaUsaha === "ya" && (
                  <div className="space-y-4 bg-slate-50/50 rounded-xl p-5 border border-blue-100">
                    <div>
                      <label className={labelClass}>Bidang Usaha <span className="text-blue-600">*</span></label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {BIDANG_USAHA_OPTIONS.map((opt) => (
                          <label key={opt}
                            className={`flex flex-col items-center justify-center text-center p-3 rounded-xl border-2 transition-all text-sm ${formData.bidangUsaha === opt
                              ? (isEditing ? "border-blue-600 bg-slate-50 text-blue-900 shadow-sm font-semibold" : "border-blue-400/50 bg-white/40 text-blue-900 shadow-sm font-semibold")
                              : (isEditing ? "border-white/50 bg-white hover:border-blue-300 text-gray-600 cursor-pointer" : "border-transparent bg-white/20 text-gray-500 cursor-default")
                            }`}>
                            <input type="radio" name="bidangUsahaProfile" value={opt}
                              checked={formData.bidangUsaha === opt} disabled={!isEditing}
                              onChange={(e) => update("bidangUsaha", e.target.value)} className="sr-only" />
                            <span className="font-medium">{opt}</span>
                            <span className="text-[11px] text-gray-400 mt-0.5 leading-tight">{BIDANG_USAHA_DESKRIPSI[opt]}</span>
                          </label>
                        ))}
                      </div>
                      {formData.bidangUsaha === "Lainnya" && (
                        <div className="mt-3">
                          <label className={labelClass}>Sebutkan bidang usaha Anda {isEditing && <span className="text-blue-600">*</span>}</label>
                          <input type="text" value={formData.bidangUsahaLainnya || ""}
                            onChange={(e) => update("bidangUsahaLainnya", e.target.value)}
                            className={inputNoIconClass} placeholder="Contoh: Fotografi, Percetakan, dll"
                            required={isEditing} disabled={!isEditing} />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className={labelClass}>Penghasilan Bersih / Hari {isEditing && <span className="text-blue-600">*</span>}</label>
                      {!isEditing ? (
                        <input type="text" value={formData.penghasilanPerHari} className={inputNoIconClass} disabled />
                      ) : (
                        <SearchableSelect options={PENGHASILAN_OPTIONS} value={formData.penghasilanPerHari}
                          onChange={(v) => update("penghasilanPerHari", v)} placeholder="Pilih rentang penghasilan"
                          showSearch={false} required />
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className={labelClass}>Lama Berusaha {isEditing && <span className="text-blue-600">*</span>}</label>
                        {!isEditing ? (
                          <input type="text" value={formData.lamaBerusaha} className={inputNoIconClass} disabled />
                        ) : (
                          <SearchableSelect options={LAMA_BERUSAHA_OPTIONS} value={formData.lamaBerusaha}
                            onChange={(v) => update("lamaBerusaha", v)} placeholder="Pilih" showSearch={false} required />
                        )}
                      </div>
                      <div>
                        <label className={labelClass}>Berapa Kali Ganti Usaha {isEditing && <span className="text-blue-600">*</span>}</label>
                        {!isEditing ? (
                          <input type="text" value={formData.gantiUsaha} className={inputNoIconClass} disabled />
                        ) : (
                          <SearchableSelect options={GANTI_USAHA_OPTIONS} value={formData.gantiUsaha}
                            onChange={(v) => update("gantiUsaha", v)} placeholder="Pilih" showSearch={false} required />
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

            </form>
          </div>

      {/* Success Alert */}
      <AnimatePresence>
        {showSuccess && (
          <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[200] w-[90%] max-w-sm transition-all duration-500 ${isExiting ? 'opacity-0 -translate-y-8 blur-sm scale-95' : 'opacity-100'}`}>
            <div className="bg-white border border-green-200 shadow-[0_10px_40px_-10px_rgba(34,197,94,0.3)] rounded-2xl p-4 flex items-start gap-4">
              <div className="p-2 rounded-xl bg-green-100 border border-green-200 flex-shrink-0">
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-green-900 font-bold text-sm mb-1">Data Tersimpan</h3>
                <p className="text-gray-600 text-xs font-medium">Data diri Anda berhasil disimpan.</p>
              </div>
              <button type="button" onClick={() => setIsExiting(true)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Error Alert */}
      {validationError && (
        <div className={`fixed top-6 left-1/2 -translate-x-1/2 z-[200] w-[90%] max-w-sm transition-all duration-500 ${isAlertExiting ? 'opacity-0 -translate-y-8 blur-sm scale-95' : 'opacity-100'}`}>
          <div className="bg-white border border-red-200 shadow-[0_10px_40px_-10px_rgba(239,68,68,0.3)] rounded-2xl p-4 flex items-start gap-4">
            <div className="p-2 rounded-xl bg-red-100 border border-red-200 flex-shrink-0">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-red-900 font-bold text-sm mb-1">Validasi Gagal!</h3>
              <p className="text-gray-600 text-xs font-medium">{validationError}</p>
            </div>
            <button type="button" onClick={() => setIsAlertExiting(true)} className="text-gray-400 hover:text-gray-600 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Exit Confirm Modal */}
      <AnimatePresence>
        {showExitConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/20"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] overflow-hidden relative"
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="p-3 bg-blue-100/50 text-blue-600 rounded-2xl border border-blue-200/50">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-gray-900 leading-tight">Apakah Anda<br/>yakin?</h3>
              </div>
              <p className="text-gray-600 mb-6 font-medium text-sm">
                Terdapat perubahan yang belum disimpan. Apabila Anda {exitAction === 'close' ? 'keluar' : 'membatalkan edit'}, perubahan data tersebut akan diabaikan dan kembali seperti semula.
              </p>
              <div className="flex gap-3 justify-end items-center">
                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 font-semibold rounded-xl transition-colors text-sm w-full"
                >
                  Pikir Kembali
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowExitConfirm(false);
                    const user = await findUserByNIK(formData.nik);
                    if (user) { setFormData(user); }
                    setIsEditing(false);
                    if (exitAction === 'close') {
                      onClose();
                    }
                  }}
                  className="px-4 py-2.5 bg-blue-600/90 text-white hover:bg-blue-700 font-bold rounded-xl shadow-md transition-colors text-sm w-full"
                >
                  Ya, {exitAction === 'close' ? 'Keluar' : 'Batalkan'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
