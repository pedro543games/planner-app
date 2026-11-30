/**
 * Datas usadas pelos blocos do Resumo do Planejamento. Tudo em ISO
 * local "aaaa-mm-dd" (sem fuso), igual ao resto do app.
 */

/** ISO de (ano, mês 0-11, dia). */
export function paraIso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Primeiro e último dia (ISO) do mês 0-11. */
export function limitesDoMes(
  ano: number,
  mes: number,
): { inicio: string; fim: string } {
  const ultimoDia = new Date(ano, mes + 1, 0).getDate();
  return { inicio: paraIso(ano, mes, 1), fim: paraIso(ano, mes, ultimoDia) };
}

function paraData(iso: string): Date {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

/** Dias de `deIso` até `ateIso` (negativo = já passou). */
export function diasEntre(deIso: string, ateIso: string): number {
  return Math.round(
    (paraData(ateIso).getTime() - paraData(deIso).getTime()) / 86_400_000,
  );
}

/** `iso` + `dias` dias, em ISO. */
export function somarDias(iso: string, dias: number): string {
  const d = paraData(iso);
  d.setDate(d.getDate() + dias);
  return paraIso(d.getFullYear(), d.getMonth(), d.getDate());
}

/** "Hoje", "Amanhã", "Em 5 dias", "Há 3 dias" — prazo relativo a hoje. */
export function textoPrazo(hojeIso: string, dataIso: string): string {
  const dias = diasEntre(hojeIso, dataIso);
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Amanhã";
  if (dias === -1) return "Ontem";
  return dias > 0 ? `Em ${dias} dias` : `Há ${Math.abs(dias)} dias`;
}
