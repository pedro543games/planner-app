import { getDatabase, executarNaFila } from "./database";
import { garantirBancosSuportados } from "./queries";
import { obterCategoriaPorId, CategoriaId } from "./categorias";

/**
 * Dados de EXEMPLO para quem escolhe "Só olhar primeiro" nos passos
 * iniciais: ~3 meses de transações com cara de extrato real (salário,
 * aluguel, mercado, apps, contas), para a pessoa ver Início, gráficos e
 * Relatório funcionando antes de lançar os próprios dados.
 *
 * Regras (para os exemplos nunca se passarem por dados reais):
 * - SÓ transações. Nada de metas, limites, contas a pagar ou lembretes —
 *   esses agendam notificações ou disparam alertas.
 * - Toda linha tem `identificador_externo` começando com PREFIXO_EXEMPLO:
 *   é por ele que o app sabe que há exemplos (aviso na Início), tira os
 *   exemplos das contas reais (Primeiros passos, sugestões, alertas) e
 *   apaga só eles ("Apagar exemplos") sem tocar no que é do usuário.
 * - Não é o gerador de massa de desenvolvimento (dadosTesteDev), que é
 *   bloqueado fora de __DEV__ e serve para medir desempenho.
 */
export const PREFIXO_EXEMPLO = "exemplo-";

/** Condição SQL "não é exemplo" para a coluna da tabela transacoes. */
export const SQL_NAO_EXEMPLO = `(identificador_externo IS NULL OR identificador_externo NOT LIKE '${PREFIXO_EXEMPLO}%')`;

type Modelo = {
  nome: string;
  categoria: CategoriaId;
  tipo: "entrada" | "saida";
  min: number;
  max: number;
};

// Gastos do dia a dia, sorteados ao longo do mês.
const DIA_A_DIA: Modelo[] = [
  {
    nome: "Mercado Extra",
    categoria: "mercado",
    tipo: "saida",
    min: 80,
    max: 420,
  },
  {
    nome: "Padaria Central",
    categoria: "alimentacao",
    tipo: "saida",
    min: 8,
    max: 35,
  },
  { nome: "iFood", categoria: "alimentacao", tipo: "saida", min: 28, max: 95 },
  { nome: "Uber", categoria: "transporte", tipo: "saida", min: 12, max: 48 },
  {
    nome: "Posto Ipiranga",
    categoria: "transporte",
    tipo: "saida",
    min: 120,
    max: 260,
  },
  {
    nome: "Farmácia Drogasil",
    categoria: "saude",
    tipo: "saida",
    min: 18,
    max: 140,
  },
  { nome: "Cinema", categoria: "lazer", tipo: "saida", min: 30, max: 90 },
  { nome: "Shopee", categoria: "compras", tipo: "saida", min: 25, max: 210 },
  {
    nome: "Restaurante",
    categoria: "alimentacao",
    tipo: "saida",
    min: 45,
    max: 180,
  },
  {
    nome: "Pix recebido",
    categoria: "renda_extra",
    tipo: "entrada",
    min: 50,
    max: 300,
  },
];

// Fixos do mês: (dia, modelo com valor fixo).
const FIXOS: { dia: number; modelo: Modelo }[] = [
  {
    dia: 5,
    modelo: {
      nome: "Salário",
      categoria: "salario",
      tipo: "entrada",
      min: 4800,
      max: 4800,
    },
  },
  {
    dia: 10,
    modelo: {
      nome: "Aluguel",
      categoria: "casa",
      tipo: "saida",
      min: 1500,
      max: 1500,
    },
  },
  {
    dia: 12,
    modelo: {
      nome: "Conta de luz",
      categoria: "contas",
      tipo: "saida",
      min: 140,
      max: 210,
    },
  },
  {
    dia: 15,
    modelo: {
      nome: "Internet",
      categoria: "contas",
      tipo: "saida",
      min: 99.9,
      max: 99.9,
    },
  },
  {
    dia: 18,
    modelo: {
      nome: "Netflix",
      categoria: "assinaturas",
      tipo: "saida",
      min: 44.9,
      max: 44.9,
    },
  },
  {
    dia: 20,
    modelo: {
      nome: "Academia",
      categoria: "saude",
      tipo: "saida",
      min: 119.9,
      max: 119.9,
    },
  },
];

const BANCOS = ["nubank", "inter"];
const p2 = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const sortear = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const valorEntre = (min: number, max: number) =>
  Math.round((min + Math.random() * (max - min)) * 100) / 100;

/**
 * Insere os exemplos (os 2 meses anteriores + o mês atual até hoje),
 * numa transação SQL só. Retorna quantas linhas entraram.
 */
export async function criarDadosExemplo(): Promise<number> {
  // FK de transacoes.banco_id.
  await garantirBancosSuportados();

  const hoje = new Date();
  const linhas: { data: string; m: Modelo }[] = [];
  for (let k = 2; k >= 0; k--) {
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth() - k;
    const base = new Date(ano, mes, 1);
    const ultimoDia =
      k === 0
        ? hoje.getDate()
        : new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    for (const f of FIXOS) {
      if (f.dia <= ultimoDia)
        linhas.push({
          data: iso(new Date(base.getFullYear(), base.getMonth(), f.dia)),
          m: f.modelo,
        });
    }
    // ~1,5 gasto por dia corrido.
    const quantidade = Math.round(ultimoDia * 1.5);
    for (let i = 0; i < quantidade; i++) {
      const dia = 1 + Math.floor(Math.random() * ultimoDia);
      linhas.push({
        data: iso(new Date(base.getFullYear(), base.getMonth(), dia)),
        m: sortear(DIA_A_DIA),
      });
    }
  }

  return executarNaFila(async () => {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (let i = 0; i < linhas.length; i++) {
        const { data, m } = linhas[i];
        const categoria = obterCategoriaPorId(m.categoria);
        await db.runAsync(
          `INSERT INTO transacoes
             (id, nome, subtitulo, valor, tipo, data, hora, banco_id, status,
              categoria_icone, categoria_id, identificador_externo)
           VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 'concluida', ?, ?, ?);`,
          [
            `${PREFIXO_EXEMPLO}${Date.now()}-${i}`,
            m.nome,
            categoria?.nome ?? "Outros",
            valorEntre(m.min, m.max),
            m.tipo,
            data,
            sortear(BANCOS),
            categoria?.icone ?? null,
            m.categoria,
            `${PREFIXO_EXEMPLO}${i}-${Math.random().toString(36).slice(2, 8)}`,
          ],
        );
      }
    });
    return linhas.length;
  });
}

/** Apaga SÓ os exemplos. Vínculos com metas caem junto (ON DELETE CASCADE). */
export async function apagarDadosExemplo(): Promise<number> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    const r = await db.runAsync(
      `DELETE FROM transacoes WHERE identificador_externo LIKE ?;`,
      [`${PREFIXO_EXEMPLO}%`],
    );
    return r.changes;
  });
}

export type EstadoInicial = {
  /** Transações do usuário (sem contar exemplos). */
  transacoesReais: number;
  /** Há exemplos no banco (mostra o aviso "dados de exemplo"). */
  temExemplos: boolean;
  /** Algum limite de gasto definido, em qualquer mês. */
  temLimite: boolean;
};

/** Três contagens baratas para Primeiros passos, aviso e telas vazias. */
export async function obterEstadoInicial(): Promise<EstadoInicial> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    const r = await db.getFirstAsync<{
      reais: number;
      exemplos: number;
      limites: number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM transacoes WHERE ${SQL_NAO_EXEMPLO}) AS reais,
         (SELECT COUNT(*) FROM transacoes WHERE identificador_externo LIKE '${PREFIXO_EXEMPLO}%') AS exemplos,
         (SELECT COUNT(*) FROM limite_categoria) AS limites;`,
    );
    return {
      transacoesReais: r?.reais ?? 0,
      temExemplos: (r?.exemplos ?? 0) > 0,
      temLimite: (r?.limites ?? 0) > 0,
    };
  });
}

/** Só a checagem de exemplos (para os alertas não dispararem com eles). */
export async function existemDadosExemplo(): Promise<boolean> {
  return executarNaFila(async () => {
    const db = await getDatabase();
    const r = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM transacoes WHERE identificador_externo LIKE '${PREFIXO_EXEMPLO}%' LIMIT 1;`,
    );
    return (r?.n ?? 0) > 0;
  });
}
