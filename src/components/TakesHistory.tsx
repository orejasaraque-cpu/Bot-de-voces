import { useState } from "react";
import { Download, Play, Search, Trash2, Volume2 } from "lucide-react";
import { GeneratedTake } from "../types/voice";
import WaveformPlayer from "./WaveformPlayer";

interface TakesHistoryProps {
  takes: GeneratedTake[];
  onLoadScript: (take: GeneratedTake) => void;
  onDeleteTake: (id: string) => void;
  onGoToStudio: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-ES", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function TakesHistory({
  takes,
  onLoadScript,
  onDeleteTake,
  onGoToStudio,
}: TakesHistoryProps) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    takes[0]?.id ?? null
  );

  const filtered = takes.filter((t) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.voiceName.toLowerCase().includes(q) ||
      t.fullScript.toLowerCase().includes(q)
    );
  });

  const activeTake =
    filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  if (takes.length === 0) {
    return (
      <div className="bg-[#13161C] border border-[#232833] rounded-xl p-10 text-center max-w-xl mx-auto mt-8">
        <div className="w-11 h-11 rounded-lg bg-[#1C2029] border border-[#2C3240] flex items-center justify-center mx-auto mb-4 text-[#9CA3AF]">
          <Volume2 className="w-5 h-5" />
        </div>
        <h2 className="text-lg font-semibold text-[#F3F4F6]">
          Aún no hay tomas guardadas
        </h2>
        <p className="text-sm text-[#9CA3AF] mt-2 leading-relaxed">
          Cada locución que generes en el estudio quedará archivada aquí para
          volver a escucharla, reutilizar su guion o descargar el archivo WAV.
        </p>
        <button
          type="button"
          onClick={onGoToStudio}
          className="mt-6 px-4 py-2.5 text-sm font-medium bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors whitespace-nowrap"
        >
          Ir al Estudio de Guion
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#F3F4F6]">
            Historial de Tomas
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-0.5">
            {takes.length} {takes.length === 1 ? "locución grabada" : "locuciones grabadas"} en este navegador
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por guion o voz..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#13161C] border border-[#232833] rounded-lg text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>

      {activeTake && (
        <WaveformPlayer
          audioUrl={activeTake.audioUrl}
          title={activeTake.title}
          voiceLabel={`${activeTake.voiceName} (${activeTake.baseVoice})`}
          durationHint={activeTake.durationSeconds}
          filename={`${activeTake.voiceName.toLowerCase().replace(/\s+/g, "-")}.wav`}
        />
      )}

      <div className="bg-[#13161C] border border-[#232833] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#232833] text-xs font-medium text-[#9CA3AF]">
                <th className="py-3 px-4">Toma / Extracto</th>
                <th className="py-3 px-4">Voz</th>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4 text-right">Duración</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E222D] text-sm">
              {filtered.map((take) => {
                const isSelected = activeTake?.id === take.id;
                return (
                  <tr
                    key={take.id}
                    onClick={() => setSelectedId(take.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-[#1A1E28]" : "hover:bg-[#171A22]"
                    }`}
                  >
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-medium text-[#F3F4F6] truncate">
                        {take.title}
                      </div>
                      <div className="text-xs text-[#9CA3AF] truncate mt-0.5">
                        {take.scriptPreview}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-[#D1D5DB]">
                      {take.voiceName}{" "}
                      <span className="text-[#6B7280]">· {take.baseVoice}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-[#9CA3AF] tabular-nums">
                      {formatDate(take.createdAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono text-xs text-[#D1D5DB] tabular-nums">
                      {formatDuration(take.durationSeconds)}
                    </td>
                    <td
                      className="py-3 px-4 whitespace-nowrap text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedId(take.id)}
                          className="p-2 rounded-md text-[#D1D5DB] hover:bg-[#232833] hover:text-white transition-colors"
                          title="Cargar en reproductor"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onLoadScript(take)}
                          className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#D1D5DB] hover:bg-[#232833] hover:text-white transition-colors"
                        >
                          Abrir guion
                        </button>
                        <a
                          href={take.audioUrl}
                          download={`${take.voiceName.toLowerCase().replace(/\s+/g, "-")}.wav`}
                          className="p-2 rounded-md text-[#D1D5DB] hover:bg-[#232833] hover:text-white transition-colors"
                          title="Descargar WAV"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDeleteTake(take.id)}
                          className="p-2 rounded-md text-[#9CA3AF] hover:bg-rose-950/60 hover:text-rose-400 transition-colors"
                          title="Eliminar toma"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-sm text-[#9CA3AF]"
                  >
                    No hay resultados para "{query}".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
