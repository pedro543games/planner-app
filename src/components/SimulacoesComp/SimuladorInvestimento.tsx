import { moderateScale } from "@/utils/scale";
import { View, Text } from "react-native";
import { memo, useMemo, useState } from "react";
import {
  CampoMoeda,
  CampoPeriodo,
  CampoTaxa,
  SeletorSegmentado,
} from "@/components/SimulacoesComp/CamposSimulacao";
import { SeletorTaxaReferencia } from "@/components/SimulacoesComp/SeletorTaxaReferencia";
import {
  DetalhesSimulacao,
  StatTile,
  CORES_TILE,
} from "@/components/SimulacoesComp/StatTilesSimulacao";
import { ResultadoDestaque } from "@/components/SimulacoesComp/ResultadoDestaque";
import { corDoTipo } from "@/components/SimulacoesComp/SeletorTipoSimulacao";
import { GraficoLinhaSimulacao } from "@/components/SimulacoesComp/GraficoLinhaSimulacao";
import { BlocoAcoesSimulacao } from "@/components/SimulacoesComp/BlocoAcoesSimulacao";
import {
  simularInvestimentoPorModo,
  formatarPeriodo,
  formatarDuracaoCurta,
  ParametrosInvestimento,
  ModoInvestimento,
  UnidadePeriodo,
  ResultadoInvestimentoQualquer,
  PERIODO_MAXIMO_MESES,
} from "@/utils/simulacoes";
import { FormatToCurrency } from "@/utils/formatNumber";

function formatarEixoY(valor: number): string {
  if (Math.abs(valor) >= 1_000_000)
    return `R$ ${(valor / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  if (Math.abs(valor) >= 1000) return `R$ ${Math.round(valor / 1000)} mil`;
  return `R$ ${Math.round(valor)}`;
}

const OPCOES_MODO: { valor: ModoInvestimento; rotulo: string }[] = [
  { valor: "acumular", rotulo: "Acumular" },
  { valor: "retiradas", rotulo: "Retiradas" },
  { valor: "renda", rotulo: "Renda passiva" },
];

// Título/subtítulo do card de entrada e nome padrão ao salvar, por modo.
const TEXTOS_MODO: Record<
  ModoInvestimento,
  { titulo: string; subtitulo: string; tituloPadrao: string }
> = {
  acumular: {
    titulo: "Simulação de investimento",
    subtitulo: "Veja quanto seu dinheiro pode render ao longo do tempo.",
    tituloPadrao: "Investimento",
  },
  retiradas: {
    titulo: "Simulação de retiradas",
    subtitulo: "Veja quanto sobra se você retirar um valor fixo todo mês.",
    tituloPadrao: "Retiradas mensais",
  },
  renda: {
    titulo: "Simulação de renda passiva",
    subtitulo:
      "Descubra quanto precisa ter investido para viver dos rendimentos.",
    tituloPadrao: "Renda passiva",
  },
};

const moeda = FormatToCurrency;
const moedaOuTraco = (v: number | null) => (v === null ? "—" : moeda(v));

/** Os 4 tiles do resultado, conforme o modo. */
function tilesDoResultado(
  r: ResultadoInvestimentoQualquer,
  p: ParametrosInvestimento,
): StatTile[] {
  if (r.modo === "retiradas") {
    // Sem valor investido o "dura 0 meses" só confunde no formulário vazio.
    const dura =
      p.aporteInicial <= 0
        ? "—"
        : r.mesesAteZerar === null
          ? "Para sempre"
          : formatarDuracaoCurta(r.mesesAteZerar);
    return [
      {
        icone: "wallet-outline",
        cor: CORES_TILE[0],
        rotulo: "Saldo final",
        valor: moeda(r.saldoFinal),
      },
      {
        icone: "arrow-down-circle-outline",
        cor: CORES_TILE[3],
        rotulo: "Total retirado",
        valor: moeda(r.totalRetirado),
      },
      {
        icone: "trending-up-outline",
        cor: CORES_TILE[1],
        rotulo: "Rendimentos",
        valor: moeda(r.rendimentos),
      },
      {
        icone: "hourglass-outline",
        cor: CORES_TILE[2],
        rotulo: "Dinheiro dura",
        valor: dura,
      },
    ];
  }
  if (r.modo === "renda") {
    return [
      {
        icone: "flag-outline",
        cor: CORES_TILE[0],
        rotulo: "Patrimônio necessário",
        valor: moedaOuTraco(r.patrimonioNecessario),
      },
      {
        icone: "cash-outline",
        cor: CORES_TILE[3],
        rotulo: "Aporte mensal necessário",
        valor: moedaOuTraco(r.aporteMensalNecessario),
      },
      {
        icone: "layers-outline",
        cor: CORES_TILE[2],
        rotulo: "Total aportado",
        valor: moedaOuTraco(r.totalAportado),
      },
      {
        icone: "trending-up-outline",
        cor: CORES_TILE[1],
        rotulo: "Rendimento no prazo",
        valor: moedaOuTraco(r.rendimentoNoPrazo),
      },
    ];
  }
  return [
    {
      icone: "wallet-outline",
      cor: CORES_TILE[0],
      rotulo: "Montante final",
      valor: moeda(r.montanteFinal),
    },
    {
      icone: "cash-outline",
      cor: CORES_TILE[3],
      rotulo: "Total investido",
      valor: moeda(r.totalInvestido),
    },
    {
      icone: "trending-up-outline",
      cor: CORES_TILE[1],
      rotulo: "Rendimento",
      valor: moeda(r.rendimento),
    },
    {
      icone: "stats-chart-outline",
      cor: CORES_TILE[2],
      rotulo: "Rentabilidade",
      valor: `${r.rendimentoPct.toFixed(1)}%`,
    },
  ];
}

/**
 * Número principal do modo (vai para o ResultadoDestaque) + linha de
 * resumo. É o MESMO número do 1º tile de tilesDoResultado — os outros 3
 * tiles viram os detalhes. `valor: null` = ainda sem como calcular.
 */
function destaqueDoResultado(
  r: ResultadoInvestimentoQualquer,
  p: ParametrosInvestimento,
): {
  rotulo: string;
  valor: number | null;
  resumo: string;
  textoVazio: string;
} {
  const periodo = formatarPeriodo(p.meses, p.unidadePeriodo);
  if (r.modo === "retiradas") {
    return {
      rotulo: "Saldo final",
      valor: p.aporteInicial > 0 ? r.saldoFinal : null,
      resumo: `depois de ${periodo} retirando ${moeda(p.retiradaMensal ?? 0)}/mês`,
      textoVazio:
        "Preencha o valor investido e a retirada mensal para ver quanto sobra.",
    };
  }
  if (r.modo === "renda") {
    const semRenda = (p.rendaMensalDesejada ?? 0) <= 0;
    return {
      rotulo: "Patrimônio necessário",
      valor: semRenda ? null : r.patrimonioNecessario,
      resumo:
        r.aporteMensalNecessario === null
          ? ""
          : r.aporteMensalNecessario === 0
            ? `já alcançado em ${periodo}, sem novos aportes`
            : `aportando ${moeda(r.aporteMensalNecessario)}/mês por ${periodo}`,
      textoVazio: semRenda
        ? "Informe a renda mensal que você quer ter para ver o patrimônio necessário."
        : "Informe uma rentabilidade maior que zero para calcular.",
    };
  }
  return {
    rotulo: "Montante final",
    valor: p.aporteInicial + p.aporteMensal > 0 ? r.montanteFinal : null,
    resumo: `em ${periodo} · rendimento de ${moeda(r.rendimento)}`,
    textoVazio:
      "Preencha o aporte inicial ou mensal e a rentabilidade para ver quanto rende.",
  };
}

/** Frase curta abaixo dos tiles explicando o número mais importante do modo. */
function observacaoDoResultado(
  r: ResultadoInvestimentoQualquer,
  p: ParametrosInvestimento,
): string | null {
  if (r.modo === "retiradas") {
    if (p.aporteInicial <= 0) return null;
    const base = `Para não consumir o valor investido, a retirada máxima é de ${moeda(r.retiradaSustentavel)} por mês.`;
    if (r.mesesAteZerar !== null && r.mesesAteZerar <= p.meses) {
      return `O dinheiro acaba no mês ${r.mesesAteZerar}. ${base}`;
    }
    return base;
  }
  if (r.modo === "renda") {
    if ((p.rendaMensalDesejada ?? 0) <= 0) return null;
    if (r.patrimonioNecessario === null)
      return "Informe uma rentabilidade maior que zero para calcular.";
    if (r.aporteMensalNecessario === 0)
      return "O que você já tem investido alcança esse patrimônio no prazo, sem novos aportes.";
    return `Com esse patrimônio, os rendimentos pagam ${moeda(p.rendaMensalDesejada ?? 0)} por mês sem consumir o valor investido.`;
  }
  return null;
}

function textoParaCompartilhar(
  r: ResultadoInvestimentoQualquer,
  p: ParametrosInvestimento,
): string {
  const periodo = formatarPeriodo(p.meses, p.unidadePeriodo);
  if (r.modo === "retiradas") {
    return [
      "Simulação de retiradas — Unify",
      `Valor investido: ${moeda(p.aporteInicial)}`,
      `Retirada mensal: ${moeda(p.retiradaMensal ?? 0)}`,
      `Período: ${periodo}`,
      `Rentabilidade: ${p.taxaAnualPct}% a.a.`,
      "",
      `Saldo final: ${moeda(r.saldoFinal)}`,
      `Total retirado: ${moeda(r.totalRetirado)}`,
      `Rendimentos: ${moeda(r.rendimentos)}`,
      `Dinheiro dura: ${r.mesesAteZerar === null ? "para sempre" : formatarPeriodo(r.mesesAteZerar)}`,
    ].join("\n");
  }
  if (r.modo === "renda") {
    return [
      "Simulação de renda passiva — Unify",
      `Renda mensal desejada: ${moeda(p.rendaMensalDesejada ?? 0)}`,
      `Já investido: ${moeda(p.aporteInicial)}`,
      `Prazo: ${periodo}`,
      `Rentabilidade: ${p.taxaAnualPct}% a.a.`,
      "",
      `Patrimônio necessário: ${moedaOuTraco(r.patrimonioNecessario)}`,
      `Aporte mensal necessário: ${moedaOuTraco(r.aporteMensalNecessario)}`,
    ].join("\n");
  }
  return [
    "Simulação de investimento — Unify",
    `Aporte inicial: ${moeda(p.aporteInicial)}`,
    `Aporte mensal: ${moeda(p.aporteMensal)}`,
    `Período: ${periodo}`,
    `Rentabilidade: ${p.taxaAnualPct}% a.a.`,
    "",
    `Montante final: ${moeda(r.montanteFinal)}`,
    `Total investido: ${moeda(r.totalInvestido)}`,
    `Rendimento: ${moeda(r.rendimento)} (${r.rendimentoPct.toFixed(1)}%)`,
  ].join("\n");
}

type Props = {
  parametrosIniciais?: ParametrosInvestimento;
};

function SimuladorInvestimentoBase({ parametrosIniciais }: Props) {
  const tituloSecaoSize = moderateScale(15);
  const legendaSize = moderateScale(11);

  // Simulações salvas antes dos modos não têm `modo` — são "acumular".
  const [modo, setModo] = useState<ModoInvestimento>(
    parametrosIniciais?.modo ?? "acumular",
  );
  const [unidadePeriodo, setUnidadePeriodo] = useState<UnidadePeriodo>(
    parametrosIniciais?.unidadePeriodo ?? "meses",
  );
  const [aporteInicial, setAporteInicial] = useState(
    parametrosIniciais?.aporteInicial ?? 0,
  );
  const [aporteMensal, setAporteMensal] = useState(
    parametrosIniciais?.aporteMensal ?? 0,
  );
  const [retiradaMensal, setRetiradaMensal] = useState(
    parametrosIniciais?.retiradaMensal ?? 0,
  );
  const [rendaMensalDesejada, setRendaMensalDesejada] = useState(
    parametrosIniciais?.rendaMensalDesejada ?? 0,
  );
  const [meses, setMeses] = useState(parametrosIniciais?.meses ?? 60);
  const [taxaAnualPct, setTaxaAnualPct] = useState(
    parametrosIniciais?.taxaAnualPct ?? 0,
  );

  // Só grava os campos do modo ativo — a simulação salva fica limpa e
  // o PDF/lista não mostram valores de outro modo.
  const parametros: ParametrosInvestimento = useMemo(
    () => ({
      modo,
      unidadePeriodo,
      aporteInicial,
      aporteMensal: modo === "acumular" ? aporteMensal : 0,
      // Campo apagado vira 0 enquanto digita; a conta e o que é salvo
      // usam no mínimo 1 mês, para lista/PDF não mostrarem "0 meses".
      meses: Math.max(meses, 1),
      taxaAnualPct,
      ...(modo === "retiradas" ? { retiradaMensal } : {}),
      ...(modo === "renda" ? { rendaMensalDesejada } : {}),
    }),
    [
      modo,
      unidadePeriodo,
      aporteInicial,
      aporteMensal,
      retiradaMensal,
      rendaMensalDesejada,
      meses,
      taxaAnualPct,
    ],
  );
  const resultado = useMemo(
    () => simularInvestimentoPorModo(parametros),
    [parametros],
  );

  const textos = TEXTOS_MODO[modo];
  const tiles = tilesDoResultado(resultado, parametros);
  const cor = corDoTipo("investimento");
  const destaque = destaqueDoResultado(resultado, parametros);
  const vazio = destaque.valor === null;
  // 1º tile = destaque; os outros 3 ficam nos detalhes.
  const detalhes = tiles
    .slice(1)
    .map((t) => ({ rotulo: t.rotulo, valor: t.valor }));
  const observacao = observacaoDoResultado(resultado, parametros);

  const formatarEixoX =
    unidadePeriodo === "anos"
      ? (x: number) => `${Math.round((x / 12) * 10) / 10}a`.replace(".", ",")
      : (x: number) => `${Math.round(x)}m`;

  const tituloGrafico =
    modo === "retiradas"
      ? "Evolução do saldo"
      : modo === "renda"
        ? "Caminho até o patrimônio"
        : "Evolução do patrimônio";

  return (
    <View className="flex-col gap-4">
      {/* RESULTADO EM DESTAQUE — acima do formulário, muda enquanto digita */}
      <ResultadoDestaque
        cor={cor}
        rotulo={destaque.rotulo}
        valor={destaque.valor ?? 0}
        formatar={FormatToCurrency}
        resumo={destaque.resumo}
        vazio={vazio}
        textoVazio={destaque.textoVazio}
      />

      <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
        <Text
          style={{ fontSize: tituloSecaoSize }}
          className="text-main-text font-Inter-Medium mb-3"
        >
          Seus dados
        </Text>

        <View className="mb-2">
          <SeletorSegmentado
            opcoes={OPCOES_MODO}
            valor={modo}
            onChange={setModo}
          />
        </View>
        {/* O subtítulo do modo explica o que cada um calcula. */}
        <Text
          style={{ fontSize: legendaSize }}
          className="text-second-text mb-4"
        >
          {textos.subtitulo}
        </Text>

        {/* Primeira linha muda por modo; as duas de baixo (período +
            taxa) são comuns aos três, só o rótulo do período muda. */}
        <View className="flex-row gap-3 mb-4">
          {modo === "acumular" && (
            <>
              <CampoMoeda
                label="Aporte inicial"
                valor={aporteInicial}
                onChange={setAporteInicial}
              />
              <CampoMoeda
                label="Aporte mensal"
                valor={aporteMensal}
                onChange={setAporteMensal}
              />
            </>
          )}
          {modo === "retiradas" && (
            <>
              <CampoMoeda
                label="Valor investido"
                valor={aporteInicial}
                onChange={setAporteInicial}
              />
              <CampoMoeda
                label="Retirada mensal"
                valor={retiradaMensal}
                onChange={setRetiradaMensal}
              />
            </>
          )}
          {modo === "renda" && (
            <>
              <CampoMoeda
                label="Renda mensal"
                valor={rendaMensalDesejada}
                onChange={setRendaMensalDesejada}
              />
              <CampoMoeda
                label="Já investido"
                valor={aporteInicial}
                onChange={setAporteInicial}
              />
            </>
          )}
        </View>

        <View className="flex-row items-start gap-3 mb-4">
          <CampoPeriodo
            label={modo === "renda" ? "Prazo para chegar" : "Período"}
            meses={meses}
            unidade={unidadePeriodo}
            onChangeMeses={setMeses}
            onChangeUnidade={setUnidadePeriodo}
            maximoMeses={PERIODO_MAXIMO_MESES}
          />
          {/* Atalho: preenche o campo de rentabilidade abaixo com uma
              taxa real do mercado (Selic/CDI/poupança/IPCA). */}
          <SeletorTaxaReferencia
            onSelecionar={setTaxaAnualPct}
            valorAtual={taxaAnualPct}
          />
        </View>

        <CampoTaxa
          label="Rentabilidade ao ano"
          valor={taxaAnualPct}
          onChange={setTaxaAnualPct}
          minimo={0}
          maximo={30}
        />
      </View>

      {/* DETALHES + AÇÕES — só com dados para mostrar (sem gráfico reto de R$ 0). */}
      {!vazio && (
        <>
          {/* RESULTADO */}
          <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
            <Text
              style={{ fontSize: tituloSecaoSize }}
              className="text-main-text font-Inter-Medium mb-3"
            >
              Detalhes
            </Text>

            <DetalhesSimulacao itens={detalhes} />

            {observacao && (
              <Text
                style={{ fontSize: legendaSize }}
                className="text-second-text mt-3"
              >
                {observacao}
              </Text>
            )}

            <View className="mt-4 bg-input-background border border-lines-divisions rounded-xl p-3">
              <Text
                style={{ fontSize: legendaSize }}
                className="text-second-text mb-2"
              >
                {tituloGrafico}
              </Text>
              <GraficoLinhaSimulacao
                serie={resultado.evolucao}
                formatarX={formatarEixoX}
                formatarY={formatarEixoY}
                formatarValor={FormatToCurrency}
                cor={cor}
              />
            </View>

            <Text
              style={{ fontSize: legendaSize }}
              className="text-desactived-text mt-3"
            >
              {modo === "renda"
                ? "Os valores são estimativas e não consideram impostos nem inflação — daqui a alguns anos, a mesma renda compra menos do que hoje."
                : "Os valores são estimativas e não consideram impostos nem inflação."}
            </Text>
          </View>

          <BlocoAcoesSimulacao
            tipo="investimento"
            parametros={parametros}
            resultado={resultado}
            tituloPadrao={textos.tituloPadrao}
            textoCompartilhar={textoParaCompartilhar(resultado, parametros)}
          />
        </>
      )}
    </View>
  );
}

export const SimuladorInvestimento = memo(SimuladorInvestimentoBase);
