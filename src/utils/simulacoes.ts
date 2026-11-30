/**
 * Motor de cálculo das simulações do Planejamento — funções PURAS, sem
 * estado nem acesso a banco. Cada simulador recebe os parâmetros de
 * entrada e devolve um resultado já pronto para a UI exibir (valores
 * agregados + uma série temporal para o gráfico).
 *
 * Todas as taxas de entrada são ANUAIS em porcentagem (ex: 9.5 = 9,5%
 * a.a.); a conversão para taxa mensal equivalente é feita internamente
 * por juros compostos: (1 + i_ano) ^ (1/12) - 1.
 */

export type PontoSerie = { x: number; y: number };

/** (1 + taxaAnualPct/100) ^ (1/12) - 1 */
export function taxaMensalEquivalente(taxaAnualPct: number): number {
  return Math.pow(1 + taxaAnualPct / 100, 1 / 12) - 1;
}

// ---------------------------------------------------------------------------
// FINANCIAMENTO / EMPRÉSTIMO — Tabela Price (parcela fixa)
// ---------------------------------------------------------------------------

export type ParametrosFinanciamento = {
  valorBem: number; // valor do imóvel/bem
  entrada: number; // quanto o usuário dá de entrada
  prazoMeses: number;
  taxaAnualPct: number;
};

export type ResultadoFinanciamento = {
  valorFinanciado: number;
  parcelaMensal: number;
  totalPago: number; // soma de todas as parcelas
  jurosPagos: number; // totalPago - valorFinanciado
  custoEfetivoTotalPct: number; // totalPago / valorFinanciado - 1, em %
  saldoDevedor: PontoSerie[]; // x = mês (0..prazo), y = saldo restante
};

export function simularFinanciamento(p: ParametrosFinanciamento): ResultadoFinanciamento {
  const valorFinanciado = Math.max(p.valorBem - p.entrada, 0);
  const i = taxaMensalEquivalente(p.taxaAnualPct);
  const n = Math.max(Math.round(p.prazoMeses), 1);

  // Parcela Price. Se a taxa for ~0, cai em divisão simples.
  const parcelaMensal =
    i < 1e-9 ? valorFinanciado / n : (valorFinanciado * i) / (1 - Math.pow(1 + i, -n));

  const saldoDevedor: PontoSerie[] = [{ x: 0, y: valorFinanciado }];
  let saldo = valorFinanciado;
  for (let mes = 1; mes <= n; mes++) {
    const juros = saldo * i;
    const amortizacao = parcelaMensal - juros;
    saldo = Math.max(saldo - amortizacao, 0);
    saldoDevedor.push({ x: mes, y: saldo });
  }

  const totalPago = parcelaMensal * n;
  const jurosPagos = totalPago - valorFinanciado;
  const custoEfetivoTotalPct = valorFinanciado > 0 ? (totalPago / valorFinanciado - 1) * 100 : 0;

  return {
    valorFinanciado,
    parcelaMensal,
    totalPago,
    jurosPagos,
    custoEfetivoTotalPct,
    saldoDevedor,
  };
}

// ---------------------------------------------------------------------------
// EMPRÉSTIMO — Tabela Price, sem entrada (o valor solicitado É o financiado)
// ---------------------------------------------------------------------------
//
// Mesma matemática do financiamento, mas sem o conceito de entrada: no
// empréstimo pessoal o usuário pede um valor e paga esse valor + juros.
// Reaproveita simularFinanciamento internamente (entrada = 0).

export type ParametrosEmprestimo = {
  valorSolicitado: number;
  prazoMeses: number;
  taxaAnualPct: number;
};

export type ResultadoEmprestimo = {
  parcelaMensal: number;
  totalPago: number;
  jurosPagos: number;
  custoEfetivoTotalPct: number;
  saldoDevedor: PontoSerie[];
};

export function simularEmprestimo(p: ParametrosEmprestimo): ResultadoEmprestimo {
  const base = simularFinanciamento({
    valorBem: p.valorSolicitado,
    entrada: 0,
    prazoMeses: p.prazoMeses,
    taxaAnualPct: p.taxaAnualPct,
  });
  return {
    parcelaMensal: base.parcelaMensal,
    totalPago: base.totalPago,
    jurosPagos: base.jurosPagos,
    custoEfetivoTotalPct: base.custoEfetivoTotalPct,
    saldoDevedor: base.saldoDevedor,
  };
}

// ---------------------------------------------------------------------------
// INVESTIMENTO — aporte inicial + aportes mensais, juros compostos
// ---------------------------------------------------------------------------

/**
 * O simulador de investimento tem três modos, todos salvos com
 * `tipo: "investimento"` no banco (o CHECK da tabela não precisa mudar):
 * - "acumular": aporte inicial + aportes mensais rendendo (o original);
 * - "retiradas": tenho X, rende Y e retiro Z por mês — quanto sobra;
 * - "renda": quanto preciso ter para viver de X por mês só dos juros.
 * Simulações salvas antes dos modos não têm `modo` — valem "acumular".
 */
export type ModoInvestimento = "acumular" | "retiradas" | "renda";

/** Só muda a EXIBIÇÃO do período; `meses` é sempre a fonte da verdade. */
export type UnidadePeriodo = "meses" | "anos";

/** Teto do período (100 anos) — evita laço gigante e path SVG enorme se digitarem 9999 anos. */
export const PERIODO_MAXIMO_MESES = 1200;

export type ParametrosInvestimento = {
  // No modo "retiradas" é o valor já investido; no "renda", o que a
  // pessoa já tem hoje rumo ao patrimônio necessário.
  aporteInicial: number;
  aporteMensal: number;
  meses: number;
  taxaAnualPct: number;
  modo?: ModoInvestimento;
  unidadePeriodo?: UnidadePeriodo;
  retiradaMensal?: number; // modo "retiradas"
  rendaMensalDesejada?: number; // modo "renda"
};

function limitarMeses(meses: number): number {
  return Math.min(Math.max(Math.round(meses), 1), PERIODO_MAXIMO_MESES);
}

export type ResultadoInvestimento = {
  modo?: "acumular";
  montanteFinal: number;
  totalInvestido: number; // aporteInicial + aporteMensal * meses
  rendimento: number; // montanteFinal - totalInvestido
  rendimentoPct: number; // rendimento / totalInvestido, em %
  evolucao: PontoSerie[]; // x = mês (0..meses), y = montante acumulado
};

export function simularInvestimento(p: ParametrosInvestimento): ResultadoInvestimento {
  const i = taxaMensalEquivalente(p.taxaAnualPct);
  const n = limitarMeses(p.meses);

  const evolucao: PontoSerie[] = [{ x: 0, y: p.aporteInicial }];
  let montante = p.aporteInicial;
  for (let mes = 1; mes <= n; mes++) {
    // Rende sobre o saldo do mês anterior e recebe o aporte no fim do mês.
    montante = montante * (1 + i) + p.aporteMensal;
    evolucao.push({ x: mes, y: montante });
  }

  const totalInvestido = p.aporteInicial + p.aporteMensal * n;
  const rendimento = montante - totalInvestido;
  const rendimentoPct = totalInvestido > 0 ? (rendimento / totalInvestido) * 100 : 0;

  return {
    modo: "acumular",
    montanteFinal: montante,
    totalInvestido,
    rendimento,
    rendimentoPct,
    evolucao,
  };
}

// ---------------------------------------------------------------------------
// INVESTIMENTO / RETIRADAS — saldo investido rendendo com saque mensal fixo
// ---------------------------------------------------------------------------

export type ResultadoRetiradas = {
  modo: "retiradas";
  saldoFinal: number; // o que sobra ao fim do período (>= 0)
  totalRetirado: number; // soma do que de fato foi sacado (o último saque pode ser parcial)
  rendimentos: number; // juros ganhos no período
  // Mês em que o dinheiro acaba (pode ser depois do período simulado).
  // null = nunca acaba: a retirada cabe dentro do rendimento mensal.
  mesesAteZerar: number | null;
  // Maior retirada mensal que não consome o valor investido (só os juros).
  retiradaSustentavel: number;
  evolucao: PontoSerie[]; // x = mês, y = saldo
};

export function simularRetiradas(p: ParametrosInvestimento): ResultadoRetiradas {
  const i = taxaMensalEquivalente(p.taxaAnualPct);
  const n = limitarMeses(p.meses);
  const saldoInicial = Math.max(p.aporteInicial, 0);
  const retirada = Math.max(p.retiradaMensal ?? 0, 0);

  // Mesma convenção do modo acumular: rende sobre o saldo do mês
  // anterior e o saque acontece no fim do mês.
  const evolucao: PontoSerie[] = [{ x: 0, y: saldoInicial }];
  let saldo = saldoInicial;
  let totalRetirado = 0;
  for (let mes = 1; mes <= n; mes++) {
    const disponivel = saldo * (1 + i);
    const saque = Math.min(retirada, disponivel);
    saldo = disponivel - saque;
    totalRetirado += saque;
    evolucao.push({ x: mes, y: saldo });
  }

  const retiradaSustentavel = saldoInicial * i;

  // Quando o dinheiro acaba — fórmula fechada (vale além do período
  // simulado): n = -ln(1 - P·i/W) / ln(1 + i). Arredonda para cima
  // porque o mês do último saque (parcial) ainda conta.
  let mesesAteZerar: number | null;
  if (saldoInicial <= 0) {
    mesesAteZerar = 0;
  } else if (retirada <= 0 || retirada <= retiradaSustentavel + 1e-9) {
    mesesAteZerar = null;
  } else if (i < 1e-9) {
    mesesAteZerar = Math.ceil(saldoInicial / retirada - 1e-9);
  } else {
    mesesAteZerar = Math.ceil(-Math.log(1 - (saldoInicial * i) / retirada) / Math.log(1 + i) - 1e-9);
  }

  return {
    modo: "retiradas",
    saldoFinal: saldo,
    totalRetirado,
    rendimentos: saldo + totalRetirado - saldoInicial,
    mesesAteZerar,
    retiradaSustentavel,
    evolucao,
  };
}

// ---------------------------------------------------------------------------
// INVESTIMENTO / RENDA PASSIVA — patrimônio para viver só dos juros
// ---------------------------------------------------------------------------

export type ResultadoRendaPassiva = {
  modo: "renda";
  // Patrimônio cujo rendimento mensal paga a renda desejada sem
  // consumir o principal (renda / taxa mensal). null = taxa zero,
  // nenhum patrimônio finito resolve.
  patrimonioNecessario: number | null;
  // Aporte mensal para sair do que já tem hoje e chegar ao patrimônio
  // necessário no prazo informado. 0 = o que já tem basta.
  aporteMensalNecessario: number | null;
  totalAportado: number | null; // já tem + aportes do prazo
  rendimentoNoPrazo: number | null; // juros ganhos até chegar lá
  evolucao: PontoSerie[]; // x = mês, y = patrimônio rumo à meta
};

export function simularRendaPassiva(p: ParametrosInvestimento): ResultadoRendaPassiva {
  const i = taxaMensalEquivalente(p.taxaAnualPct);
  const n = limitarMeses(p.meses);
  const jaTem = Math.max(p.aporteInicial, 0);
  const renda = Math.max(p.rendaMensalDesejada ?? 0, 0);

  if (i < 1e-9) {
    return {
      modo: "renda",
      patrimonioNecessario: null,
      aporteMensalNecessario: null,
      totalAportado: null,
      rendimentoNoPrazo: null,
      evolucao: [
        { x: 0, y: jaTem },
        { x: n, y: jaTem },
      ],
    };
  }

  const patrimonioNecessario = renda / i;
  const fator = Math.pow(1 + i, n);
  // Valor futuro de uma série: VF = VP·(1+i)^n + A·((1+i)^n − 1)/i  ⇒  isola A.
  const aporteMensalNecessario = Math.max(((patrimonioNecessario - jaTem * fator) * i) / (fator - 1), 0);

  const evolucao: PontoSerie[] = [{ x: 0, y: jaTem }];
  let montante = jaTem;
  for (let mes = 1; mes <= n; mes++) {
    montante = montante * (1 + i) + aporteMensalNecessario;
    evolucao.push({ x: mes, y: montante });
  }

  const totalAportado = jaTem + aporteMensalNecessario * n;

  return {
    modo: "renda",
    patrimonioNecessario,
    aporteMensalNecessario,
    totalAportado,
    rendimentoNoPrazo: montante - totalAportado,
    evolucao,
  };
}

export type ResultadoInvestimentoQualquer = ResultadoInvestimento | ResultadoRetiradas | ResultadoRendaPassiva;

/** Despacha para o cálculo do modo (sem `modo` = "acumular", simulações antigas). */
export function simularInvestimentoPorModo(p: ParametrosInvestimento): ResultadoInvestimentoQualquer {
  if (p.modo === "retiradas") return simularRetiradas(p);
  if (p.modo === "renda") return simularRendaPassiva(p);
  return simularInvestimento(p);
}

// ---------------------------------------------------------------------------
// Formatação de período (compartilhada entre tela, lista salva e PDF)
// ---------------------------------------------------------------------------

/** "60 meses", "1 mês", "5 anos", "1 ano" — conforme a unidade escolhida. */
export function formatarPeriodo(meses: number, unidade: UnidadePeriodo = "meses"): string {
  if (unidade === "anos" && meses % 12 === 0) {
    const anos = meses / 12;
    return `${anos} ${anos === 1 ? "ano" : "anos"}`;
  }
  return `${meses} ${meses === 1 ? "mês" : "meses"}`;
}

/** Duração curta para caber num tile: "8 meses", "3a 4m", "12 anos". */
export function formatarDuracaoCurta(meses: number): string {
  if (meses < 12) return `${meses} ${meses === 1 ? "mês" : "meses"}`;
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  if (resto === 0) return `${anos} ${anos === 1 ? "ano" : "anos"}`;
  return `${anos}a ${resto}m`;
}

// ---------------------------------------------------------------------------
// CÂMBIO — conversão entre moedas com IOF + spread do banco
// ---------------------------------------------------------------------------

/**
 * Câmbio de compra: o usuário tem BRL e quer saber quanto de uma moeda
 * estrangeira consegue comprar com esse valor, já descontados IOF e o
 * spread que o banco/corretora adiciona sobre a cotação de mercado.
 *
 * `cotacao` é a cotação de MERCADO (BRL por 1 unidade da moeda), vinda do
 * histórico atualizado pela Frankfurter API — não é digitada pelo usuário.
 * `moedaCodigo` é só carregado junto para a simulação salva saber a moeda.
 */
export type ParametrosCambio = {
  moedaCodigo: string; // ISO 4217, ex: "USD"
  valorBrl: number; // quanto o usuário tem para gastar, em BRL
  cotacao: number; // BRL por 1 unidade da moeda estrangeira (mercado)
  iofPct: number; // ex: 3.5 para cartão, 1.1 para espécie/remessa
  spreadPct: number; // spread do banco sobre a cotação (ex: 4)
};

export type ResultadoCambio = {
  cotacaoEfetiva: number; // cotação de mercado + spread — o que você paga de fato por unidade
  valorConvertido: number; // quanto da moeda estrangeira você recebe
  custoIof: number; // em BRL
  custoSpread: number; // em BRL — o quanto o spread encareceu a compra
  custoTotal: number; // custoIof + custoSpread, em BRL
  custoTotalPct: number; // custoTotal sobre o valor em BRL, em %
};

export function simularCambio(p: ParametrosCambio): ResultadoCambio {
  const fatorSpread = p.spreadPct / 100;
  const fatorIof = p.iofPct / 100;

  // Usuário gasta `valorBrl`. O IOF incide sobre esse valor; o que sobra
  // é convertido pela cotação já encarecida pelo spread.
  const cotacaoEfetiva = p.cotacao * (1 + fatorSpread);
  const custoIof = p.valorBrl * fatorIof;
  const valorBrlLiquido = p.valorBrl - custoIof;

  const valorConvertido = cotacaoEfetiva > 0 ? valorBrlLiquido / cotacaoEfetiva : 0;

  // Quanto essa mesma quantia compraria sem o spread — a diferença (em
  // BRL) é o custo do spread.
  const semSpread = p.cotacao > 0 ? valorBrlLiquido / p.cotacao : 0;
  const custoSpread = (semSpread - valorConvertido) * p.cotacao;
  const custoTotal = custoIof + custoSpread;

  return {
    cotacaoEfetiva,
    valorConvertido,
    custoIof,
    custoSpread,
    custoTotal,
    custoTotalPct: p.valorBrl > 0 ? (custoTotal / p.valorBrl) * 100 : 0,
  };
}
