import { getDatabase, executarNaFila } from "./database";

/** O que marcar com bolinha no calendário do SeletorData. */
export type TipoDiasMarcados = "transacoes" | "compromissos";

/**
 * Dias ("aaaa-mm-dd") de um mês que já têm lançamento — as bolinhas do
 * calendário, para o usuário ver onde já lançou e não duplicar.
 * `mes` é 0-11. Uma consulta leve por mês exibido (DISTINCT na data;
 * transacoes tem índice por data e compromissos é uma tabela pequena).
 */
export async function listarDiasMarcados(
  tipo: TipoDiasMarcados,
  ano: number,
  mes: number,
): Promise<Set<string>> {
  const p = (n: number) => String(n).padStart(2, "0");
  const inicio = `${ano}-${p(mes + 1)}-01`;
  const fimMes = new Date(ano, mes + 1, 0).getDate();
  const fim = `${ano}-${p(mes + 1)}-${p(fimMes)}`;

  return executarNaFila(async () => {
    const db = await getDatabase();
    const sql =
      tipo === "transacoes"
        ? `SELECT DISTINCT data AS dia FROM transacoes WHERE data >= ? AND data <= ?;`
        : `SELECT DISTINCT data_vencimento AS dia FROM compromissos WHERE data_vencimento >= ? AND data_vencimento <= ?;`;
    const linhas = await db.getAllAsync<{ dia: string }>(sql, [inicio, fim]);
    return new Set(linhas.map((l) => l.dia.slice(0, 10)));
  });
}
