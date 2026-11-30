import { SimulacaoSalva } from "@/database/simulacoesQueries";
import { FormatToCurrency } from "@/utils/formatNumber";
import { formatarPeriodo } from "@/utils/simulacoes";

/**
 * Números de uma simulação salva, num formato comum aos 4 tipos — usado
 * pelo detalhe (resumo completo sem precisar abrir o simulador) e pela
 * comparação lado a lado.
 */
export type Metrica = {
  chave: string;
  rotulo: string;
  /** null = não se aplica / não calculável (ex: "não zera"). */
  valor: number | null;
  formato: "moeda" | "pct" | "meses" | "moedaExt" | "numero";
  /** Na comparação: qual lado é melhor. null = não há "melhor" (dado de entrada). */
  melhor: "menor" | "maior" | null;
  /** Texto quando `valor` é null. */
  textoNulo?: string;
  /** Sufixo da moeda estrangeira (formato "moedaExt"). */
  moeda?: string;
  /** Unidade do período para "meses" (exibe "5 anos"). */
  unidade?: "meses" | "anos";
};

const pct = (v: number) =>
  `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export function formatarMetrica(
  m: Metrica,
  valor: number | null = m.valor,
): string {
  if (valor === null) return m.textoNulo ?? "—";
  switch (m.formato) {
    case "moeda":
      return FormatToCurrency(valor);
    case "pct":
      return pct(valor);
    case "meses":
      return formatarPeriodo(valor, m.unidade);
    case "moedaExt":
      return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${m.moeda ?? ""}`.trim();
    default:
      return valor.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  }
}

/** Diferença B − A formatada com sinal ("+ R$ 372,00", "− 1,5%"). */
export function formatarDiferenca(m: Metrica, a: number, b: number): string {
  const d = b - a;
  const sinal = d > 0 ? "+ " : d < 0 ? "− " : "";
  const abs = Math.abs(d);
  if (m.formato === "meses")
    return `${sinal}${abs} ${abs === 1 ? "mês" : "meses"}`;
  if (m.formato === "pct")
    return `${sinal}${abs.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} p.p.`;
  return `${sinal}${formatarMetrica(m, abs)}`;
}

/**
 * As métricas de cada tipo. A PRIMEIRA é a principal (vai em destaque);
 * as demais vão na grade do detalhe e nas linhas da comparação.
 */
export function metricasDaSimulacao(s: SimulacaoSalva): Metrica[] {
  if (s.tipo === "financiamento") {
    const p = s.parametros;
    const r = s.resultado;
    return [
      {
        chave: "parcela",
        rotulo: "Parcela mensal",
        valor: r.parcelaMensal,
        formato: "moeda",
        melhor: "menor",
      },
      {
        chave: "bem",
        rotulo: "Valor do bem",
        valor: p.valorBem,
        formato: "moeda",
        melhor: null,
      },
      {
        chave: "entrada",
        rotulo: "Entrada",
        valor: p.entrada,
        formato: "moeda",
        melhor: null,
      },
      {
        chave: "prazo",
        rotulo: "Prazo",
        valor: p.prazoMeses,
        formato: "meses",
        melhor: null,
      },
      {
        chave: "taxa",
        rotulo: "Taxa ao ano",
        valor: p.taxaAnualPct,
        formato: "pct",
        melhor: "menor",
      },
      {
        chave: "total",
        rotulo: "Total pago",
        valor: r.totalPago,
        formato: "moeda",
        melhor: "menor",
      },
      {
        chave: "juros",
        rotulo: "Juros",
        valor: r.jurosPagos,
        formato: "moeda",
        melhor: "menor",
      },
      {
        chave: "cet",
        rotulo: "Custo efetivo",
        valor: r.custoEfetivoTotalPct,
        formato: "pct",
        melhor: "menor",
      },
    ];
  }
  if (s.tipo === "emprestimo") {
    const p = s.parametros;
    const r = s.resultado;
    return [
      {
        chave: "parcela",
        rotulo: "Parcela mensal",
        valor: r.parcelaMensal,
        formato: "moeda",
        melhor: "menor",
      },
      {
        chave: "valor",
        rotulo: "Valor pedido",
        valor: p.valorSolicitado,
        formato: "moeda",
        melhor: null,
      },
      {
        chave: "prazo",
        rotulo: "Prazo",
        valor: p.prazoMeses,
        formato: "meses",
        melhor: null,
      },
      {
        chave: "taxa",
        rotulo: "Taxa ao ano",
        valor: p.taxaAnualPct,
        formato: "pct",
        melhor: "menor",
      },
      {
        chave: "total",
        rotulo: "Total pago",
        valor: r.totalPago,
        formato: "moeda",
        melhor: "menor",
      },
      {
        chave: "juros",
        rotulo: "Juros",
        valor: r.jurosPagos,
        formato: "moeda",
        melhor: "menor",
      },
      {
        chave: "cet",
        rotulo: "Custo efetivo",
        valor: r.custoEfetivoTotalPct,
        formato: "pct",
        melhor: "menor",
      },
    ];
  }
  if (s.tipo === "investimento") {
    const p = s.parametros;
    const r = s.resultado;
    const unidade = p.unidadePeriodo;
    const periodo: Metrica = {
      chave: "periodo",
      rotulo: "Período",
      valor: p.meses,
      formato: "meses",
      melhor: null,
      unidade,
    };
    const taxa: Metrica = {
      chave: "taxa",
      rotulo: "Taxa ao ano",
      valor: p.taxaAnualPct,
      formato: "pct",
      melhor: "maior",
    };
    if (r.modo === "retiradas") {
      return [
        {
          chave: "saldo",
          rotulo: "Saldo no fim",
          valor: r.saldoFinal,
          formato: "moeda",
          melhor: "maior",
        },
        {
          chave: "inicial",
          rotulo: "Saldo inicial",
          valor: p.aporteInicial,
          formato: "moeda",
          melhor: null,
        },
        {
          chave: "retirada",
          rotulo: "Retirada mensal",
          valor: p.retiradaMensal ?? 0,
          formato: "moeda",
          melhor: null,
        },
        periodo,
        taxa,
        {
          chave: "retirado",
          rotulo: "Total retirado",
          valor: r.totalRetirado,
          formato: "moeda",
          melhor: "maior",
        },
        {
          chave: "rend",
          rotulo: "Rendimentos",
          valor: r.rendimentos,
          formato: "moeda",
          melhor: "maior",
        },
        {
          chave: "zera",
          rotulo: "Dinheiro acaba em",
          valor: r.mesesAteZerar,
          formato: "meses",
          melhor: "maior",
          textoNulo: "Não acaba",
        },
      ];
    }
    if (r.modo === "renda") {
      return [
        {
          chave: "patrimonio",
          rotulo: "Patrimônio necessário",
          valor: r.patrimonioNecessario,
          formato: "moeda",
          melhor: "menor",
        },
        {
          chave: "renda",
          rotulo: "Renda desejada",
          valor: p.rendaMensalDesejada ?? 0,
          formato: "moeda",
          melhor: null,
        },
        {
          chave: "jatem",
          rotulo: "Já tem",
          valor: p.aporteInicial,
          formato: "moeda",
          melhor: null,
        },
        periodo,
        taxa,
        {
          chave: "aporte",
          rotulo: "Aporte por mês",
          valor: r.aporteMensalNecessario,
          formato: "moeda",
          melhor: "menor",
        },
        {
          chave: "rend",
          rotulo: "Rendimento no prazo",
          valor: r.rendimentoNoPrazo,
          formato: "moeda",
          melhor: "maior",
        },
      ];
    }
    return [
      {
        chave: "montante",
        rotulo: "Montante final",
        valor: r.montanteFinal,
        formato: "moeda",
        melhor: "maior",
      },
      {
        chave: "inicial",
        rotulo: "Aporte inicial",
        valor: p.aporteInicial,
        formato: "moeda",
        melhor: null,
      },
      {
        chave: "mensal",
        rotulo: "Aporte mensal",
        valor: p.aporteMensal,
        formato: "moeda",
        melhor: null,
      },
      periodo,
      taxa,
      {
        chave: "investido",
        rotulo: "Total investido",
        valor: r.totalInvestido,
        formato: "moeda",
        melhor: null,
      },
      {
        chave: "rend",
        rotulo: "Rendimento",
        valor: r.rendimento,
        formato: "moeda",
        melhor: "maior",
      },
    ];
  }
  const p = s.parametros;
  const r = s.resultado;
  return [
    {
      chave: "convertido",
      rotulo: "Você recebe",
      valor: r.valorConvertido,
      formato: "moedaExt",
      moeda: p.moedaCodigo,
      melhor: "maior",
    },
    {
      chave: "brl",
      rotulo: "Valor em reais",
      valor: p.valorBrl,
      formato: "moeda",
      melhor: null,
    },
    {
      chave: "cotacao",
      rotulo: "Cotação efetiva",
      valor: r.cotacaoEfetiva,
      formato: "moeda",
      melhor: "menor",
    },
    {
      chave: "iof",
      rotulo: "IOF",
      valor: p.iofPct,
      formato: "pct",
      melhor: "menor",
    },
    {
      chave: "spread",
      rotulo: "Spread",
      valor: p.spreadPct,
      formato: "pct",
      melhor: "menor",
    },
    {
      chave: "custo",
      rotulo: "Custo total",
      valor: r.custoTotal,
      formato: "moeda",
      melhor: "menor",
    },
    {
      chave: "custoPct",
      rotulo: "Custo %",
      valor: r.custoTotalPct,
      formato: "pct",
      melhor: "menor",
    },
  ];
}

/**
 * Só faz sentido comparar simulações "do mesmo jeito": mesmo tipo e, em
 * investimentos, o mesmo modo (acumular / retiradas / renda); no câmbio,
 * a mesma moeda.
 */
export function chaveComparacao(s: SimulacaoSalva): string {
  if (s.tipo === "investimento")
    return `investimento:${s.resultado.modo ?? "acumular"}`;
  if (s.tipo === "cambio") return `cambio:${s.parametros.moedaCodigo}`;
  return s.tipo;
}

/** Linha-resumo da lista: valor principal + subtítulo + se é "positivo" (verde). */
export function resumoDaSimulacao(s: SimulacaoSalva): {
  destaque: string;
  subtitulo: string;
  positivo: boolean;
} {
  if (s.tipo === "financiamento") {
    return {
      destaque: `${FormatToCurrency(s.resultado.parcelaMensal)} /mês`,
      subtitulo: `${FormatToCurrency(s.parametros.valorBem)} · ${s.parametros.prazoMeses}m · ${s.parametros.taxaAnualPct}% a.a.`,
      positivo: false,
    };
  }
  if (s.tipo === "emprestimo") {
    return {
      destaque: `${FormatToCurrency(s.resultado.parcelaMensal)} /mês`,
      subtitulo: `${FormatToCurrency(s.parametros.valorSolicitado)} · ${s.parametros.prazoMeses}m · ${s.parametros.taxaAnualPct}% a.a.`,
      positivo: false,
    };
  }
  if (s.tipo === "investimento") {
    const r = s.resultado;
    const p = s.parametros;
    const periodo = formatarPeriodo(p.meses, p.unidadePeriodo);
    if (r.modo === "retiradas") {
      return {
        destaque: `Saldo ${FormatToCurrency(r.saldoFinal)}`,
        subtitulo: `Retira ${FormatToCurrency(p.retiradaMensal ?? 0)}/mês · ${periodo} · ${p.taxaAnualPct}% a.a.`,
        positivo: r.mesesAteZerar === null,
      };
    }
    if (r.modo === "renda") {
      return {
        destaque:
          r.patrimonioNecessario === null
            ? "—"
            : FormatToCurrency(r.patrimonioNecessario),
        subtitulo: `Renda ${FormatToCurrency(p.rendaMensalDesejada ?? 0)}/mês · ${periodo} · ${p.taxaAnualPct}% a.a.`,
        positivo: true,
      };
    }
    return {
      destaque: FormatToCurrency(r.montanteFinal),
      subtitulo: `${FormatToCurrency(p.aporteMensal)}/mês · ${periodo} · ${p.taxaAnualPct}% a.a.`,
      positivo: true,
    };
  }
  return {
    destaque: `${s.resultado.valorConvertido.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${s.parametros.moedaCodigo}`,
    subtitulo: `${FormatToCurrency(s.parametros.valorBrl)} · custo ${s.resultado.custoTotalPct.toFixed(1)}%`,
    positivo: false,
  };
}

/** Texto do "Enviar → texto": nome, resumo e todos os números. */
export function textoCompartilharSimulacao(s: SimulacaoSalva): string {
  const linhas = metricasDaSimulacao(s).map(
    (m) => `${m.rotulo}: ${formatarMetrica(m)}`,
  );
  return [`${s.titulo} — Unify`, "", ...linhas].join("\n");
}
