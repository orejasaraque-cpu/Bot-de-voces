import { useEffect, useState } from "react";
import {
  AudioLines,
  ChevronDown,
  Copy,
  Download,
  Filter,
  History,
  Loader2,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { BASE_VOICE_OPTIONS, EXPANDED_VOICE_PROFILES, DEFAULT_SINGLE_SCRIPT, DEFAULT_DUAL_SCRIPT } from "./data/defaultVoices";
import { BaseVoiceName, GeneratedTake, StudioMode, TtsModelId, VoicePacing, VoiceProfile } from "./types/voice";
import { base64ToBlobUrl, deleteTakeFromDb, loadActiveVoiceId, loadDraftScript, loadTakesFromDb, loadVoiceProfiles, saveActiveVoiceId, saveDraftScript, saveTakeToDb, saveVoiceProfiles } from "./utils/storage";
import WaveformPlayer from "./components/WaveformPlayer";
import VoiceDesigner from "./components/VoiceDesigner";
import TakesHistory from "./components/TakesHistory";

export default function App() {
  const [nav, setNav] = useState<"studio" | "designer" | "history">("studio");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profiles, setProfiles] = useState<VoiceProfile[]>(() => {
    const saved = loadVoiceProfiles();
    return saved.length >= EXPANDED_VOICE_PROFILES.length ? saved : EXPANDED_VOICE_PROFILES;
  });
  const [activeVoiceId, setActiveVoiceId] = useState<string>(() => loadActiveVoiceId());
  const [secondaryVoiceId, setSecondaryVoiceId] = useState<string>(() => profiles[1]?.id ?? profiles[0].id);

  const [mode, setMode] = useState<StudioMode>("single");
  const [script, setScript] = useState<string>(() => loadDraftScript() ?? DEFAULT_SINGLE_SCRIPT);
  const [takeTitle, setTakeTitle] = useState<string>("Narración YouTube");
  const [model, setModel] = useState<TtsModelId>("gemini-3.8-flash-tts");
  const [pacingOverride, setPacingOverride] = useState<VoicePacing | null>(null);

  const [takes, setTakes] = useState<GeneratedTake[]>([]);
  const [currentTake, setCurrentTake] = useState<GeneratedTake | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDeleteTake = (id: string) => {
    setTakes((prev) => prev.filter((t) => t.id !== id));
    if (currentTake?.id === id) setCurrentTake(null);
    deleteTakeFromDb(id);
  };

  const activeVoice = profiles.find((p) => p.id === activeVoiceId) ?? profiles[0];
  const secondaryVoice = profiles.find((p) => p.id === secondaryVoiceId) ?? profiles[1] ?? profiles[0];

  useEffect(() => { saveVoiceProfiles(profiles); }, [profiles]);
  useEffect(() => { saveActiveVoiceId(activeVoiceId); }, [activeVoiceId]);
  useEffect(() => { saveDraftScript(script); }, [script]);

  useEffect(() => {
    loadTakesFromDb().then((loaded) => {
      if (loaded.length > 0) {
        setTakes(loaded);
        setCurrentTake((prev) => prev ?? loaded[0]);
      }
    });
  }, []);

  const handleGenerateAudio = async () => {
    if (!script.trim()) {
      setErrorMsg("Escribe o pega un guion antes de generar el audio.");
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script,
          mode,
          model: mode === "dual" ? "gemini-3.8-flash-tts" : model,
          baseVoice: activeVoice.baseVoice,
          stylePrompt: activeVoice.stylePrompt,
          pacing: pacingOverride ?? activeVoice.pacing,
          speaker2: mode === "dual" ? {
            baseVoice: secondaryVoice.baseVoice,
            stylePrompt: secondaryVoice.stylePrompt,
          } : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al generar la locución.");

      const audioUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || "audio/wav");
      const cleanPreview = script.trim().replace(/\s+/g, " ").slice(0, 110);
      const nextTake: GeneratedTake = {
        id: `take-${Date.now()}`,
        title: takeTitle.trim() || `Toma ${new Date().toLocaleTimeString()}`,
        scriptPreview: cleanPreview,
        fullScript: script,
        voiceId: activeVoice.id,
        voiceName: mode === "dual" ? `${activeVoice.name} + ${secondaryVoice.name}` : activeVoice.name,
        baseVoice: activeVoice.baseVoice,
        mode,
        modelUsed: data.modelUsed || model,
        durationSeconds: data.durationSeconds || 0,
        audioUrl,
        createdAt: new Date().toISOString(),
      };

      setCurrentTake(nextTake);
      setTakes((prev) => [nextTake, ...prev]);
      await saveTakeToDb(nextTake, data.audioBase64, data.mimeType || "audio/wav");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error inesperado al generar audio.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0E1117] text-[#FAFAFA] flex font-sans selection:bg-rose-600/30">
      {/* ElevenLabs-style Top Navigation Header */}
      <header className="fixed top-0 left-0 right-0 h-14 bg-[#13161F] border-b border-[#232838] z-40 px-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <AudioLines className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base tracking-tight text-white">
              VozStudio <span className="text-xs px-2 py-0.5 bg-rose-500/20 text-rose-300 rounded font-mono font-normal">Eleven Style</span>
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-1 bg-[#1A1E2C] p-1 rounded-lg border border-[#2A3042]">
            <button
              type="button"
              onClick={() => setNav("studio")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-all ${
                nav === "studio" ? "bg-[#2A3042] text-white shadow-sm" : "text-neutral-400 hover:text-white"
              }`}
            >
              Speech Studio
            </button>
            <button
              type="button"
              onClick={() => setNav("designer")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-all ${
                nav === "designer" ? "bg-[#2A3042] text-white shadow-sm" : "text-neutral-400 hover:text-white"
              }`}
            >
              Voice Lab & Architect
            </button>
            <button
              type="button"
              onClick={() => setNav("history")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${
                nav === "history" ? "bg-[#2A3042] text-white shadow-sm" : "text-neutral-400 hover:text-white"
              }`}
            >
              <span>History & Audio</span>
              {takes.length > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] font-mono bg-rose-500/30 text-rose-200 rounded-full">
                  {takes.length}
                </span>
              )}
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleGenerateAudio}
            disabled={isGenerating || nav !== "studio"}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-lg transition-colors shadow-lg shadow-rose-900/30 whitespace-nowrap"
          >
            {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mic className="w-3.5 h-3.5" />}
            {isGenerating ? "Generando..." : "Generar Audio"}
          </button>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="flex-1 pt-14 p-4 sm:p-8 max-w-[1500px] w-full mx-auto">
        {nav === "studio" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: ElevenLabs Voice Selector & Parameters (5 Cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#13161F] border border-[#232838] rounded-2xl p-5 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-mono uppercase tracking-wider text-neutral-400">
                    Voz Seleccionada (Voice Lab)
                  </h2>
                  <button
                    type="button"
                    onClick={() => setNav("designer")}
                    className="text-xs text-rose-400 hover:text-rose-300 font-medium"
                  >
                    Ver todas ({profiles.length})
                  </button>
                </div>

                {/* Active Voice Card */}
                <div className="bg-[#191D2B] border border-[#2D3448] rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-rose-600 flex items-center justify-center font-bold text-white text-base shadow">
                      {activeVoice.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {activeVoice.name}
                        </span>
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 bg-neutral-800 text-neutral-300 rounded">
                          {activeVoice.gender}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 truncate mt-0.5">
                        {activeVoice.baseVoice} <span aria-hidden="true">·</span> {activeVoice.category}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setNav("designer")}
                    className="px-3 py-1.5 text-xs bg-[#232838] hover:bg-[#2E354A] text-neutral-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Cambiar
                  </button>
                </div>

                {/* Mode Selector */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#191D2B] rounded-xl border border-[#2D3448]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("single");
                      if (script.trim() === DEFAULT_DUAL_SCRIPT.trim()) setScript(DEFAULT_SINGLE_SCRIPT);
                    }}
                    className={`py-2 text-xs font-medium rounded-lg transition-all ${
                      mode === "single" ? "bg-[#2E354A] text-white shadow" : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    Narrador Único
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("dual");
                      if (script.trim() === DEFAULT_SINGLE_SCRIPT.trim()) setScript(DEFAULT_DUAL_SCRIPT);
                    }}
                    className={`py-2 text-xs font-medium rounded-lg transition-all ${
                      mode === "dual" ? "bg-[#2E354A] text-white shadow" : "text-neutral-400 hover:text-white"
                    }`}
                  >
                    Guion Dual (2 Voces)
                  </button>
                </div>

                {mode === "dual" && (
                  <div className="space-y-3 pt-2 border-t border-[#232838]">
                    <div>
                      <label className="block text-xs text-neutral-400 mb-1">Voz B (Co-locutor)</label>
                      <select
                        value={secondaryVoice.id}
                        onChange={(e) => setSecondaryVoiceId(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#191D2B] border border-[#2D3448] rounded-lg text-white focus:outline-none focus:border-rose-500"
                      >
                        {profiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.baseVoice})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* ElevenLabs Style Voice Settings Sliders (Stability, Clarity, Exaggeration) */}
                <div className="space-y-4 pt-3 border-t border-[#232838]">
                  <div className="flex items-center justify-between text-xs font-mono text-neutral-400">
                    <span>Parámetros de Síntesis</span>
                    <span className="text-rose-400">Eleven Engine</span>
                  </div>

                  {/* Stability Slider */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-300">Estabilidad (Consistency)</span>
                      <span className="font-mono text-rose-400">{activeVoice.stability}%</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="100"
                      value={activeVoice.stability}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setProfiles((prev) =>
                          prev.map((p) => (p.id === activeVoice.id ? { ...p, stability: val } : p))
                        );
                      }}
                      className="w-full accent-rose-500 bg-[#232838] h-1.5 rounded-lg cursor-pointer"
                    />
                    <p className="text-[10px] text-neutral-500">
                      Valores más altos hacen la voz más uniforme; más bajos aportan expresividad emocional.
                    </p>
                  </div>

                  {/* Clarity / Similarity Slider (Agudeza) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-300">Agudeza y Claridad (Clarity)</span>
                      <span className="font-mono text-rose-400">{activeVoice.clarity}%</span>
                    </div>
                    <input
                      type="range"
                      min="30"
                      max="100"
                      value={activeVoice.clarity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setProfiles((prev) =>
                          prev.map((p) => (p.id === activeVoice.id ? { ...p, clarity: val } : p))
                        );
                      }}
                      className="w-full accent-rose-500 bg-[#232838] h-1.5 rounded-lg cursor-pointer"
                    />
                    <p className="text-[10px] text-neutral-500">
                      Realza la presencia vocal, la nitidez de consonantes y la definición de agudos.
                    </p>
                  </div>

                  {/* Pacing */}
                  <div className="space-y-1.5">
                    <label className="block text-xs text-neutral-300">Ritmo de locución</label>
                    <div className="grid grid-cols-4 gap-1 p-1 bg-[#191D2B] rounded-lg border border-[#2D3448]">
                      {(["pausado", "natural", "dinamico", "rapido"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPacingOverride(p)}
                          className={`py-1 text-[11px] font-medium rounded capitalize transition-all ${
                            (pacingOverride ?? activeVoice.pacing) === p
                              ? "bg-[#2E354A] text-white"
                              : "text-neutral-400 hover:text-white"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Model Selector */}
                <div className="pt-3 border-t border-[#232838]">
                  <label className="block text-xs text-neutral-400 mb-1.5">Modelo de IA Gratuito</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setModel("gemini-3.8-flash-tts")}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        model === "gemini-3.8-flash-tts" || mode === "dual"
                          ? "bg-[#1E2436] border-rose-500 text-white"
                          : "bg-[#191D2B] border-[#2D3448] text-neutral-400 hover:border-neutral-500"
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">Gemini 3.8 Pro</div>
                      <div className="text-[10px] text-neutral-400 mt-0.5">Máxima calidad y pausas</div>
                    </button>
                    <button
                      type="button"
                      disabled={mode === "dual"}
                      onClick={() => setModel("gemini-3.8-flash-lite-tts")}
                      className={`p-2.5 rounded-xl border text-left transition-all disabled:opacity-40 ${
                        model === "gemini-3.8-flash-lite-tts" && mode === "single"
                          ? "bg-[#1E2436] border-rose-500 text-white"
                          : "bg-[#191D2B] border-[#2D3448] text-neutral-400 hover:border-neutral-500"
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">Flash Lite</div>
                      <div className="text-[10px] text-neutral-400 mt-0.5">Ultra rápido</div>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: ElevenLabs Style Text Editor & Master Output (7 Cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-[#13161F] border border-[#232838] rounded-2xl overflow-hidden shadow-2xl">
                {/* Editor Header Bar */}
                <div className="px-5 py-3.5 bg-[#171B28] border-b border-[#232838] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={takeTitle}
                      onChange={(e) => setTakeTitle(e.target.value)}
                      placeholder="Título de la toma..."
                      className="px-3 py-1.5 text-xs bg-[#11141D] border border-[#2A3144] rounded-lg text-white font-medium focus:outline-none focus:border-rose-500 w-52"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!script.trim()) return;
                        setIsOptimizing(true);
                        setErrorMsg(null);
                        try {
                          const res = await fetch("/api/script/optimize", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              script,
                              voiceName: activeVoice.name,
                              stylePrompt: activeVoice.stylePrompt,
                              mode,
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok) throw new Error(data.error);
                          setScript(data.optimizedScript);
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : "Error al optimizar");
                        } finally {
                          setIsOptimizing(false);
                        }
                      }}
                      disabled={isOptimizing || !script.trim()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1D2333] hover:bg-[#252C40] disabled:opacity-50 text-neutral-200 border border-[#2E364D] rounded-lg transition-colors whitespace-nowrap"
                    >
                      {isOptimizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-rose-400" />}
                      Optimizar Guion IA
                    </button>
                  </div>
                </div>

                {/* Expression Cues Toolbar */}
                <div className="px-5 py-2.5 bg-[#141822] border-b border-[#232838] flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-neutral-400 text-[11px] mr-1 font-mono">Insertar pausa/efecto:</span>
                  {[
                    { label: "Respiro <breath>", token: "<breath>" },
                    { label: "Risa <laugh>", token: "<laugh>" },
                    { label: "Asombro <gasp>", token: "<gasp>" },
                    { label: "Asentir |mhm|", token: "|mhm|" },
                  ].map((cue) => (
                    <button
                      key={cue.token}
                      type="button"
                      onClick={() => {
                        setScript((prev) => `${prev} ${cue.token} `);
                      }}
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#1A1F2E] hover:bg-[#262E44] text-neutral-300 border border-[#2D354C] rounded transition-colors whitespace-nowrap"
                    >
                      {cue.label}
                    </button>
                  ))}
                </div>

                {/* Textarea */}
                <textarea
                  rows={12}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder={
                    mode === "dual"
                      ? "Voz A: Escribe aquí la línea del anfitrión...\nVoz B: Escribe aquí la respuesta..."
                      : "Pega tu guion de YouTube aquí. El motor generará la locución exacta con la voz seleccionada..."
                  }
                  className="w-full p-5 bg-[#0E1117] text-base leading-relaxed text-neutral-100 placeholder-neutral-600 focus:outline-none resize-y min-h-[300px]"
                />

                {/* Footer bar */}
                <div className="px-5 py-3 bg-[#171B28] border-t border-[#232838] flex items-center justify-between text-xs text-neutral-400 font-mono">
                  <div>
                    <span>{script.trim() ? script.trim().split(/\s+/).length : 0} palabras</span>
                    <span className="mx-2">·</span>
                    <span>{script.length} caracteres</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateAudio}
                    disabled={isGenerating || !script.trim()}
                    className="sm:hidden px-4 py-2 bg-rose-600 text-white font-semibold rounded-lg"
                  >
                    {isGenerating ? "Generando..." : "Generar Audio"}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-xs text-rose-200 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {isGenerating ? (
                <div className="bg-[#13161F] border border-[#232838] rounded-2xl p-6 space-y-4 shadow-xl">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-36 bg-[#1A1E2B] rounded animate-pulse" />
                    <div className="h-8 w-28 bg-[#1A1E2B] rounded animate-pulse" />
                  </div>
                  <div className="h-16 w-full bg-[#191D2B] rounded-xl animate-pulse" />
                  <p className="text-xs text-neutral-400 font-mono">
                    Sintetizando locución con {activeVoice.name} (WAV 24 kHz)...
                  </p>
                </div>
              ) : currentTake ? (
                <div className="shadow-2xl">
                  <WaveformPlayer
                    audioUrl={currentTake.audioUrl}
                    title={currentTake.title}
                    voiceLabel={`${currentTake.voiceName} (${currentTake.baseVoice})`}
                    durationHint={currentTake.durationSeconds}
                    filename={`${currentTake.title.toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.wav`}
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}

        {nav === "designer" && (
          <VoiceDesigner
            profiles={profiles}
            activeVoiceId={activeVoice.id}
            onSelectActiveVoice={setActiveVoiceId}
            onSaveProfile={(saved) => {
              setProfiles((prev) => {
                const idx = prev.findIndex((p) => p.id === saved.id);
                if (idx >= 0) {
                  const next = [...prev];
                  next[idx] = saved;
                  return next;
                }
                return [saved, ...prev];
              });
            }}
            onDeleteProfile={(id) => {
              setProfiles((prev) => {
                const filtered = prev.filter((p) => p.id !== id);
                if (filtered.length === 0) return EXPANDED_VOICE_PROFILES;
                if (activeVoiceId === id) setActiveVoiceId(filtered[0].id);
                return filtered;
              });
            }}
            onResetPresets={() => setProfiles(EXPANDED_VOICE_PROFILES)}
            onUseInStudio={(id) => {
              setActiveVoiceId(id);
              setPacingOverride(null);
              setNav("studio");
            }}
          />
        )}

        {nav === "history" && (
          <TakesHistory
            takes={takes}
            onLoadScript={(take) => {
              setScript(take.fullScript);
              setTakeTitle(take.title);
              setCurrentTake(take);
              setNav("studio");
            }}
            onDeleteTake={handleDeleteTake}
            onGoToStudio={() => setNav("studio")}
          />
        )}
      </main>
    </div>
  );
}
