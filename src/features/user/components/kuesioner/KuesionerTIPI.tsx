import { AlertCircle } from "lucide-react";
import { TIPI_QUESTIONS } from "../../../../entities/respondent";
import type { KuesionerData } from "../../../../entities/respondent";

interface KuesionerTIPIProps {
  data: KuesionerData;
  setTipi: (id: number, v: number) => void;
  answered: number;
  showValidation?: boolean;
}

/** Label kolom untuk 7 pilihan TIPI */
const TIPI_COL_LABELS = [
  "Sangat\nTidak\nSesuai",
  "Tidak\nSesuai",
  "Agak\nTidak\nSesuai",
  "Netral",
  "Agak\nSesuai",
  "Sesuai",
  "Sangat\nSesuai",
];

/** Warna tombol bergraduasi biru sesuai nomor pilihan (1=muda → 7=gelap) */
const getTipiBtnClass = (n: number, isSelected: boolean): string => {
  if (!isSelected) return "border-gray-300 text-gray-500 hover:border-blue-400";
  const palette: Record<number, string> = {
    1: "bg-blue-100 border-blue-100 text-blue-900",
    2: "bg-blue-200 border-blue-200 text-blue-900",
    3: "bg-blue-300 border-blue-300 text-blue-800",
    4: "bg-blue-400 border-blue-400 text-white",
    5: "bg-blue-500 border-blue-500 text-white",
    6: "bg-blue-600 border-blue-600 text-white",
    7: "bg-blue-800 border-blue-800 text-white",
  };
  return (palette[n] ?? "bg-blue-700 border-blue-700 text-white") + " shadow-md";
};

export function KuesionerTIPI({ data, setTipi, answered, showValidation }: KuesionerTIPIProps) {
  return (
    <div className="space-y-5">
      {/* ── Petunjuk ── */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
        <h3 className="font-bold text-gray-800 text-sm mb-2">Bagian III</h3>
        <p className="text-xs text-gray-600 leading-relaxed mb-3">
          <strong>Petunjuk Pengisian</strong>
          <br />
          Berikut ini adalah sepuluh pernyataan yang menggambarkan ciri/karakter seseorang. Setiap pernyataan memiliki tujuh pilihan jawaban.{" "}
          Pilihlah (dengan menekan/mengklik) nomor jawaban yang paling sesuai/paling menggambarkan diri Bapak/Ibu/Saudara/i.{" "}
          Bapak/Ibu/Saudara/i diharapkan tetap memberikan penilaian pada pasangan sifat/kepribadian tersebut, meskipun terdapat salah satu sifat/kepribadian yang lebih sesuai dengan diri anda dibandingkan yang lain.
        </p>
        <p className="text-xs text-gray-600 leading-relaxed mb-2">
          Berikut penjelasan untuk setiap pilihan jawaban:
        </p>
        <div className="grid grid-cols-1 gap-1 text-xs mb-3">
          {[
            { n: 1, label: "Sangat Tidak Sesuai", desc: "Jika pernyataan Sangat Tidak Sesuai dengan sifat/kepribadian Bapak/Ibu/Saudara/i",  cls: "bg-blue-50 text-blue-700" },
            { n: 2, label: "Tidak Sesuai",        desc: "Jika pernyataan Tidak Sesuai dengan sifat/kepribadian Bapak/Ibu/Saudara/i",         cls: "bg-blue-100/50 text-blue-700" },
            { n: 3, label: "Agak Tidak Sesuai",   desc: "Jika pernyataan Kurang Sesuai dengan sifat/kepribadian Bapak/Ibu/Saudara/i",        cls: "bg-blue-100/80 text-blue-700" },
            { n: 4, label: "Netral",              desc: "Jika Bapak/Ibu/Saudara/i Tidak Yakin pernyataan menggambarkan sifat/kepribadian",   cls: "bg-blue-100 text-blue-800" },
            { n: 5, label: "Agak Sesuai",         desc: "Jika pernyataan Agak Sesuai dengan sifat/kepribadian Bapak/Ibu/Saudara/i",          cls: "bg-blue-200/60 text-blue-800" },
            { n: 6, label: "Sesuai",              desc: "Jika pernyataan Cukup Sesuai dengan sifat/kepribadian Bapak/Ibu/Saudara/i",         cls: "bg-blue-200 text-blue-900" },
            { n: 7, label: "Sangat Sesuai",       desc: "Jika pernyataan Sangat Sesuai dengan sifat/kepribadian Bapak/Ibu/Saudara/i",        cls: "bg-blue-300 text-blue-900" },
          ].map((item) => (
            <div key={item.n} className={`flex items-start gap-2 px-3 py-2 rounded-lg ${item.cls}`}>
              <span className="font-bold flex-shrink-0">{item.n}.</span>
              <div className="flex flex-col md:flex-row md:gap-1">
                <span className="font-bold w-[130px]">{item.label}</span>
                <span className="hidden md:inline">:</span>
                <span>{item.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xl font-bold text-gray-800 my-4 uppercase tracking-wide">Saya adalah seseorang yang:</p>

      {/* ── Desktop column header ── */}
      <div className="hidden lg:grid lg:grid-cols-[2fr_repeat(7,44px)] gap-1 px-2 text-center">
        <div />
        {TIPI_COL_LABELS.map((l, i) => (
          <div key={i} className="text-xs text-gray-500 leading-tight whitespace-pre-line">{l}</div>
        ))}
      </div>

      {/* ── Question rows ── */}
      {TIPI_QUESTIONS.map((q, idx) => {
        const isUF      = q.id >= 6;
        const isAnswered = !!data.tipi[q.id];
        const isMissed   = showValidation && !isAnswered;
        return (
          <div
            key={q.id}
            id={`tipi-q-${q.id}`}
            className={`rounded-xl border transition-all relative ${
              isMissed
                ? "border-red-300 bg-red-50/30 shadow-sm shadow-red-100"
                : isAnswered
                ? "border-blue-200 bg-blue-50/30"
                : "border-gray-100 hover:border-blue-100"
            }`}
          >
            {/* Mobile */}
            <div className="lg:hidden p-3 sm:p-4">
              <p className="text-xs sm:text-sm text-gray-700 mb-1 pr-6">
                <span className={`font-bold mr-1 ${isUF ? "text-blue-500" : "text-blue-600"}`}>{idx + 1}.</span>
                {q.text}
              </p>
              <div className="flex justify-between gap-1 mt-2">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n} type="button" onClick={() => setTipi(q.id, n)}
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center text-xs sm:text-sm font-bold transition-all hover:scale-110 ${getTipiBtnClass(n, data.tipi[q.id] === n)}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex justify-between mt-1.5">
                <span className="text-[10px] sm:text-xs text-gray-500 font-medium">Sangat Tidak Sesuai</span>
                <span className="text-[10px] sm:text-xs text-gray-500 font-medium">Sangat Sesuai</span>
              </div>
            </div>

            {/* Desktop */}
            <div className="hidden lg:grid lg:grid-cols-[2fr_repeat(7,44px)] gap-1 p-3 items-center">
              <p className="text-sm text-gray-700 pr-8">
                <span className={`font-semibold mr-1 ${isUF ? "text-blue-500" : "text-blue-600"}`}>{idx + 1}.</span>
                {q.text}
              </p>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <div key={n} className="flex justify-center">
                  <button
                    type="button" onClick={() => setTipi(q.id, n)}
                    className={`w-9 h-9 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all hover:scale-110 ${getTipiBtnClass(n, data.tipi[q.id] === n)}`}
                  >
                    {n}
                  </button>
                </div>
              ))}
            </div>

            {/* Validation warning */}
            {isMissed && (
              <div className="px-3 pb-2.5 flex items-center gap-1.5 text-xs text-red-500">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                Harap pilih salah satu jawaban
              </div>
            )}
          </div>
        );
      })}

      {/* ── Progress (bawah) ── */}
      <div className="flex items-center justify-between text-xs text-gray-500 pt-2">
        <span>{answered} dari 10 pernyataan dijawab</span>
        <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full overflow-hidden transition-all duration-500 ease-out rounded-full"
            style={{ width: `${(answered / 10) * 100}%` }}
          >
            <div className="h-full w-32 bg-gradient-to-r from-blue-300 via-blue-500 to-blue-700" />
          </div>
        </div>
      </div>
    </div>
  );
}
