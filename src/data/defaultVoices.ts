import { BaseVoiceOption, VoiceProfile } from "../types/voice";

export const BASE_VOICE_OPTIONS: BaseVoiceOption[] = [
  {
    id: "Charon",
    label: "Charon",
    timbre: "Grave, profundo, magnético y solemne",
    register: "Masculino · Documental / Misterio / Terror",
  },
  {
    id: "Fenrir",
    label: "Fenrir",
    timbre: "Intenso, épico, áspero y cinematográfico",
    register: "Masculino · Historia bélica / Crimen / Tops",
  },
  {
    id: "Puck",
    label: "Puck",
    timbre: "Ágil, enérgico, juvenil y magnético",
    register: "Masculino · Vlogs / Tech / Shorts virales",
  },
  {
    id: "Kore",
    label: "Kore",
    timbre: "Claro, profesional, articulado y brillante",
    register: "Femenino · Narrativa / Educación / Finanzas",
  },
  {
    id: "Zephyr",
    label: "Zephyr",
    timbre: "Cálido, suave, íntimo y envolvente",
    register: "Femenino/Neutro · Storytelling / Poesía / Misterio",
  },
];

export const EXPANDED_VOICE_PROFILES: VoiceProfile[] = [
  {
    id: "preset-misterio-nocturno",
    name: "Carlos // Misterio & Crimen",
    category: "True Crime & Misterio",
    gender: "masculino",
    baseVoice: "Charon",
    stylePrompt:
      "Deep, dark, suspenseful Spanish true crime narrator, measured dramatic pauses, low pitch resonance, gripping chilling cadence",
    pacing: "pausado",
    stability: 85,
    clarity: 78,
    exaggeration: 65,
    summary: "Voz grave y escalofriante perfecta para casos sin resolver, terror y misterios.",
    sampleScript:
      "Nadie en el pueblo volvió a encender las luces después de aquella noche. <breath> Lo que encontraron en el sótano desafiaba toda lógica.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-historia- epica",
    name: "Alejandro // Historia & Imperio",
    category: "Historia & Batallas",
    gender: "masculino",
    baseVoice: "Fenrir",
    stylePrompt:
      "Epic, resonant Spanish historical documentary narrator, commanding presence, intense battle storytelling tone, sharp clarity",
    pacing: "dinamico",
    stability: 90,
    clarity: 88,
    exaggeration: 70,
    summary: "Tono épico e imponente para narrar batallas, imperios y biografías históricas.",
    sampleScript:
      "A las tres de la madrugada, las legiones cruzaron el río en completo silencio, sabiendo que no habría camino de regreso.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-narrativa-femenina",
    name: "Elena // Relatos & Ensayo",
    category: "Storytelling & Ensayos",
    gender: "femenino",
    baseVoice: "Zephyr",
    stylePrompt:
      "Warm, emotional, intimate Spanish female storyteller, gentle soothing cadence, engaging artistic tone, soft breathing",
    pacing: "natural",
    stability: 80,
    clarity: 82,
    exaggeration: 55,
    summary: "Voz femenina cálida y reflexiva, ideal para ensayos profundos y relatos emotivos.",
    sampleScript:
      "Comprendemos la vida hacia atrás, <breath> pero es necesario vivirla hacia adelante sin mirar demasiado el mapa.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-top-viral",
    name: "Sofía // Tops & Curiosidades",
    category: "Tops & Curiosidades",
    gender: "femenino",
    baseVoice: "Kore",
    stylePrompt:
      "Upbeat, bright, articulate Spanish female YouTube presenter, high retention pacing, professional clarity, captivating energy",
    pacing: "rapido",
    stability: 92,
    clarity: 95,
    exaggeration: 60,
    summary: "Locución femenina ágil, brillante y magnética para tops, listas y curiosidades.",
    sampleScript:
      "En el puesto número tres vas a descubrir por qué este objeto estuvo prohibido en tres continentes durante un siglo entero.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-tech-moderno",
    name: "Lucas // Tech & Reviews",
    category: "Tecnología & Reviews",
    gender: "masculino",
    baseVoice: "Puck",
    stylePrompt:
      "Crisp, energetic, modern Spanish tech reviewer, dynamic pitch, high clarity, engaging professional tone",
    pacing: "dinamico",
    stability: 88,
    clarity: 90,
    exaggeration: 50,
    summary: "Tono fresco, dinámico y moderno para análisis de gadgets y vídeos virales.",
    sampleScript:
      "Tiene un diseño que rompe con todo lo anterior, pero la verdadera prueba de fuego está en su batería.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-documental-latino",
    name: "Mateo // Documental Profundo",
    category: "Documentales",
    gender: "masculino",
    baseVoice: "Charon",
    stylePrompt:
      "Authoritative, cinematic Spanish documentary voice, deep resonant timbre, deliberate theatrical pacing",
    pacing: "pausado",
    stability: 95,
    clarity: 85,
    exaggeration: 60,
    summary: "Narrador solemne y cinematográfico para documentales de gran formato.",
    sampleScript:
      "En las profundidades donde la luz jamás penetra, criaturas milagrosas han construido un ecosistema independiente.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-cronica-oscura",
    name: "Valeria // Crónicas & Terror",
    category: "Terror & Creepypastas",
    gender: "femenino",
    baseVoice: "Zephyr",
    stylePrompt:
      "Creepy, mysterious, soft-spoken Spanish female narrator, intense dark suspense, whispering closeness, dramatic pauses",
    pacing: "pausado",
    stability: 75,
    clarity: 80,
    exaggeration: 70,
    summary: "Voz femenina sombría e hipnótica para relatos de terror, creepypastas y misterio.",
    sampleScript:
      "Asegúrate de cerrar bien la ventana antes de apagar las luces. <breath> Lo que vas a escuchar ocurrió realmente en esta misma calle.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-daniel-foso-leones",
    name: "Daniel // Foso de los Leones (Misterio Bíblico)",
    category: "Misterio & Historia Bíblica",
    gender: "masculino",
    baseVoice: "Charon",
    stylePrompt:
      "Deep, dark, suspenseful cinematic documentary narrator in Spanish, dramatic pauses, intense gripping tone revealing hidden details",
    pacing: "pausado",
    stability: 90,
    clarity: 84,
    exaggeration: 65,
    summary: "Voz grave, solemne y llena de misterio inspirada en la atmósfera del video de Daniel en el foso de los leones.",
    sampleScript:
      "Hay un detalle aterrador en esta pintura que la mayoría pasa por alto. <breath> Daniel está atrapado en la oscuridad, rodeado de bestias que podrían matarlo en segundos.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "preset-leonardo-vinci-tiempo",
    name: "Leonardo // Adelantado a su Tiempo (Documental)",
    category: "Documental Biográfico & Arte",
    gender: "masculino",
    baseVoice: "Fenrir",
    stylePrompt:
      "Intellectual, captivating, refined Spanish historical documentary narrator, precise articulation, thoughtful pacing, engaging tone",
    pacing: "natural",
    stability: 88,
    clarity: 90,
    exaggeration: 60,
    summary: "Voz narrativa culta, profunda e intrigante inspirada en el documental de Leonardo da Vinci.",
    sampleScript:
      "Leonardo da Vinci no fue simplemente un pintor. <breath> Cuanto más observas sus obras, más difícil resulta creer que solo estaba pintando.",
    isCustom: false,
    createdAt: "2026-12-01T10:00:00.000Z",
  }
];

export const DEFAULT_SINGLE_SCRIPT = `¿Alguna vez te has preguntado por qué algunos canales de YouTube logran atrapar tu atención en los primeros cinco segundos, incluso antes de que aparezca la primera imagen?

<breath> El secreto casi nunca está en la cámara más cara, sino en el ritmo exacto de la voz, las pausas estratégicas y la intención detrás de cada palabra.`;

export const DEFAULT_DUAL_SCRIPT = `Voz A: Bienvenidos de vuelta al estudio. Hoy vamos a analizar el caso que estremeció a todo el continente.
Voz B: Así es, |mhm| y los detalles que salieron a la luz la semana pasada cambian por completo la versión oficial.
Voz A: Exacto. <breath> Prepárate porque nada de lo que creías saber es verdad.`;

export const STARTER_VOICE_PROFILES = EXPANDED_VOICE_PROFILES;
