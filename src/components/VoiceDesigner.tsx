import { useRef, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from "lucide-react";
import { BASE_VOICE_OPTIONS, STARTER_VOICE_PROFILES } from "../data/defaultVoices";
import { BaseVoiceName, VoicePacing, VoiceProfile } from "../types/voice";
import { base64ToBlobUrl } from "../utils/storage";
import WaveformPlayer from "./WaveformPlayer";

interface VoiceDesignerProps {
  profiles: VoiceProfile[];
  activeVoiceId: string;
  onSelectActiveVoice: (id: string) => void;
  onSaveProfile: (profile: VoiceProfile) => void;
  onDeleteProfile: (id: string) => void;
  onResetPresets: () => void;
  onUseInStudio: (id: string) => void;
}

const PACING_OPTIONS: { id: VoicePacing; label: string }[] = [
  { id: "pausado", label: "Pausado" },
  { id: "natural", label: "Natural" },
  { id: "dinamico", label: "Dinámico" },
  { id: "rapido", label: "Rápido" },
];

export default function VoiceDesigner({
  profiles,
  activeVoiceId,
  onSelectActiveVoice,
  onSaveProfile,
  onDeleteProfile,
  onResetPresets,
  onUseInStudio,
}: VoiceDesignerProps) {
  const initial =
    profiles.find((p) => p.id === activeVoiceId) ?? profiles[0] ?? STARTER_VOICE_PROFILES[0];

  const [editingId, setEditingId] = useState<string>(initial.id);
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState(initial.category);
  const [baseVoice, setBaseVoice] = useState<BaseVoiceName>(initial.baseVoice);
  const [pacing, setPacing] = useState<VoicePacing>(initial.pacing);
  const [stylePrompt, setStylePrompt] = useState(initial.stylePrompt);
  const [summary, setSummary] = useState(initial.summary);
  const [sampleScript, setSampleScript] = useState(initial.sampleScript);

  const [architectPrompt, setArchitectPrompt] = useState("");
  const [isArchitecting, setIsArchitecting] = useState(false);
  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testAudioUrl, setTestAudioUrl] = useState<string | null>(null);
  const [testDuration, setTestDuration] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const loadIntoForm = (profile: VoiceProfile) => {
    setEditingId(profile.id);
    setName(profile.name);
    setCategory(profile.category);
    setBaseVoice(profile.baseVoice);
    setPacing(profile.pacing);
    setStylePrompt(profile.stylePrompt);
    setSummary(profile.summary);
    setSampleScript(profile.sampleScript);
    setErrorMsg(null);
    setTestAudioUrl(null);
  };

  const handleStartNew = () => {
    const newId = `custom-${Date.now()}`;
    setEditingId(newId);
    setName("Nueva Voz Personalizada");
    setCategory("YouTube");
    setBaseVoice("Charon");
    setPacing("natural");
    setStylePrompt(
      "Warm, confident Spanish YouTube narrator, articulate delivery, engaging conversational rhythm"
    );
    setSummary("Voz diseñada a medida para tu canal de YouTube.");
    setSampleScript(
      "Hoy vamos a descubrir un detalle que cambia por completo todo lo que pensabas sobre este tema."
    );
    setErrorMsg(null);
    setTestAudioUrl(null);
  };

  const handleDuplicate = (profile: VoiceProfile) => {
    const copyId = `custom-${Date.now()}`;
    const copy: VoiceProfile = {
      ...profile,
      id: copyId,
      name: `${profile.name} (Copia)`,
      isCustom: true,
      createdAt: new Date().toISOString(),
    };
    onSaveProfile(copy);
    loadIntoForm(copy);
  };

  const handleArchitect = async () => {
    if (!architectPrompt.trim()) {
      setErrorMsg("Describe primero cómo quieres que suene la voz.");
      return;
    }
    setIsArchitecting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/voice/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: architectPrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo diseñar el perfil vocal.");
      }
      const newId = `custom-${Date.now()}`;
      setEditingId(newId);
      setName(data.name);
      setCategory(data.category);
      setBaseVoice(data.baseVoice);
      setPacing(data.pacing);
      setStylePrompt(data.stylePrompt);
      setSummary(data.summary);
      setSampleScript(data.sampleScript);
      setTestAudioUrl(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al diseñar la voz.");
    } finally {
      setIsArchitecting(false);
    }
  };

  const handleAnalyzeAudioFile = async (file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg("El audio de referencia debe pesar menos de 8 MB (ideal: 10 a 45 segundos).");
      return;
    }
    setIsAnalyzingAudio(true);
    setErrorMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || "");
          const comma = result.indexOf(",");
          resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(new Error("No se pudo leer el archivo de audio."));
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/voice/analyze-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: file.type || "audio/mp3",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo analizar el audio de referencia.");
      }

      const newId = `custom-${Date.now()}`;
      setEditingId(newId);
      setName(data.name);
      setCategory(data.category);
      setBaseVoice(data.baseVoice);
      setPacing(data.pacing);
      setStylePrompt(data.stylePrompt);
      setSummary(data.summary);
      setSampleScript(data.sampleScript);
      setTestAudioUrl(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error al analizar la muestra de audio."
      );
    } finally {
      setIsAnalyzingAudio(false);
      if (audioInputRef.current) audioInputRef.current.value = "";
    }
  };

  const handleTestVoice = async () => {
    if (!sampleScript.trim()) {
      setErrorMsg("Escribe una frase de prueba para escuchar la voz.");
      return;
    }
    setIsTesting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: sampleScript,
          mode: "single",
          model: "gemini-3.8-flash-tts",
          baseVoice,
          stylePrompt,
          pacing,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al generar la prueba de audio.");
      }
      const url = base64ToBlobUrl(data.audioBase64, data.mimeType || "audio/wav");
      setTestAudioUrl(url);
      setTestDuration(data.durationSeconds || 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error de reproducción.");
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    const existing = profiles.find((p) => p.id === editingId);
    const saved: VoiceProfile = {
      id: editingId,
      name: name.trim() || "Voz Sin Nombre",
      category: category.trim() || "YouTube",
      gender: existing?.gender || "masculino",
      baseVoice,
      stylePrompt: stylePrompt.trim(),
      pacing,
      stability: existing?.stability ?? 85,
      clarity: existing?.clarity ?? 80,
      exaggeration: existing?.exaggeration ?? 60,
      summary: summary.trim() || "Perfil vocal personalizado.",
      sampleScript: sampleScript.trim(),
      isCustom: existing ? existing.isCustom : true,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    onSaveProfile(saved);
    onSelectActiveVoice(saved.id);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Saved voice library */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-[#13161C] border border-[#232833] rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-[#F3F4F6]">
              Perfiles Guardados
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onResetPresets}
                className="p-1.5 rounded-md text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1C2029] transition-colors"
                title="Restaurar voces iniciales"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleStartNew}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#1C2029] hover:bg-[#252A36] text-[#F3F4F6] border border-[#2C3240] rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Nueva
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {profiles.map((profile) => {
              const isEditing = profile.id === editingId;
              const isActive = profile.id === activeVoiceId;
              return (
                <div
                  key={profile.id}
                  onClick={() => loadIntoForm(profile)}
                  className={`group flex items-center justify-between gap-2 p-3 rounded-lg cursor-pointer transition-colors border ${
                    isEditing
                      ? "bg-[#1A1E28] border-rose-500/50"
                      : "bg-transparent border-transparent hover:bg-[#171B23]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#F3F4F6] truncate">
                        {profile.name}
                      </span>
                      {isActive && (
                        <span className="text-[11px] font-medium text-rose-400 shrink-0">
                          Activa
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                      {profile.baseVoice} <span aria-hidden="true">·</span>{" "}
                      {profile.category}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleDuplicate(profile)}
                      className="p-1.5 rounded text-[#9CA3AF] hover:text-white hover:bg-[#232833]"
                      title="Duplicar perfil"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        className="p-1.5 rounded text-[#9CA3AF] hover:text-rose-400 hover:bg-rose-950/50"
                        title="Eliminar perfil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right column: Architect + Manual Voice Editor */}
      <div className="lg:col-span-8 space-y-6">
        {/* Voice Architect prompt */}
        <div className="bg-[#13161C] border border-[#232833] rounded-xl p-5">
          <div className="flex items-start gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-[#1C2029] border border-[#2C3240] flex items-center justify-center text-rose-400 shrink-0">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#F3F4F6]">
                Arquitecto de Voz a Medida
              </h2>
              <p className="text-xs text-[#9CA3AF] mt-0.5 leading-relaxed">
                Describe con tus palabras la voz exacta que buscas para tu
                canal y el bot configurará el timbre base, la dirección vocal y
                una frase de prueba.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={architectPrompt}
              onChange={(e) => setArchitectPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleArchitect();
              }}
              placeholder="Ej: Voz masculina grave y cercana para misterios sin resolver, ritmo pausado con tensión..."
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#0C0E12] border border-[#232833] rounded-lg text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-rose-500"
            />
            <button
              type="button"
              onClick={handleArchitect}
              disabled={isArchitecting || isAnalyzingAudio}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isArchitecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Wand2 className="w-4 h-4" />
              )}
              {isArchitecting ? "Diseñando..." : "Diseñar Perfil"}
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-[#20242F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#9CA3AF]">
              ¿Tienes un audio de ejemplo? Súbelo para extraer su ritmo, tono y estilo vocal.
            </p>
            <div>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAnalyzeAudioFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                disabled={isAnalyzingAudio || isArchitecting}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#1C2029] hover:bg-[#252A36] disabled:opacity-60 text-[#F3F4F6] border border-[#2C3240] rounded-lg transition-colors whitespace-nowrap"
              >
                {isAnalyzingAudio ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-rose-400" />
                )}
                {isAnalyzingAudio ? "Analizando audio..." : "Subir Audio de Referencia"}
              </button>
            </div>
          </div>
        </div>

        {/* Fine-tune parameters */}
        <div className="bg-[#13161C] border border-[#232833] rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-[#232833] pb-4">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-4 h-4 text-[#9CA3AF]" />
              <h3 className="text-base font-semibold text-[#F3F4F6]">
                Ajuste Fino del Perfil Vocal
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1C2029] hover:bg-[#252A36] text-[#F3F4F6] border border-[#2C3240] rounded-lg transition-colors whitespace-nowrap"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Guardado
                  </>
                ) : (
                  "Guardar Perfil"
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSave();
                  onUseInStudio(editingId);
                }}
                className="px-3.5 py-2 text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white rounded-lg transition-colors whitespace-nowrap"
              >
                Usar en el Estudio
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Nombre de la voz
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0C0E12] border border-[#232833] rounded-lg text-[#F3F4F6] focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Nicho o estilo de YouTube
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0C0E12] border border-[#232833] rounded-lg text-[#F3F4F6] focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D1D5DB] mb-2">
              Timbre Base (Motor Gemini TTS)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {BASE_VOICE_OPTIONS.map((opt) => {
                const selected = baseVoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBaseVoice(opt.id)}
                    className={`text-left p-2.5 rounded-lg border transition-colors ${
                      selected
                        ? "bg-[#1E222D] border-rose-500 text-[#F3F4F6]"
                        : "bg-[#0C0E12] border-[#232833] text-[#9CA3AF] hover:border-[#374151]"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#F3F4F6]">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-[#9CA3AF] mt-0.5 line-clamp-2">
                      {opt.timbre}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Ritmo de locución
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#0C0E12] border border-[#232833] rounded-lg">
                {PACING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPacing(opt.id)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      pacing === opt.id
                        ? "bg-[#1E222D] text-[#F3F4F6]"
                        : "text-[#9CA3AF] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Resumen del carácter
              </label>
              <input
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0C0E12] border border-[#232833] rounded-lg text-[#F3F4F6] focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
              Instrucción vocal exacta (Style Prompt)
            </label>
            <textarea
              rows={2}
              value={stylePrompt}
              onChange={(e) => setStylePrompt(e.target.value)}
              placeholder="Ej: Deep, calm, documentary narrator in Spanish, subtle suspense, natural breathing..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#0C0E12] border border-[#232833] rounded-lg text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          <div className="pt-2 border-t border-[#232833]">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-medium text-[#D1D5DB]">
                Frase de prueba rápida
              </label>
              <button
                type="button"
                onClick={handleTestVoice}
                disabled={isTesting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1C2029] hover:bg-[#252A36] disabled:opacity-60 text-[#F3F4F6] border border-[#2C3240] rounded-lg transition-colors whitespace-nowrap"
              >
                {isTesting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-rose-400" />
                )}
                {isTesting ? "Generando prueba..." : "Probar Voz"}
              </button>
            </div>
            <textarea
              rows={2}
              value={sampleScript}
              onChange={(e) => setSampleScript(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0C0E12] border border-[#232833] rounded-lg text-[#F3F4F6] focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {testAudioUrl && (
            <WaveformPlayer
              audioUrl={testAudioUrl}
              title={`Prueba: ${name}`}
              voiceLabel={`${baseVoice} · ${pacing}`}
              durationHint={testDuration}
              filename={`prueba-${name.toLowerCase().replace(/\s+/g, "-")}.wav`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
