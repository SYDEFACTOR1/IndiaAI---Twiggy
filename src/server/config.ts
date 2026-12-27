import 'dotenv/config';
import path from 'node:path';

export const HIGH_VALUE_THRESHOLD = 2000;
export const DELIVERY_FEE_PER_RESTAURANT = 39;
export const GST_RATE = 0.05;

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databasePath: path.resolve(process.env.DATABASE_PATH || './data/twiggy.sqlite'),
  datasetDir: path.resolve(process.env.DATASET_DIR || './dataset/twiggy_genie_v1'),
  allowedOrigins: process.env.ALLOWED_ORIGINS || '*',
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS || 12000),
  confirmationTtlMinutes: Number(process.env.CONFIRMATION_TTL_MINUTES || 5),
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 30),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openRouterModel: process.env.OPENROUTER_MODEL || 'google/gemini-2.0-flash-001',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
};

export interface CityInfo {
  name: string;
  lat: number;
  lng: number;
  defaultAddress: string;
}

export const CITIES: Record<string, CityInfo> = {
  bengaluru: {
    name: 'Bengaluru',
    lat: 12.96801,
    lng: 77.5871,
    defaultAddress: '42 Indiranagar 100ft Rd, Bengaluru 560038',
  },
  mumbai: {
    name: 'Mumbai',
    lat: 19.05897,
    lng: 72.87822,
    defaultAddress: '18 Bandra West Linking Rd, Mumbai 400050',
  },
  delhi: {
    name: 'Delhi',
    lat: 28.62248,
    lng: 77.21457,
    defaultAddress: '7 Connaught Place Inner Circle, New Delhi 110001',
  },
  hyderabad: {
    name: 'Hyderabad',
    lat: 17.38923,
    lng: 78.48036,
    defaultAddress: '12 Jubilee Hills Rd No 36, Hyderabad 500033',
  },
  chennai: {
    name: 'Chennai',
    lat: 13.06893,
    lng: 80.27467,
    defaultAddress: '9 Nungambakkam High Rd, Chennai 600034',
  },
  pune: {
    name: 'Pune',
    lat: 18.51159,
    lng: 73.87447,
    defaultAddress: '21 Koregaon Park Lane 7, Pune 411001',
  },
};

export function resolveCity(rawCity?: string): CityInfo {
  if (!rawCity) return CITIES.bengaluru;
  const key = rawCity.trim().toLowerCase();
  if (key === 'bangalore' || key === 'blr') return CITIES.bengaluru;
  if (key === 'bombay' || key === 'bom') return CITIES.mumbai;
  if (key === 'new delhi' || key === 'del') return CITIES.delhi;
  if (key === 'hyd') return CITIES.hyderabad;
  if (key === 'madras' || key === 'maa') return CITIES.chennai;
  if (key === 'pnq') return CITIES.pune;
  return CITIES[key] || {
    name: rawCity.trim(),
    lat: CITIES.bengaluru.lat,
    lng: CITIES.bengaluru.lng,
    defaultAddress: `Central District, ${rawCity.trim()}`,
  };
}
