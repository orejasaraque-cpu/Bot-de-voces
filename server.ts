import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BASE_VOICES = ["Puck", "Charon", "Kore", "Fenrir", "Zephyr"] as const;
type BaseVoiceName = (typeof BASE_VOICES)[number];

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client required for speechMetadata and speechConfig on Gemini 3.8 TTS
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        "Falta configurar la clave GEMINI_API_KEY en el panel de Settings > Secrets.",
    };
  }
  if (
    lower.includes("permission_denied") ||
    lower.includes("api_key_invalid") ||
    lower.includes("403")
  ) {
    return {
      status: 403,
      message:
        "La clave de Gemini API no es válida o no tiene permisos. Verifica GEMINI_API_KEY en Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429")) {
    return {
      status: 429,
      message:
        "Se alcanzó el límite temporal de solicitudes (429). Espera unos segundos e inténtalo de nuevo.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: `Modelo no disponible o no encontrado: ${raw}`,
    };
  }
  return {
    status: 500,
    message: raw || "Error inesperado al procesar la solicitud con Gemini.",
  };
}

function splitScriptIntoChunks(text: string, maxChars = 1400): string[] {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) return [cleaned];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = "";
    }
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      pushCurrent();
      // Split long paragraph by sentences
      const sentences = para.match(/[^.!?]+[.!?]*\s*/g) || [para];
      for (const sentence of sentences) {
        const s = sentence.trim();
        if (!s) continue;
        if (s.length > maxChars) {
          pushCurrent();
          for (let i = 0; i < s.length; i += maxChars) {
            chunks.push(s.slice(i, i + maxChars).trim());
          }
        } else if ((current + " " + s).trim().length > maxChars) {
          pushCurrent();
          current = s;
        } else {
          current = (current ? current + " " : "") + s;
        }
      }
      pushCurrent();
    } else if ((current + "\n" + para).trim().length > maxChars) {
      pushCurrent();
      current = para;
    } else {
      current = (current ? current + "\n" : "") + para;
    }
  }
  pushCurrent();

  return chunks.length > 0 ? chunks : [cleaned];
}

function extractWavPcm(wavBuffer: Buffer): {
  header: Buffer;
  pcm: Buffer;
  sampleRate: number;
  byteRate: number;
} {
  // Locate the "data" subchunk safely (standard RIFF WAV is 44 bytes, but handle extra metadata chunks)
  let offset = 12;
  let dataOffset = 44;
  let sampleRate = 24000;
  let byteRate = 48000;

  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString("ascii", offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    if (chunkId === "fmt " && offset + 24 <= wavBuffer.length) {
      sampleRate = wavBuffer.readUInt32LE(offset + 12);
      byteRate = wavBuffer.readUInt32LE(offset + 16);
    }
    if (chunkId === "data") {
      dataOffset = offset + 8;
      break;
    }
    offset += 8 + chunkSize;
  }

  return {
    header: wavBuffer.subarray(0, dataOffset),
    pcm: wavBuffer.subarray(dataOffset),
    sampleRate,
    byteRate,
  };
}

function concatWavBuffers(buffers: Buffer[]): {
  wav: Buffer;
  durationSeconds: number;
} {
  if (buffers.length === 1) {
    const parsed = extractWavPcm(buffers[0]);
    const durationSeconds =
      parsed.byteRate > 0 ? parsed.pcm.length / parsed.byteRate : 0;
    return { wav: buffers[0], durationSeconds };
  }

  const parsedList = buffers.map(extractWavPcm);
  const firstHeader = Buffer.from(parsedList[0].header);
  const totalPcmLength = parsedList.reduce(
    (sum, item) => sum + item.pcm.length,
    0
  );

  // Update RIFF chunk size (offset 4) and data subchunk size (last 4 bytes of header)
  if (firstHeader.length >= 44) {
    firstHeader.writeUInt32LE(firstHeader.length - 8 + totalPcmLength, 4);
    firstHeader.writeUInt32LE(totalPcmLength, firstHeader.length - 4);
  }

  const wav = Buffer.concat([firstHeader, ...parsedList.map((p) => p.pcm)]);
  const byteRate = parsedList[0].byteRate || 48000;
  const durationSeconds = totalPcmLength / byteRate;

  return { wav, durationSeconds };
}

async function generateWithRetry<T>(fn: () => Promise<T>, retries = 5): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      const isTransient =
        msg.includes("429") ||
        msg.includes("resource_exhausted") ||
        msg.includes("503") ||
        msg.includes("500") ||
        msg.includes("rate");
      if (!isTransient || attempt === retries) {
        throw err;
      }
      const delayMs = 1500 * Math.pow(1.8, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr;
}

function sanitizeBaseVoice(name: unknown): BaseVoiceName {
  if (typeof name === "string" && BASE_VOICES.includes(name as BaseVoiceName)) {
    return name as BaseVoiceName;
  }
  return "Charon";
}

function parseDualSpeakerLines(
  script: string,
  speaker1Name: string,
  speaker2Name: string,
  style1: string,
  style2: string
) {
  const lines = script
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const s1Lower = speaker1Name.trim().toLowerCase();
  const s2Lower = speaker2Name.trim().toLowerCase();

  return lines.map((line, index) => {
    const colonIdx = line.indexOf(":");
    if (colonIdx > 0 && colonIdx < 32) {
      const prefix = line.slice(0, colonIdx).trim();
      const content = line.slice(colonIdx + 1).trim();
      const prefixLower = prefix.toLowerCase();
      if (prefixLower === s2Lower || prefixLower === "2" || prefixLower === "invitado") {
        return {
          text: `${speaker2Name}: ${content}`,
          speechMetadata: {
            speaker: speaker2Name,
            style: style2,
          },
        };
      }
      if (prefixLower === s1Lower || prefixLower === "1" || prefixLower === "anfitrion") {
        return {
          text: `${speaker1Name}: ${content}`,
          speechMetadata: {
            speaker: speaker1Name,
            style: style1,
          },
        };
      }
    }
    const isSecond = index % 2 === 1;
    const assigned = isSecond ? speaker2Name : speaker1Name;
    const assignedStyle = isSecond ? style2 : style1;
    return {
      text: `${assigned}: ${line}`,
      speechMetadata: {
        speaker: assigned,
        style: assignedStyle,
      },
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/tts/generate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "Falta configurar la clave GEMINI_API_KEY en Settings > Secrets.",
        });
      }

      const {
        script,
        mode = "single",
        model = "gemini-3.8-flash-tts",
        baseVoice = "Charon",
        stylePrompt = "",
        deliveryNote = "",
        pacing = "natural",
        speaker2,
      } = req.body ?? {};

      if (typeof script !== "string" || !script.trim()) {
        return res
          .status(400)
          .json({ error: "Escribe o pega un guion antes de generar la voz." });
      }

      const selectedModel =
        model === "gemini-3.8-flash-lite-tts"
          ? "gemini-3.8-flash-lite-tts"
          : "gemini-3.8-flash-tts";

      const pacingMap: Record<string, string> = {
        pausado: "slow, deliberate, dramatic pauses",
        natural: "natural conversational YouTube pacing",
        dinamico: "engaging, energetic YouTube host pacing",
        rapido: "crisp, fast-paced YouTube Shorts rhythm",
      };

      const combinedStyle = [
        typeof stylePrompt === "string" ? stylePrompt.trim() : "",
        pacingMap[pacing] || "",
        typeof deliveryNote === "string" ? deliveryNote.trim() : "",
      ]
        .filter(Boolean)
        .join(", ");

      const effectiveStyle =
        combinedStyle || "Clear, warm, engaging YouTube narrator in Spanish";

      if (mode === "dual" && speaker2) {
        const s1Name = "Voz A";
        const s2Name = "Voz B";
        const s1Voice = sanitizeBaseVoice(baseVoice);
        const s2Voice = sanitizeBaseVoice(speaker2.baseVoice);
        const s2Style = [
          typeof speaker2.stylePrompt === "string"
            ? speaker2.stylePrompt.trim()
            : "",
          pacingMap[pacing] || "",
        ]
          .filter(Boolean)
          .join(", ") || "Curious, articulate YouTube co-host in Spanish";

        const chunks = splitScriptIntoChunks(script, 1400);
        const wavBuffers: Buffer[] = [];

        for (const chunk of chunks) {
          const parts = parseDualSpeakerLines(
            chunk,
            s1Name,
            s2Name,
            effectiveStyle,
            s2Style
          );

          const response = await generateWithRetry(() =>
            ttsAi.models.generateContent({
              model: "gemini-3.8-flash-tts",
              contents: [{ role: "user", parts }],
              config: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  multiSpeakerVoiceConfig: {
                    speakerVoiceConfigs: [
                      {
                        speaker: s1Name,
                        voiceConfig: {
                          prebuiltVoiceConfig: { voiceName: s1Voice },
                        },
                      },
                      {
                        speaker: s2Name,
                        voiceConfig: {
                          prebuiltVoiceConfig: { voiceName: s2Voice },
                        },
                      },
                    ],
                  },
                },
              },
            })
          );

          const b64 =
            response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (!b64) {
            throw new Error(
              "El modelo no devolvió audio para uno de los fragmentos del guion."
            );
          }
          wavBuffers.push(Buffer.from(b64, "base64"));
        }

        const { wav, durationSeconds } = concatWavBuffers(wavBuffers);
        return res.json({
          audioBase64: wav.toString("base64"),
          mimeType: "audio/wav",
          durationSeconds,
          chunkCount: wavBuffers.length,
          modelUsed: "gemini-3.8-flash-tts",
        });
      }

      // Single-speaker narration
      const safeVoice = sanitizeBaseVoice(baseVoice);
      const chunks = splitScriptIntoChunks(script, 1400);
      const wavBuffers: Buffer[] = [];

      for (const chunk of chunks) {
        const response = await generateWithRetry(() =>
          ttsAi.models.generateContent({
            model: selectedModel,
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: chunk,
                    speechMetadata: {
                      style: effectiveStyle,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: safeVoice },
                },
              },
            },
          })
        );

        const b64 =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!b64) {
          throw new Error(
            "El modelo no devolvió datos de audio. Intenta ajustar el texto."
          );
        }
        wavBuffers.push(Buffer.from(b64, "base64"));
      }

      const { wav, durationSeconds } = concatWavBuffers(wavBuffers);
      return res.json({
        audioBase64: wav.toString("base64"),
        mimeType: "audio/wav",
        durationSeconds,
        chunkCount: wavBuffers.length,
        modelUsed: selectedModel,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/voice/architect", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "Falta configurar la clave GEMINI_API_KEY en Settings > Secrets.",
        });
      }

      const { description } = req.body ?? {};
      if (typeof description !== "string" || !description.trim()) {
        return res.status(400).json({
          error:
            "Describe el tipo de voz que buscas (ej. tono, emoción, ritmo, estilo de canal).",
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Diseña un perfil de voz personalizado para locución de YouTube en español a partir de esta descripción del creador:\n"${description.trim()}"\n\nElige la mejor voz base entre: Puck (enérgica, expresiva y ágil), Charon (profunda, grave, documental y autoritaria), Kore (clara, profesional, cercana y equilibrada), Fenrir (intensa, épica, cinematográfica o misterio), Zephyr (suave, cálida, relajada y narrativa).`,
        config: {
          systemInstruction:
            "Eres un director de casting y diseñador de voces para YouTube. Responde en JSON estructurado. El campo stylePrompt debe ser una instrucción vocal clara y específica (en inglés o español neutro, de 12 a 28 palabras) optimizada para el parámetro speechMetadata.style de Gemini TTS (incluyendo timbre, emoción, articulación y cadencia). El campo sampleScript debe ser un gancho corto de YouTube en español (25-40 palabras) adaptado a ese estilo, pudiendo incluir <breath> si aporta naturalidad.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description: "Nombre corto y memorable del perfil de voz en español.",
              },
              category: {
                type: Type.STRING,
                description: "Nicho de YouTube ideal (ej. Documental, Tech, Storytelling, Shorts).",
              },
              baseVoice: {
                type: Type.STRING,
                description: "Una de: Puck, Charon, Kore, Fenrir, Zephyr",
              },
              stylePrompt: {
                type: Type.STRING,
                description: "Instrucción vocal exacta para speechMetadata.style.",
              },
              pacing: {
                type: Type.STRING,
                description: "Uno de: pausado, natural, dinamico, rapido",
              },
              summary: {
                type: Type.STRING,
                description: "Descripción en español de 1 frase sobre cómo suena esta voz.",
              },
              sampleScript: {
                type: Type.STRING,
                description: "Guion de prueba corto en español para escuchar la voz.",
              },
            },
            required: [
              "name",
              "category",
              "baseVoice",
              "stylePrompt",
              "pacing",
              "summary",
              "sampleScript",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json({
        name: parsed.name || "Voz Personalizada",
        category: parsed.category || "YouTube",
        baseVoice: sanitizeBaseVoice(parsed.baseVoice),
        stylePrompt: parsed.stylePrompt || description.trim(),
        pacing: ["pausado", "natural", "dinamico", "rapido"].includes(parsed.pacing)
          ? parsed.pacing
          : "natural",
        summary: parsed.summary || description.trim(),
        sampleScript:
          parsed.sampleScript ||
          "Lo que estás a punto de descubrir cambiará por completo la forma en que ves esta historia.",
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/voice/analyze-audio", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "Falta configurar la clave GEMINI_API_KEY en Settings > Secrets.",
        });
      }

      const { audioBase64, mimeType = "audio/mp3" } = req.body ?? {};
      if (typeof audioBase64 !== "string" || !audioBase64.trim()) {
        return res
          .status(400)
          .json({ error: "Sube un archivo de audio válido para analizar." });
      }

      const safeMime =
        typeof mimeType === "string" && mimeType.startsWith("audio/")
          ? mimeType
          : "audio/mp3";

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: audioBase64,
              },
            },
            {
              text: "Escucha detenidamente esta voz de referencia y diseña el perfil vocal de Gemini TTS que mejor reproduzca su timbre, tono, emoción, ritmo, energía y estilo para videos de YouTube en español. Elige la voz base más cercana entre: Puck (enérgica, expresiva y ágil), Charon (profunda, grave, documental y autoritaria), Kore (clara, profesional, cercana y equilibrada), Fenrir (intensa, épica, cinematográfica o misterio), Zephyr (suave, cálida, relajada y narrativa).",
            },
          ],
        },
        config: {
          systemInstruction:
            "Eres un ingeniero de sonido y director de doblaje. Analiza la voz del audio (registro grave/agudo, género aparente, cadencia, pausas, calidez, intensidad, articulación) y devuelve un JSON estructurado. El campo stylePrompt debe ser una instrucción vocal muy precisa (15-30 palabras) para speechMetadata.style de Gemini TTS que capture la esencia del locutor de referencia. El campo sampleScript debe ser una frase corta en español (25-40 palabras) con el mismo estilo de locución del audio.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description: "Nombre descriptivo corto en español para esta voz.",
              },
              category: {
                type: Type.STRING,
                description: "Estilo o nicho de YouTube que encaja con la muestra.",
              },
              baseVoice: {
                type: Type.STRING,
                description: "Una de: Puck, Charon, Kore, Fenrir, Zephyr",
              },
              stylePrompt: {
                type: Type.STRING,
                description: "Instrucción vocal exacta para speechMetadata.style.",
              },
              pacing: {
                type: Type.STRING,
                description: "Uno de: pausado, natural, dinamico, rapido",
              },
              summary: {
                type: Type.STRING,
                description: "Análisis breve en español (1 frase) de cómo suena la voz.",
              },
              sampleScript: {
                type: Type.STRING,
                description: "Frase corta de prueba en español acorde a la voz analizada.",
              },
            },
            required: [
              "name",
              "category",
              "baseVoice",
              "stylePrompt",
              "pacing",
              "summary",
              "sampleScript",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json({
        name: parsed.name || "Voz de Referencia",
        category: parsed.category || "Referencia",
        baseVoice: sanitizeBaseVoice(parsed.baseVoice),
        stylePrompt:
          parsed.stylePrompt ||
          "Natural, expressive Spanish YouTube narrator matching the reference cadence",
        pacing: ["pausado", "natural", "dinamico", "rapido"].includes(
          parsed.pacing
        )
          ? parsed.pacing
          : "natural",
        summary: parsed.summary || "Perfil extraído desde tu audio de referencia.",
        sampleScript:
          parsed.sampleScript ||
          "Escucha cómo suena esta adaptación de estilo lista para tus próximos videos de YouTube.",
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/script/optimize", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "Falta configurar la clave GEMINI_API_KEY en Settings > Secrets.",
        });
      }

      const { script, voiceName, stylePrompt, mode = "single" } = req.body ?? {};
      if (typeof script !== "string" || !script.trim()) {
        return res.status(400).json({ error: "No hay guion para optimizar." });
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Optimiza el siguiente guion de YouTube para que suene 100% natural al ser leído por un sistema de voz IA (${voiceName || "Narrador"}, estilo: ${stylePrompt || "natural"}).\n\nModo: ${mode === "dual" ? "Diálogo de dos locutores (mantén formato 'Voz A: ...' y 'Voz B: ...')" : "Narrador único"}.\n\nGuion original:\n${script.trim()}`,
        config: {
          systemInstruction:
            "Eres un editor profesional de guiones de locución para YouTube. Mejora únicamente la puntuación para respiración natural (comas, puntos, puntos suspensivos), elimina formato markdown (#, **, viñetas, URLs) que no debe leerse en voz alta, convierte números/siglas difíciles si conviene para lectura fluida, e inserta con moderación etiquetas expresivas compatibles como <breath> en transiciones clave (máximo 2 o 3). NO cambies la idea, el tono ni resumas el contenido del creador. Devuelve únicamente el texto final listo para leer, sin explicaciones.",
        },
      });

      const optimized = (response.text ?? "").trim();
      if (!optimized) {
        throw new Error("No se pudo optimizar el guion.");
      }
      return res.json({ optimizedScript: optimized });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);

    app.get("*", async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(__dirname, "index.html");
        let template = fs.readFileSync(templatePath, "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VozStudio server listening on http://localhost:${PORT}`);
  });
}

startServer();
