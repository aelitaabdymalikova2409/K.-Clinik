/** Пишет понятную ошибку Supabase в консоль браузера (для диагностики, без ключей). */
export function logError(context: string, err: unknown) {
  const e = err as { message?: string; code?: string; details?: string; hint?: string; status?: number } | null;
  console.error(`[K.Clinic] ${context}:`, e?.message ?? err, e?.code ? `(code ${e.code})` : '', e?.hint ?? '');
}

/** Достаёт код ошибки (SLOT_TAKEN, NOT_FOUND …) из ошибки Supabase/PostgREST. */
export function errorCode(err: unknown): string {
  const msg =
    typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : String(err ?? '');
  const m = msg.match(/\b([A-Z][A-Z_]{4,})\b/);
  return m ? m[1] : 'UNKNOWN';
}
