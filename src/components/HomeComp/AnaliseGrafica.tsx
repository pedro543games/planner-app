import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable, useWindowDimensions } from "react-native";
import { Carregando } from "@/components/common/Carregando";
import Svg, { Circle } from "react-native-svg";
import { memo, ReactNode, useEffect, useMemo, useState } from "react";
import { EntradaAnimada, useProgressoEntrada } from "@/components/common/animacoes";
import { PeriodoPreset } from "@/hooks/useFiltrosTransacao";
import { EvolucaoMensal } from "@/components/HomeComp/EvolucaoMensal";
import { ResumoMetrics, MetricasResumo } from "@/components/HomeComp/ResumoMetrics";
import {
  listarResumoPorCategoria,
  listarEvolucaoMensal,
  calcularResumoReceitasDespesas,
  FiltrosTransacao,
  JanelaEvolucao,
} from "@/database/queries";
import { obterMetaDeMaiorProgresso } from "@/database/metasQueries";
import { obterCategoriaPorId } from "@/database/categorias";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useTransacoes } from "@/context/TransacoesContext";
import { useMetas } from "@/context/MetasContext";
import { SeletorJanelaEvolucao } from "@/components/common/SeletorJanelaEvolucao";

type Props = {
  filtrosParaQuery: FiltrosTransacao;
  /** Barra de filtros completa (banco/categoria/período), montada pela tela. */
  barraFiltros: ReactNode;
  possuiFiltrosAtivos: boolean;
  periodoAtivo: PeriodoPreset;
  onDefinirPeriodoPreset: (preset: PeriodoPreset) => void;
};

// Atalhos de período no topo do cartão (os demais — hoje e personalizado —
// ficam em "Filtros").
const ATALHOS_PERIODO: { preset: PeriodoPreset; rotulo: string }[] = [
  { preset: "esteMes", rotulo: "Este mês" },
  { preset: "7dias", rotulo: "7 dias" },
  { preset: "tudo", rotulo: "Tudo" },
];

// Quantas categorias a legenda mostra antes do "Ver mais".
const LIMITE_LEGENDA = 5;

type FatiaExibicao = { nome: string; cor: string; valor: number; percentual: number };

const RADIUS = 42;
const STROKE_WIDTH = 12;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const VIEWBOX_SIZE = 100;
const DONUT_SIZE = 120;

function calcularVariacao(atual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 100);
}

function useFatiasComOffset(fatias: FatiaExibicao[]) {
  return useMemo(() => {
    // Acumulador local ao cálculo memoizado — cada fatia do donut
    // começa onde a anterior terminou. Não é estado de render.
    let offsetAcumulado = 0;
    return fatias.map((fatia) => {
      const dash = (fatia.percentual / 100) * CIRCUMFERENCE;
      const resultado = { ...fatia, dash, dashOffset: -offsetAcumulado };
      offsetAcumulado += dash;
      return resultado;
    });
  }, [fatias]);
}

function AnaliseGraficaBase({
  filtrosParaQuery,
  barraFiltros,
  possuiFiltrosAtivos,
  periodoAtivo,
  onDefinirPeriodoPreset,
}: Props) {
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const isSmallDevice = width < 375;

  const { navigate } = useNavegacaoAcoes();
  // Gatilhos de recarga: transação criada/editada/excluída (versaoDados)
  // e metas recarregadas (o card de métricas mostra a de maior progresso).
  const { versaoDados } = useTransacoes();
  const { metas } = useMetas();

  const cardTitleSize = moderateScale(18);
  const sectionTitleSize = moderateScale(13);
  const legendTextSize = moderateScale(11);
  const centerValueSize = moderateScale(13);
  const centerLabelSize = moderateScale(9);
  const actionTextSize = moderateScale(12);
  const emptyTextSize = moderateScale(12);

  const [carregandoCategoria, setCarregandoCategoria] = useState(true);
  const [fatias, setFatias] = useState<FatiaExibicao[]>([]);
  const [totalGastos, setTotalGastos] = useState(0);

  const [evolucao, setEvolucao] = useState<{ mes: string; valor: number }[]>([]);
  const [janelaEvolucao, setJanelaEvolucao] = useState<JanelaEvolucao>({ modo: "ultimos", meses: 6 });
  const [carregandoEvolucao, setCarregandoEvolucao] = useState(true);
  const [metricas, setMetricas] = useState<MetricasResumo | null>(null);

  // Donut de categoria — respeita os filtros da BarraFiltros da tela
  // (banco/período/categoria), igual já estava.
  useEffect(() => {
    let ativo = true;

    async function carregar() {
      setCarregandoCategoria(true);
      try {
        const resumo = await listarResumoPorCategoria(filtrosParaQuery);
        const comSaida = resumo.filter((r) => r.totalSaidas > 0);
        const totalGeral = comSaida.reduce((acc, r) => acc + r.totalSaidas, 0);

        const fatiasCalculadas: FatiaExibicao[] = comSaida.map((r) => {
          const categoria = obterCategoriaPorId(r.categoriaId);
          return {
            nome: categoria?.nome ?? "Sem categoria",
            // Fallback só para "Sem categoria": um cinza neutro fixo,
            // legível nos dois temas. Não usar `colors` aqui — este
            // efeito não deve depender do tema (senão vira dep do
            // useEffect e refaz a query a cada troca de tema).
            cor: categoria?.cor ?? "#8A94A3",
            valor: r.totalSaidas,
            percentual: totalGeral > 0 ? (r.totalSaidas / totalGeral) * 100 : 0,
          };
        });

        fatiasCalculadas.sort((a, b) => b.valor - a.valor);

        if (ativo) {
          setFatias(fatiasCalculadas);
          setTotalGastos(totalGeral);
        }
      } finally {
        if (ativo) setCarregandoCategoria(false);
      }
    }

    carregar().catch((e) => console.warn("[AnaliseGrafica] Falha ao carregar dados:", e));

    return () => {
      ativo = false;
    };
  }, [filtrosParaQuery, versaoDados]);

  // Evolução mensal: janela própria (últimos 6 meses ou um ano
  // inteiro), escolhida no seletor do header da seção. Não respeita a
  // BarraFiltros — é sempre "visão geral" de saídas por mês.
  useEffect(() => {
    let ativo = true;
    setCarregandoEvolucao(true);

    listarEvolucaoMensal(janelaEvolucao)
      .then((pontos) => {
        if (!ativo) return;
        setEvolucao(pontos.map((p) => ({ mes: p.mesLabel, valor: p.totalSaidas })));
      })
      .catch((e) => console.warn("[AnaliseGrafica] Falha ao carregar dados:", e))
      .finally(() => {
        if (ativo) setCarregandoEvolucao(false);
      });

    return () => {
      ativo = false;
    };
  }, [janelaEvolucao, versaoDados]);

  // Métricas (receitas/despesas/economia/meta) — panorama geral do mês
  // atual, também independente da BarraFiltros.
  useEffect(() => {
    let ativo = true;

    async function carregarPanoramaGeral() {
      const [receitasDespesas, metaTop] = await Promise.all([
        calcularResumoReceitasDespesas(),
        obterMetaDeMaiorProgresso(),
      ]);

      if (!ativo) return;

      const economiaAtual = receitasDespesas.receitasMesAtual - receitasDespesas.despesasMesAtual;
      const economiaAnterior = receitasDespesas.receitasMesAnterior - receitasDespesas.despesasMesAnterior;

      const metaPercentual = metaTop && metaTop.valorMeta > 0
        ? Math.min(100, Math.round((metaTop.progressoAtual / metaTop.valorMeta) * 100))
        : 0;

      setMetricas({
        receitas: receitasDespesas.receitasMesAtual,
        receitasVariacao: calcularVariacao(receitasDespesas.receitasMesAtual, receitasDespesas.receitasMesAnterior),
        despesas: receitasDespesas.despesasMesAtual,
        despesasVariacao: calcularVariacao(receitasDespesas.despesasMesAtual, receitasDespesas.despesasMesAnterior),
        economia: economiaAtual,
        economiaVariacao: calcularVariacao(economiaAtual, economiaAnterior),
        metaNome: metaTop?.nome ?? null,
        metaValor: metaTop?.valorMeta ?? 0,
        metaProgresso: metaTop?.progressoAtual ?? 0,
        metaPercentual,
      });
    }

    carregarPanoramaGeral().catch((e) => console.warn("[AnaliseGrafica] Falha ao carregar dados:", e));

    return () => {
      ativo = false;
    };
  }, [versaoDados, metas]);

  const fatiasComOffset = useFatiasComOffset(fatias);
  const totalFormatado = FormatToCurrency(totalGastos);

  // Pizza "se desenha" e legenda cresce sempre que as fatias mudam
  // (primeira carga, troca de período/filtro). O progresso 0→1 é lido
  // no JS (listener) porque strokeDasharray do SVG não anima pelo
  // Animated — são ~50 quadros curtos de um SVG pequeno.
  const progressoPizza = useProgressoEntrada(fatias, 900, 150);
  const [p, setP] = useState(0);
  useEffect(() => {
    const id = progressoPizza.addListener(({ value }) => setP(value));
    return () => progressoPizza.removeListener(id);
  }, [progressoPizza]);

  // Legenda: só as LIMITE_LEGENDA maiores; o resto atrás de "Ver mais".
  // Recolhe de novo quando o filtro muda (lista nova = começa enxuta).
  const [legendaExpandida, setLegendaExpandida] = useState(false);
  const [filtrosDaLegenda, setFiltrosDaLegenda] = useState(filtrosParaQuery);
  if (filtrosDaLegenda !== filtrosParaQuery) {
    setFiltrosDaLegenda(filtrosParaQuery);
    setLegendaExpandida(false);
  }
  const fatiasVisiveis = legendaExpandida ? fatias : fatias.slice(0, LIMITE_LEGENDA);
  const fatiasEscondidas = fatias.length - LIMITE_LEGENDA;
  const maiorPercentual = fatias[0]?.percentual ?? 100;

  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <View className="flex-row justify-between items-center mb-1">
        <Text style={{ fontSize: cardTitleSize }} className="text-main-text font-Inter-SemiBold">
          Análise gráfica
        </Text>
        <Pressable
          onPress={() => navigate("planejamento", { planejamentoTab: "Orçamento" })}
          className="flex-row items-center gap-1 bg-input-background border border-input-border px-2.5 py-1.5 rounded-lg active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel="Ver relatórios completos no Orçamento"
        >
          <Ionicons name="stats-chart-outline" color={colors["active-icon"]} size={13} />
          <Text style={{ fontSize: actionTextSize }} className="text-active-icon font-Inter-Medium">
            Ver relatórios
          </Text>
        </Pressable>
      </View>

      {/* Atalhos de período + "Filtros" (banco/categoria/personalizado).
          Substituem a barra de filtros que ficava solta na Home. */}
      <View className="flex-row items-center gap-1.5 mt-3">
        {ATALHOS_PERIODO.map((atalho) => {
          const ativo = periodoAtivo === atalho.preset;
          return (
            <Pressable
              key={atalho.preset}
              onPress={() => onDefinirPeriodoPreset(atalho.preset)}
              style={
                ativo
                  ? { backgroundColor: `${colors["active-icon"]}2E`, borderColor: colors["active-icon"] }
                  : { borderColor: colors["input-border"] }
              }
              className={`px-3 py-1 rounded-full border active:opacity-60 ${ativo ? "" : "bg-input-background"}`}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
            >
              <Text
                style={{ fontSize: actionTextSize, color: ativo ? colors["active-icon"] : colors["second-text"] }}
                className="font-Inter-Medium"
              >
                {atalho.rotulo}
              </Text>
            </Pressable>
          );
        })}
        <View className="flex-1" />
        <Pressable
          onPress={() => setFiltrosAbertos((aberto) => !aberto)}
          style={filtrosAbertos || possuiFiltrosAtivos ? { borderColor: colors["active-icon"] } : undefined}
          className="flex-row items-center gap-1 px-2.5 py-1 rounded-full border border-input-border bg-input-background active:opacity-60"
          accessibilityRole="button"
          accessibilityState={{ expanded: filtrosAbertos }}
          accessibilityLabel="Mais filtros"
        >
          <Ionicons name="options-outline" size={14} color={colors["active-icon"]} />
          <Text style={{ fontSize: actionTextSize }} className="text-active-icon font-Inter-Medium">
            Filtros
          </Text>
        </Pressable>
      </View>

      {filtrosAbertos && (
        <EntradaAnimada deslocamento={-6}>
          <View className="mt-3">{barraFiltros}</View>
        </EntradaAnimada>
      )}

      {/* GASTOS POR CATEGORIA */}
      <View className="mt-4 mb-4">
        <Text style={{ fontSize: sectionTitleSize }} className="text-main-text font-Inter-Medium mb-3">
          Gastos por categoria
        </Text>

        {carregandoCategoria && fatias.length === 0 ? (
          <View className="items-center py-6">
            <Carregando />
          </View>
        ) : fatias.length === 0 ? (
          <View className="items-center py-4">
            <Text style={{ fontSize: emptyTextSize }} className="text-desactived-text text-center">
              Nenhuma despesa encontrada para os filtros atuais.
            </Text>
          </View>
        ) : (
          <View className={isSmallDevice ? "flex-col items-center gap-4" : "flex-row items-center gap-4"}>
            <View style={{ width: DONUT_SIZE, height: DONUT_SIZE }} className="items-center justify-center flex-shrink-0">
              <Svg
                viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
                width={DONUT_SIZE}
                height={DONUT_SIZE}
                style={{ transform: [{ rotate: "-90deg" }] }}
              >
                <Circle
                  cx={VIEWBOX_SIZE / 2}
                  cy={VIEWBOX_SIZE / 2}
                  r={RADIUS}
                  stroke={colors["lines-divisions"]}
                  strokeWidth={STROKE_WIDTH}
                  fill="none"
                />
                {fatiasComOffset.map((fatia, index) => {
                  // Cada fatia cresce de 0 até o tamanho final, e todas
                  // "giram" juntas do início do círculo até a posição.
                  const dash = fatia.dash * p;
                  return (
                    <Circle
                      key={`${fatia.nome}-${index}`}
                      cx={VIEWBOX_SIZE / 2}
                      cy={VIEWBOX_SIZE / 2}
                      r={RADIUS}
                      stroke={fatia.cor}
                      strokeWidth={STROKE_WIDTH}
                      strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                      strokeDashoffset={fatia.dashOffset * p}
                      fill="none"
                    />
                  );
                })}
              </Svg>
              <View className="absolute items-center justify-center px-1">
                <Text style={{ fontSize: centerValueSize }} className="text-main-text font-Inter-SemiBold" numberOfLines={1}>
                  {totalFormatado}
                </Text>
                <Text style={{ fontSize: centerLabelSize }} className="text-desactived-text">
                  Total de gastos
                </Text>
              </View>
            </View>

            <View className={isSmallDevice ? "w-full gap-2" : "flex-1 gap-2"}>
              {fatiasVisiveis.map((fatia, index) => (
                <EntradaAnimada key={fatia.nome} atraso={index >= LIMITE_LEGENDA ? (index - LIMITE_LEGENDA) * 40 : 0} deslocamento={4}>
                  <View className="flex-row justify-between items-center gap-2">
                    <View className="flex-row items-center gap-1.5" style={{ width: "42%" }}>
                      <View style={{ width: 8, height: 8, backgroundColor: fatia.cor }} className="rounded-sm" />
                      <Text style={{ fontSize: legendTextSize }} className="text-main-text flex-shrink" numberOfLines={1}>
                        {fatia.nome}
                      </Text>
                    </View>
                    {/* Barrinha proporcional à maior categoria. */}
                    <View className="flex-1 h-1 rounded-full bg-lines-divisions overflow-hidden">
                      <View
                        style={{
                          width: `${(fatia.percentual / maiorPercentual) * 100 * p}%`,
                          backgroundColor: fatia.cor,
                        }}
                        className="h-full rounded-full"
                      />
                    </View>
                    <Text style={{ fontSize: legendTextSize, width: 30 }} className="text-second-text text-right">
                      {fatia.percentual.toFixed(0)}%
                    </Text>
                  </View>
                </EntradaAnimada>
              ))}

              {fatiasEscondidas > 0 && (
                <Pressable
                  onPress={() => setLegendaExpandida((v) => !v)}
                  hitSlop={8}
                  className="self-start mt-1 flex-row items-center gap-1 active:opacity-60"
                  accessibilityRole="button"
                  accessibilityState={{ expanded: legendaExpandida }}
                >
                  <Text style={{ fontSize: actionTextSize }} className="text-active-icon font-Inter-Medium">
                    {legendaExpandida ? "Ver menos" : `Ver mais (+${fatiasEscondidas})`}
                  </Text>
                  <Ionicons
                    name={legendaExpandida ? "chevron-up" : "chevron-down"}
                    size={13}
                    color={colors["active-icon"]}
                  />
                </Pressable>
              )}
            </View>
          </View>
        )}
      </View>

      {/* EVOLUÇÃO MENSAL — dados reais via listarEvolucaoMensal.
          Janela (últimos 6 meses / ano) escolhida no seletor à direita. */}
      <View className="mb-4 items-center">
        <View className="w-full flex-row justify-between items-center mb-3">
          <Text style={{ fontSize: sectionTitleSize }} className="text-main-text font-Inter-Medium">
            Evolução mensal
          </Text>
          <SeletorJanelaEvolucao janela={janelaEvolucao} onSelecionar={setJanelaEvolucao} />
        </View>

        {carregandoEvolucao ? (
          <View className="items-center py-6">
            <Carregando />
          </View>
        ) : evolucao.every((p) => p.valor === 0) ? (
          <View className="items-center py-4">
            <Text style={{ fontSize: emptyTextSize }} className="text-desactived-text text-center">
              {janelaEvolucao.modo === "ano"
                ? `Nenhuma despesa registrada em ${janelaEvolucao.ano}.`
                : "Nenhuma despesa nos últimos 6 meses."}
            </Text>
          </View>
        ) : (
          <EvolucaoMensal data={evolucao} />
        )}
      </View>

      {/* METRICS — dados reais via calcularResumoReceitasDespesas + obterMetaDeMaiorProgresso */}
      {metricas && <ResumoMetrics metricas={metricas} />}
    </View>
  );
}

export const AnaliseGrafica = memo(AnaliseGraficaBase);