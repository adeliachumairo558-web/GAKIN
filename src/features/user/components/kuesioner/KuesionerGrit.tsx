import { AlertCircle } from "lucide-react";
import { GRIT_QUESTIONS, GRIT_LABELS } from "../../../../entities/respondent";
import type { KuesionerData } from "../../../../entities/respondent";

interface KuesionerGritProps {
  data: KuesionerData;
  setGrit: (id: number, v: number) => void;
  answered: number;
  showValidation?: boolean;
}

/** Warna tombol bergraduasi biru sesuai nomor yang dipilih (1=muda → 5=gelap) */
const getGritBtnClass = (n: number, isSelected: boolean): string => {
  if (!isSelected) return "border-gray-300 text-gray-500 hover:border-blue-400";
  const palette: Record<number, string> = {
    1: "bg-blue-200 border-blue-200 text-blue-900",
    2: "bg-blue-300 border-blue-300 text-blue-900",
    3: "bg-blue-400 border-blue-400 text-white",
    4: "bg-blue-500 border-blue-500 text-white",
    5: "bg-blue-700 border-blue-700 text-white",
  };
  return (palette[n] ?? "bg-blue-600 border-blue-600 text-white") + " shadow-md";
};

export function KuesionerGrit({ data, setGrit, answered, showValidation }: KuesionerGritProps) {
  return (
    <div className="space-y-4">
      {/* ── Petunjuk ── */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
        <h3 className="font-bold text-gray-800 text-sm mb-2">Bagian I</h3>
        <p className="text-xs text-gray-600 leading-relaxed mb-3">
          <strong>Petunjuk Pengisian</strong>
          <br />
          Pernyataan-pernyataan berikut berkaitan dengan kebiasaan atau kondisi Bapak/Ibu/Saudara/i ketika bekerja atau berusaha. Setiap pernyataan terdapat lima pilihan jawaban, yaitu:
        </p>

        <div className="grid grid-cols-1 gap-1 text-xs mb-3">
          {[
            { n: 1, label: "Tidak Sesuai",  desc: "Jika pernyataan Tidak Sesuai dengan kondisi/pengalaman Bapak/Ibu/Saudara/i",        cls: "bg-blue-50 text-blue-700" },
            { n: 2, label: "Kurang Sesuai", desc: "Jika pernyataan Kurang Sesuai dengan kondisi/pengalaman Bapak/Ibu/Saudara/i",       cls: "bg-blue-100/60 text-blue-700" },
            { n: 3, label: "Agak Sesuai",   desc: "Jika pernyataan Agak Sesuai dengan kondisi/pengalaman Bapak/Ibu/Saudara/i",         cls: "bg-blue-100 text-blue-800" },
            { n: 4, label: "Cukup Sesuai",  desc: "Jika pernyataan Cukup Sesuai dengan kondisi/pengalaman Bapak/Ibu/Saudara/i",        cls: "bg-blue-200 text-blue-800" },
            { n: 5, label: "Sangat Sesuai", desc: "Jika pernyataan Sangat Sesuai dengan kondisi/pengalaman Bapak/Ibu/Saudara/i",       cls: "bg-blue-300 text-blue-900" },
          ].map((item) => (
            <div key={item.n} className={`flex items-start gap-2 px-3 py-2 rounded-lg ${item.cls}`}>
              <span className="font-bold flex-shrink-0">{item.n}.</span>
              <div className="flex flex-col sm:flex-row sm:gap-1">
                <span className="font-bold w-[90px]">{item.label}</span>
                <span className="hidden sm:inline">:</span>
                <span>{item.desc}</span>
              </div>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-600 leading-relaxed font-semibold">
          Pilihlah (dengan menekan/mengklik pilihan) pernyataan yang paling sesuai dan menggambarkan diri Bapak/Ibu/Saudara/i.
        </p>
      </div>

      {/* ── Desktop column header ── */}
      <div className="hidden md:grid md:grid-cols-[2fr_repeat(5,52px)] gap-1 px-2 text-center">
        <div />
        {GRIT_LABELS.map((l, i) => (
          <div key={i} className="text-xs text-gray-500 leading-tight whitespace-pre-line">{l}</div>
        ))}
      </div>

      {/* ── Question rows ── */}
      {GRIT_QUESTIONS.map((q, idx) => {
        const isAnswered = !!data.grit[q.id];
        const isMissed   = showValidation && !isAnswered;
        return (
          <div
            key={q.id}
            id={`grit-q-${q.id}`}
            className={`rounded-xl border transition-all relative ${
              isMissed
                ? "border-red-300 bg-red-50/30 shadow-sm shadow-red-100"
                : isAnswered
                ? "border-blue-200 bg-blue-50/30"
                : "border-gray-100 hover:border-blue-100"
            }`}
          >
            {/* Mobile */}
            <div className="md:hidden p-3 sm:p-4">
              <p className="text-xs sm:text-sm mb-3 text-gray-700 pr-6">
                <span className="text-blue-600 font-bold mr-1">{idx + 1}.</span>{q.text}
              </p>
              <div className="flex justify-between items-center gap-1 mt-2 px-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n} type="button" onClick={() => setGrit(q.id, n)}
                    className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all hover:scale-110 ${getGritBtnClass(n, data.grit[q.id] === n)}`}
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
            <div className="hidden md:grid md:grid-cols-[2fr_repeat(5,52px)] gap-1 p-3 items-center">
              <p className="text-sm pr-8 text-gray-700">
                <span className="text-blue-600 font-semibold mr-1">{idx + 1}.</span>{q.text}
              </p>
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="flex justify-center">
                  <button
                    type="button" onClick={() => setGrit(q.id, n)}
                    className={`w-9 h-9 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all hover:scale-110 ${getGritBtnClass(n, data.grit[q.id] === n)}`}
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
        <span>{answered} dari 12 pernyataan dijawab</span>
        <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full overflow-hidden transition-all duration-500 ease-out rounded-full"
            style={{ width: `${(answered / 12) * 100}%` }}
          >
            <div className="h-full w-32 bg-gradient-to-r from-blue-300 via-blue-500 to-blue-700" />
          </div>
        </div>
      </div>
    </div>
  );
}
