import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw } from "lucide-react";

interface WaveformPlayerProps {
  audioUrl: string;
  title: string;
  voiceLabel: string;
  durationHint?: number;
  filename?: string;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function WaveformPlayer({
  audioUrl,
  title,
  voiceLabel,
  durationHint = 0,
  filename = "locucion-youtube.wav",
}: WaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationHint);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Decode actual WAV waveform peaks for accurate scrubbing visualization
  useEffect(() => {
    let cancelled = false;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(durationHint);

    async function computePeaks() {
      try {
        const res = await fetch(audioUrl);
        const arrayBuf = await res.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        if (cancelled) {
          await ctx.close();
          return;
        }
        setDuration(decoded.duration);
        const channel = decoded.getChannelData(0);
        const barCount = 72;
        const blockSize = Math.max(1, Math.floor(channel.length / barCount));
        const nextPeaks: number[] = [];
        for (let i = 0; i < barCount; i++) {
          const start = i * blockSize;
          let max = 0;
          for (let j = 0; j < blockSize && start + j < channel.length; j++) {
            const abs = Math.abs(channel[start + j]);
            if (abs > max) max = abs;
          }
          nextPeaks.push(Math.max(0.08, Math.min(1, max)));
        }
        setPeaks(nextPeaks);
        await ctx.close();
      } catch {
        // Fallback neutral bars if decodeAudioData fails
        if (!cancelled) {
          setPeaks(Array.from({ length: 72 }, (_, i) => 0.25 + ((i * 7) % 5) * 0.12));
        }
      }
    }

    computePeaks();
    return () => {
      cancelled = true;
    };
  }, [audioUrl, durationHint]);

  // Draw waveform onto canvas whenever peaks or progress change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    const barGap = 2;
    const barWidth = Math.max(2, (width - barGap * (peaks.length - 1)) / peaks.length);
    const midY = height / 2;

    peaks.forEach((amp, index) => {
      const x = index * (barWidth + barGap);
      const barRatio = index / peaks.length;
      const barHeight = Math.max(4, amp * (height - 8));
      const y = midY - barHeight / 2;

      ctx.fillStyle = barRatio <= progress ? "#E11D48" : "#2D3340";
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1.5);
      ctx.fill();
    });
  }, [peaks, currentTime, duration]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else {
      audio.play().catch(() => {});
    }
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
    audio.play().catch(() => {});
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !duration) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  };

  const cycleRate = () => {
    const rates = [0.85, 1, 1.15, 1.25];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    setPlaybackRate(rates[nextIdx]);
  };

  return (
    <div className="bg-[#13161C] border border-[#232833] rounded-xl p-5">
      <audio
        ref={audioRef}
        src={audioUrl}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
      />

      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#F3F4F6] truncate">{title}</h3>
          <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">
            {voiceLabel} <span aria-hidden="true">·</span> WAV 24 kHz Mono
          </p>
        </div>

        <a
          href={audioUrl}
          download={filename}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#F3F4F6] bg-[#1C2029] hover:bg-[#252A36] border border-[#2C3240] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <Download className="w-3.5 h-3.5" />
          Descargar WAV
        </a>
      </div>

      <div className="mb-4">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-14 cursor-pointer block"
          aria-label="Forma de onda del audio generado. Haz clic para adelantar o retroceder."
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            aria-label={isPlaying ? "Pausar audio" : "Reproducir audio"}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#1C2029] hover:bg-[#252A36] border border-[#2C3240] text-[#D1D5DB] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            aria-label="Reiniciar reproducción"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={cycleRate}
            className="px-3 h-10 rounded-lg bg-[#1C2029] hover:bg-[#252A36] border border-[#2C3240] text-xs font-mono tabular-nums text-[#D1D5DB] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            title="Cambiar velocidad de escucha"
          >
            {playbackRate}x
          </button>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#9CA3AF]">
          <span className="text-[#F3F4F6]">{formatTime(currentTime)}</span>
          <span className="mx-1 text-[#4B5563]">/</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    </div>
  );
}
