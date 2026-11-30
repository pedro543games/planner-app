/**
 * Data do banco -> Date. Aceita ISO ("2026-11-30T12:00:00.000Z") e o
 * formato do SQLite datetime('now') ("2026-11-30 12:00:00", em UTC, sem
 * fuso).
 */
export function lerDataBanco(iso: string): Date {
  return new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
}

/**
 * "hoje", "ontem", "há 3 dias", "há 2 sem.", "há 2 meses" a partir de
 * uma data do banco. Aproximação simples — só para dar noção.
 */
export function haQuanto(iso: string, { semanas = false } = {}): string {
  const diffMs = Date.now() - lerDataBanco(iso).getTime();
  if (Number.isNaN(diffMs)) return "data desconhecida";
  const dias = Math.floor(diffMs / 86_400_000);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (semanas && dias >= 7 && dias < 30) {
    const s = Math.floor(dias / 7);
    return s === 1 ? "há 1 sem." : `há ${s} sem.`;
  }
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? "há 1 mês" : `há ${meses} meses`;
}
