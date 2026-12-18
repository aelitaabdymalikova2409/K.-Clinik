import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/*
 * Подключение к Supabase.
 *
 * Vite встраивает в сборку ТОЛЬКО переменные с префиксом VITE_ и только в момент
 * сборки (npm run build). Поэтому в Vercel → Settings → Environment Variables
 * должны быть:
 *   VITE_SUPABASE_URL       — https://<project-ref>.supabase.co
 *   VITE_SUPABASE_ANON_KEY  — публичный ключ: Publishable (sb_publishable_…) или legacy anon (eyJ…)
 * После изменения переменных нужен Redeploy.
 *
 * Секретные ключи (sb_secret_…, service_role) в браузер передавать нельзя —
 * такой ключ отклоняется ниже.
 */

/** Убирает пробелы, переносы строк и случайные кавычки вокруг значения. */
function clean(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"`]+|['"`]+$/g, '').trim();
}

/** Приводит адрес проекта к виду https://<ref>.supabase.co. */
export function normalizeUrl(raw: string): { url: string; fixed: string[] } {
  const fixed: string[] = [];
  let u = raw;
  if (!u) return { url: '', fixed };
  if (!/^https?:\/\//i.test(u)) {
    u = `https://${u}`;
    fixed.push('добавлен https://');
  }
  // частая опечатка: .supabase.com вместо .supabase.co
  if (/\.supabase\.com(?=[/:?#]|$)/i.test(u)) {
    u = u.replace(/\.supabase\.com(?=[/:?#]|$)/i, '.supabase.co');
    fixed.push('.supabase.com → .supabase.co');
  }
  // лишний путь (например, скопирован адрес REST API) и слэш в конце
  try {
    const parsed = new URL(u);
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) fixed.push('убран лишний путь после домена');
    u = `${parsed.protocol}//${parsed.host}`;
  } catch {
    return { url: '', fixed };
  }
  return { url: u, fixed };
}

/**
 * Исправляет ключ, вставленный с повтором:
 *   sb_publishable_sb_publishable_ABCABC  →  sb_publishable_ABC
 */
export function normalizeKey(raw: string): { key: string; fixed: string[] } {
  const fixed: string[] = [];
  let k = raw;
  // ключ целиком вставлен два раза подряд
  const h = k.length / 2;
  if (k.length >= 40 && Number.isInteger(h) && k.slice(0, h) === k.slice(h)) {
    k = k.slice(0, h);
    fixed.push('убран повтор ключа');
  }
  for (const prefix of ['sb_publishable_', 'sb_secret_']) {
    if (!k.startsWith(prefix)) continue;
    // повторённый префикс
    while (k.startsWith(prefix + prefix)) {
      k = k.slice(prefix.length);
      if (!fixed.length) fixed.push('убран повторённый префикс ключа');
    }
    // тело ключа, вставленное два раза подряд
    let body = k.slice(prefix.length);
    if (body.startsWith(prefix)) body = body.slice(prefix.length);
    const half = body.length / 2;
    if (body.length >= 20 && Number.isInteger(half) && body.slice(0, half) === body.slice(half)) {
      body = body.slice(0, half);
      fixed.push('убран повтор ключа');
    }
    k = prefix + body;
  }
  // JWT-ключ, вставленный дважды подряд
  const jwt = k.match(/^(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)eyJ/);
  if (jwt && k === jwt[1] + jwt[1]) {
    k = jwt[1];
    fixed.push('убран повтор ключа');
  }
  return { key: k, fixed };
}

/** Секретный ключ в браузере — это утечка полного доступа к базе. */
function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  if (key.startsWith('eyJ')) {
    try {
      const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

const env = import.meta.env;
const rawUrl = clean(env.VITE_SUPABASE_URL);
// основное имя + допустимые альтернативы (новые ключи Supabase называются «publishable»)
const envKey = clean(env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_KEY);
const { key: rawKey, fixed: keyFixed } = normalizeKey(envKey);

const { url, fixed: urlFixed } = normalizeUrl(rawUrl);

export type ConfigProblem = 'missing_url' | 'bad_url' | 'missing_key' | 'secret_key' | null;

function detectProblem(): ConfigProblem {
  if (!rawUrl) return 'missing_url';
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url)) {
    // свой домен (custom domain) тоже допустим, если это корректный https-адрес
    if (!url || !url.startsWith('https://')) return 'bad_url';
  }
  if (!rawKey) return 'missing_key';
  if (isSecretKey(rawKey)) return 'secret_key';
  return null;
}

export const configProblem: ConfigProblem = detectProblem();
export const isConfigured = configProblem === null;

const HINTS: Record<Exclude<ConfigProblem, null>, string> = {
  missing_url: 'Не задана переменная VITE_SUPABASE_URL (Vercel → Settings → Environment Variables), затем Redeploy.',
  bad_url: 'VITE_SUPABASE_URL имеет неверный формат. Ожидается https://<project-ref>.supabase.co',
  missing_key:
    'Не задана переменная VITE_SUPABASE_ANON_KEY (публичный Publishable/anon ключ). Проверьте точное имя: префикс должен быть VITE_, затем Redeploy.',
  secret_key:
    'В VITE_SUPABASE_ANON_KEY указан СЕКРЕТНЫЙ ключ (sb_secret_/service_role). Его нельзя использовать на сайте — укажите Publishable (anon) ключ и смените секретный ключ в Supabase.',
};

if (configProblem) {
  console.error(`[K.Clinic] Supabase не подключён: ${HINTS[configProblem]}`);
} else {
  if (urlFixed.length)
    console.warn(`[K.Clinic] Адрес VITE_SUPABASE_URL автоматически исправлен (${urlFixed.join(', ')}). Исправьте значение в Vercel.`);
  if (keyFixed.length)
    console.warn(`[K.Clinic] Ключ VITE_SUPABASE_ANON_KEY автоматически исправлен (${keyFixed.join(', ')}). Исправьте значение в Vercel.`);
}

export const supabase: SupabaseClient | null = isConfigured
  ? createClient(url, rawKey, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

export function db(): SupabaseClient {
  if (!supabase) throw new Error('NOT_CONFIGURED');
  return supabase;
}
