import { STARTER_VOICE_PROFILES } from "../data/defaultVoices";
import { GeneratedTake, VoiceProfile } from "../types/voice";

const VOICES_KEY = "vozstudio.profiles.v1";
const ACTIVE_VOICE_KEY = "vozstudio.activeVoiceId.v1";
const DRAFT_SCRIPT_KEY = "vozstudio.draftScript.v1";

export function loadVoiceProfiles(): VoiceProfile[] {
  try {
    const raw = localStorage.getItem(VOICES_KEY);
    if (!raw) return STARTER_VOICE_PROFILES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return STARTER_VOICE_PROFILES;
  } catch {
    return STARTER_VOICE_PROFILES;
  }
}

export function saveVoiceProfiles(profiles: VoiceProfile[]): void {
  try {
    localStorage.setItem(VOICES_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage errors if quota exceeded
  }
}

export function loadActiveVoiceId(): string {
  try {
    return localStorage.getItem(ACTIVE_VOICE_KEY) || STARTER_VOICE_PROFILES[0].id;
  } catch {
    return STARTER_VOICE_PROFILES[0].id;
  }
}

export function saveActiveVoiceId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_VOICE_KEY, id);
  } catch {
    // Ignore
  }
}

export function loadDraftScript(): string | null {
  try {
    return localStorage.getItem(DRAFT_SCRIPT_KEY);
  } catch {
    return null;
  }
}

export function saveDraftScript(script: string): void {
  try {
    localStorage.setItem(DRAFT_SCRIPT_KEY, script);
  } catch {
    // Ignore
  }
}

// IndexedDB persistence for full WAV audio takes without hitting 5MB localStorage limit
const DB_NAME = "VozStudioDB";
const DB_VERSION = 1;
const STORE_NAME = "takes";

interface StoredTakeRecord extends Omit<GeneratedTake, "audioUrl"> {
  audioBase64: string;
  mimeType: string;
}

function openTakesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function base64ToBlobUrl(base64: string, mimeType = "audio/wav"): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export async function saveTakeToDb(
  take: GeneratedTake,
  audioBase64: string,
  mimeType = "audio/wav"
): Promise<void> {
  try {
    const db = await openTakesDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const { audioUrl: _omit, ...rest } = take;
    const record: StoredTakeRecord = {
      ...rest,
      audioBase64,
      mimeType,
    };
    store.put(record);
  } catch {
    // Fallback gracefully if IndexedDB is blocked
  }
}

export async function loadTakesFromDb(): Promise<GeneratedTake[]> {
  try {
    const db = await openTakesDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result || []) as StoredTakeRecord[];
        records.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const takes: GeneratedTake[] = records.map((r) => ({
          id: r.id,
          title: r.title,
          scriptPreview: r.scriptPreview,
          fullScript: r.fullScript,
          voiceId: r.voiceId,
          voiceName: r.voiceName,
          baseVoice: r.baseVoice,
          mode: r.mode,
          modelUsed: r.modelUsed,
          durationSeconds: r.durationSeconds,
          audioUrl: base64ToBlobUrl(r.audioBase64, r.mimeType),
          createdAt: r.createdAt,
        }));
        resolve(takes);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function deleteTakeFromDb(id: string): Promise<void> {
  try {
    const db = await openTakesDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
  } catch {
    // Ignore
  }
}
