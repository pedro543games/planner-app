import { getDatabase, executarNaFila } from "./database";

/**
 * Contas do usuário (tabela `bancos`, estendida na migration 21).
 *
 * "Conta" é onde o dinheiro fica: os bancos com importador de CSV
 * (nubank/inter/bb, semeados por garantirBancosSuportados) e contas
 * criadas no import de OFX de outros bancos (`criarContaSimples`).
 *
 * Contas personalizadas, cartões, ajuste de saldo e transferências
 * entre contas foram removidos antes da publicação (geravam lançamentos
 * duplicados). O schema continua igual — colunas `tipo`, `saldo_inicial`
 * e `transferencia_id` seguem existindo para não quebrar bancos e
 * backups de quem usou a versão de teste. As funções de transferência
 * abaixo servem só para editar/excluir/desfazer transferências antigas:
 * duas linhas em `transacoes` com o mesmo `transferencia_id` (SAÍDA na
 * origem + ENTRADA no destino), fora de receitas/despesas/orçamento (ver
 * `excluirTransferencias` em queries.ts).
 */

export type TipoConta = "conta" | "cartao";

export type Conta = {
  id: string;
  nome: string;
  sigla: string;
  cor: string;
  tipo: TipoConta;
  saldoInicial: number;
  diaFechamento: number | null; // só cartão: 1..31
  diaVencimento: number | null; // só cartão: 1..31
  personalizada: boolean; // criada pelo usuário (pode editar nome/excluir)
  arquivada: boolean; // some dos seletores, mas o histórico continua
};

export type ContaComSaldo = Conta & {
  saldo: number; // saldo_inicial + entradas - saídas (com transferências)
  quantidadeTransacoes: number;
};

type LinhaConta = {
  id: string;
  nome: string;
  sigla: string;
  cor: string;
  tipo: TipoConta;
  saldo_inicial: number;
  dia_fechamento: number | null;
  dia_vencimento: number | null;
  personalizada: number;
  arquivada: number;
};

const COLUNAS_CONTA = `b.id, b.nome, b.sigla, b.cor, b.tipo, b.saldo_inicial, b.dia_fechamento,
  b.dia_vencimento, b.personalizada, b.arquivada`;

function mapearConta(l: LinhaConta): Conta {
  return {
    id: l.id,
    nome: l.nome,
    sigla: l.sigla,
    cor: l.cor,
    tipo: l.tipo,
    saldoInicial: l.saldo_inicial ?? 0,
    diaFechamento: l.dia_fechamento,
    diaVencimento: l.dia_vencimento,
    personalizada: l.personalizada === 1,
    arquivada: l.arquivada === 1,
  };
}

function gerarId(prefixo: string): string {
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Todas as contas (inclusive arquivadas) com saldo calculado. LEFT JOIN
 * para contas sem nenhuma transação também aparecerem (ex: conta nova
 * só com saldo inicial). Ordem: contas antes de cartões, depois nome.
 */
export async function listarContasComSaldo(): Promise<ContaComSaldo[]> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    const linhas = await db.getAllAsync<LinhaConta & { movimento: number; quantidade: number }>(
      `SELECT ${COLUNAS_CONTA},
         COALESCE(SUM(CASE WHEN t.tipo = 'entrada' THEN t.valor WHEN t.tipo = 'saida' THEN -t.valor ELSE 0 END), 0) as movimento,
         COUNT(t.id) as quantidade
       FROM bancos b
       LEFT JOIN transacoes t ON t.banco_id = b.id
       GROUP BY b.id
       ORDER BY CASE b.tipo WHEN 'conta' THEN 0 ELSE 1 END, b.nome COLLATE NOCASE ASC;`
    );
    return linhas.map((l) => ({
      ...mapearConta(l),
      saldo: (l.saldo_inicial ?? 0) + l.movimento,
      quantidadeTransacoes: l.quantidade,
    }));
  });
}

// Paleta para contas criadas no import de OFX — cores de banco comuns no
// Brasil + neutras, todas legíveis com a sigla em branco por cima.
const CORES_CONTA = [
  "#8D11DA", "#FF7A01", "#E8C400", "#CC092F", "#EC0000", "#0A5EB0",
  "#00A868", "#1D9E75", "#378ADD", "#E24B4A", "#6B778C", "#2F3A4D",
];

/** Sigla automática: iniciais das 2 primeiras palavras ("Caixa Econômica" -> "CE"). */
function siglaAutomatica(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return "?";
  if (palavras.length === 1) return palavras[0].slice(0, 2).toUpperCase();
  return (palavras[0][0] + palavras[1][0]).toUpperCase();
}

/**
 * Cria uma conta só com o nome (sigla e cor automáticas, sem saldo
 * inicial). Usada no import de OFX de banco fora do catálogo — é o
 * único jeito de criar conta desde que "Minhas contas" saiu do app.
 */
export async function criarContaSimples(nome: string): Promise<string> {
  const nomeLimpo = nome.trim();
  if (!nomeLimpo) throw new Error("Informe o nome do banco.");
  const id = gerarId("conta");
  await executarNaFila(async () => {
    const db = await getDatabase();
    const r = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) as n FROM bancos;`);
    const cor = CORES_CONTA[(r?.n ?? 0) % CORES_CONTA.length];
    await db.runAsync(
      `INSERT INTO bancos (id, nome, sigla, cor, tipo, saldo_inicial, personalizada, arquivada)
       VALUES (?, ?, ?, ?, 'conta', 0, 1, 0);`,
      [id, nomeLimpo, siglaAutomatica(nomeLimpo), cor]
    );
  });
  return id;
}

export type PernasTransferencia = {
  transferenciaId: string;
  saida: { id: string; bancoId: string; nome: string } | null;
  entrada: { id: string; bancoId: string; nome: string } | null;
  valor: number;
  data: string;
};

export async function obterTransferencia(transferenciaId: string): Promise<PernasTransferencia | null> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    const linhas = await db.getAllAsync<{
      id: string; banco_id: string; nome: string; tipo: "entrada" | "saida"; valor: number; data: string;
    }>(
      `SELECT id, banco_id, nome, tipo, valor, data FROM transacoes WHERE transferencia_id = ?;`,
      [transferenciaId]
    );
    if (linhas.length === 0) return null;
    const s = linhas.find((l) => l.tipo === "saida");
    const e = linhas.find((l) => l.tipo === "entrada");
    return {
      transferenciaId,
      saida: s ? { id: s.id, bancoId: s.banco_id, nome: s.nome } : null,
      entrada: e ? { id: e.id, bancoId: e.banco_id, nome: e.nome } : null,
      valor: linhas[0].valor,
      data: linhas[0].data,
    };
  });
}

/** Edita valor/data (e opcionalmente o nome) das DUAS pernas juntas. */
export async function atualizarTransferencia(
  transferenciaId: string,
  campos: { valor: number; data: string; nome?: string }
): Promise<void> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE transacoes SET valor = ?, data = ? WHERE transferencia_id = ?;`,
        [campos.valor, campos.data, transferenciaId]
      );
      if (campos.nome?.trim()) {
        await db.runAsync(`UPDATE transacoes SET nome = ? WHERE transferencia_id = ?;`, [
          campos.nome.trim(),
          transferenciaId,
        ]);
      }
    });
  });
}

/** Exclui as duas pernas. */
export async function excluirTransferencia(transferenciaId: string): Promise<void> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    await db.runAsync(`DELETE FROM transacoes WHERE transferencia_id = ?;`, [transferenciaId]);
  });
}

/**
 * Desfaz o vínculo: as duas linhas continuam existindo, mas voltam a
 * ser entrada/saída comuns (contam de novo em receitas/despesas). Usado
 * quando o app (ou o usuário) marcou como transferência por engano.
 */
export async function desfazerTransferencia(transferenciaId: string): Promise<void> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    await db.runAsync(
      `UPDATE transacoes SET transferencia_id = NULL, categoria_id = NULL, categoria_icone = NULL
       WHERE transferencia_id = ? AND categoria_id = 'transferencia';`,
      [transferenciaId]
    );
    await db.runAsync(`UPDATE transacoes SET transferencia_id = NULL WHERE transferencia_id = ?;`, [
      transferenciaId,
    ]);
  });
}
