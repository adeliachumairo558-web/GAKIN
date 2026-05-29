// Extracted from Kuesioner.tsx — Plain radio option for KWU questions
// Warna tombol bergraduasi biru sesuai skor (1=muda → 4=gelap)

const getScoreColor = (score: number): string => {
  const palette: Record<number, string> = {
    1: "border-blue-300 bg-blue-200 text-blue-900 shadow-md transform scale-[1.02]",
    2: "border-blue-400 bg-blue-400 text-white shadow-md transform scale-[1.02]",
    3: "border-blue-600 bg-blue-600 text-white shadow-md transform scale-[1.02]",
    4: "border-blue-800 bg-blue-800 text-white shadow-md transform scale-[1.02]",
  };
  return palette[score] ?? "border-blue-700 bg-blue-700 text-white shadow-md transform scale-[1.02]";
};

export function KWUOption({ score, label, selected, onChange }: {
  score: number; label: string; selected: boolean; onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`w-full text-left p-3 rounded-lg border-2 transition-all ${
        selected
          ? getScoreColor(score)
          : "border-gray-200 hover:border-blue-400 hover:bg-blue-50/50"
      }`}
    >
      <div className="flex items-start gap-2">
        <div
          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
            selected ? "border-white" : "border-gray-300"
          }`}
        >
          {selected && <div className="w-2.5 h-2.5 rounded-full bg-white" />}
        </div>
        <p className={`text-xs leading-relaxed ${selected ? "font-bold" : "text-gray-700"} ${
          selected && score <= 1 ? "text-blue-900" : selected ? "text-white" : ""
        }`}>{label}</p>
      </div>
    </button>
  );
}
