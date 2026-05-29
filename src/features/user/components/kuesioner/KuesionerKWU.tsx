import { AlertCircle } from "lucide-react";
import { KWU_ITEMS, KWU_GROUPS, KWU_GROUP_LABELS, KWU_GROUP_COLORS } from "../../../../entities/respondent";
import type { KuesionerData } from "../../../../entities/respondent";
import { KWUOption } from "./KWUOption";

interface KuesionerKWUProps {
  data: KuesionerData;
  setKwu: (id: number, v: number) => void;
  answered: number;
  showValidation?: boolean;
}

export function KuesionerKWU({ data, setKwu, answered, showValidation }: KuesionerKWUProps) {
  return (
    <div className="space-y-6">
      {/* ── Petunjuk ── */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
        <h3 className="font-bold text-gray-800 text-sm mb-2">Bagian II</h3>
        <p className="text-xs text-gray-600 leading-relaxed">
          <strong>Petunjuk Pengisian</strong>
          <br />
          Pernyataan-pernyataan berikut berkaitan dengan kebiasaan atau kondisi Bapak/Ibu/Saudara/i ketika bekerja atau berusaha.{" "}
          Setiap nomor terdapat empat pernyataan. Pilihlah (dengan menekan/mengklik pada nomor pernyataan){" "}
          pernyataan yang paling sesuai dan menggambarkan diri Bapak/Ibu/Saudara/i.
        </p>
      </div>

      {/* ── Question groups ── */}
      {KWU_GROUPS.map((grp) => {
        const items = KWU_ITEMS.filter((item) => item.kategori === grp);
        return (
          <div key={grp}>
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg mb-3 bg-gradient-to-r ${KWU_GROUP_COLORS[grp]}`}>
              <span className="text-white text-xs font-bold uppercase tracking-wide">{KWU_GROUP_LABELS[grp]}</span>
            </div>
            <div className="space-y-4">
              {items.map((item) => {
                const isAnswered = !!data.kwu[item.id];
                const isMissed   = showValidation && !isAnswered;
                return (
                  <div
                    key={item.id}
                    id={`kwu-q-${item.id}`}
                    className={`relative rounded-xl border p-3 sm:p-4 transition-all ${
                      isMissed
                        ? "border-red-300 bg-red-50/30 shadow-sm shadow-red-100"
                        : isAnswered
                        ? "border-blue-100 hover:border-blue-200"
                        : "border-gray-100 hover:border-blue-100"
                    }`}
                  >
                    <div className="mb-3 pr-6">
                      <p className="text-sm font-semibold text-gray-900">
                        <span className="text-blue-600 mr-1">{item.id}.</span>{item.aspek}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.options.map((opt, optIdx) => (
                        <KWUOption
                          key={optIdx}
                          score={optIdx + 1}
                          label={opt}
                          selected={data.kwu[item.id] === optIdx + 1}
                          onChange={() => setKwu(item.id, optIdx + 1)}
                        />
                      ))}
                    </div>

                    {/* Validation warning */}
                    {isMissed && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-red-500">
                        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                        Harap pilih salah satu jawaban
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* ── Progress (bawah) ── */}
      <div className="flex items-center justify-between text-xs text-gray-500 pt-2">
        <span>{answered} dari 15 pernyataan dijawab</span>
        <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="h-full overflow-hidden transition-all duration-500 ease-out rounded-full"
            style={{ width: `${(answered / 15) * 100}%` }}
          >
            <div className="h-full w-32 bg-gradient-to-r from-blue-300 via-blue-500 to-blue-700" />
          </div>
        </div>
      </div>
    </div>
  );
}
