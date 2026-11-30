import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Text,
  View,
} from "react-native";
import Svg, {
  Path,
  Circle,
  Defs,
  LinearGradient,
  Stop,
  Line,
} from "react-native-svg";
import { memo, useMemo, useState } from "react";
import { PontoSerie } from "@/utils/simulacoes";
import { useProgressoEntrada } from "@/components/common/animacoes";

type Props = {
  serie: PontoSerie[];
  // Formata o rótulo do eixo X (ex: "48m"). Recebe o valor de x.
  formatarX: (x: number) => string;
  // Formata o rótulo do eixo Y (ex: "R$ 120 mil"). Recebe o valor de y.
  formatarY: (y: number) => string;
  /** Valor completo no balão ao arrastar. Padrão: moeda. */
  formatarValor?: (y: number) => string;
  /** Cor da linha/área — a cor do tipo de simulação. */
  cor?: string;
  altura?: number;
};

const PADDING_ESQ = 54; // espaço para os rótulos do eixo Y
const PADDING_DIR = 12;
const PADDING_TOPO = 12;
const PADDING_BASE = 26; // espaço para os rótulos do eixo X
const LINHAS_GRADE = 4;
const ROTULOS_X = 6;
// Largura usada antes da 1ª medição. Depois, o viewBox usa a largura
// REAL medida (1 unidade = 1px): sem esticar traços nem círculos e sem
// conversão de coordenadas no arrastar.
const LARGURA_INICIAL = 320;
const LARGURA_BALAO = 132;

const CaminhoAnimado = Animated.createAnimatedComponent(Path);

function construirPath(pontos: { x: number; y: number }[]): string {
  return pontos
    .map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`))
    .join(" ");
}

/**
 * Gráfico de linha das simulações.
 *  - A linha se DESENHA da esquerda para a direita (strokeDashoffset) e a
 *    área preenche junto, sempre que a série muda.
 *  - ARRASTAR na horizontal mostra uma linha-guia, o ponto e um balão
 *    com o mês e o valor daquele ponto. Só arrasto horizontal é
 *    capturado: rolar a página na vertical por cima do gráfico continua
 *    funcionando.
 */
function GraficoLinhaSimulacaoBase({
  serie,
  formatarX,
  formatarY,
  formatarValor = FormatToCurrency,
  cor,
  altura = 200,
}: Props) {
  const colors = useThemeColors();
  const corLinha = cor ?? colors["active-icon"];
  const rotuloSize = moderateScale(9);

  const [larguraTela, setLarguraTela] = useState(0);
  const largura = larguraTela > 0 ? larguraTela : LARGURA_INICIAL;

  const { pontos, pathLinha, pathArea, comprimento, linhasGrade, rotulosX } =
    useMemo(() => {
      const xs = serie.map((p) => p.x);
      const ys = serie.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys, 0);
      const maxY = Math.max(...ys, 1);
      const rangeX = maxX - minX || 1;
      const rangeY = maxY - minY || 1;

      const larguraPlot = largura - PADDING_ESQ - PADDING_DIR;
      const alturaPlot = altura - PADDING_TOPO - PADDING_BASE;

      const pontos = serie.map((p) => ({
        x: PADDING_ESQ + ((p.x - minX) / rangeX) * larguraPlot,
        y: PADDING_TOPO + (1 - (p.y - minY) / rangeY) * alturaPlot,
        original: p,
      }));

      const pathLinha = construirPath(pontos);
      const primeiro = pontos[0];
      const ultimo = pontos[pontos.length - 1];
      const base = PADDING_TOPO + alturaPlot;
      const pathArea = `${pathLinha} L ${ultimo.x} ${base} L ${primeiro.x} ${base} Z`;

      // Comprimento da linha (soma dos segmentos) — base do "desenhar".
      let comprimento = 0;
      for (let i = 1; i < pontos.length; i++) {
        comprimento += Math.hypot(
          pontos[i].x - pontos[i - 1].x,
          pontos[i].y - pontos[i - 1].y,
        );
      }

      const linhasGrade = Array.from({ length: LINHAS_GRADE + 1 }, (_, i) => {
        const frac = i / LINHAS_GRADE;
        return {
          y: PADDING_TOPO + frac * alturaPlot,
          valor: maxY - frac * rangeY,
        };
      });
      const rotulosX = Array.from({ length: ROTULOS_X }, (_, i) => {
        const frac = i / (ROTULOS_X - 1);
        return { valor: minX + frac * rangeX };
      });

      return {
        pontos,
        pathLinha,
        pathArea,
        comprimento: Math.max(1, comprimento),
        linhasGrade,
        rotulosX,
      };
    }, [serie, altura, largura]);

  // Desenha UMA vez, ao aparecer (o gráfico só monta com dados; trocar
  // de tipo ou restaurar uma simulação remonta). Redesenhar a cada dígito
  // digitado fazia a linha piscar; depois disso ela só se ajusta.
  const progresso = useProgressoEntrada("montagem", 900);
  const dashOffset = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [comprimento, 0],
  });

  // ---- Arrastar para ver cada ponto -------------------------------------
  const [indice, setIndice] = useState<number | null>(null);

  const responder = useMemo(() => {
    const indiceEm = (locationX: number) => {
      if (larguraTela <= 0 || pontos.length === 0) return null;
      const xViewBox = locationX;
      let melhor = 0;
      for (let i = 1; i < pontos.length; i++) {
        if (
          Math.abs(pontos[i].x - xViewBox) <
          Math.abs(pontos[melhor].x - xViewBox)
        )
          melhor = i;
      }
      return melhor;
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (e) => setIndice(indiceEm(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => setIndice(indiceEm(e.nativeEvent.locationX)),
      onPanResponderRelease: () => setIndice(null),
      onPanResponderTerminate: () => setIndice(null),
      // Depois de começar a arrastar, a página não "rouba" o gesto.
      onPanResponderTerminationRequest: () => false,
    });
  }, [larguraTela, pontos]);

  const ativo = indice !== null ? pontos[indice] : null;
  const ultimoPonto = pontos[pontos.length - 1];

  return (
    <View>
      <View
        onLayout={(e: LayoutChangeEvent) =>
          setLarguraTela(e.nativeEvent.layout.width)
        }
        {...responder.panHandlers}
      >
        <Svg width="100%" height={altura} viewBox={`0 0 ${largura} ${altura}`}>
          <Defs>
            <LinearGradient id="areaSimulacao" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={corLinha} stopOpacity={0.28} />
              <Stop offset="1" stopColor={corLinha} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>

          {linhasGrade.map((linha, i) => (
            <Line
              key={`grade-${i}`}
              x1={PADDING_ESQ}
              y1={linha.y}
              x2={largura - PADDING_DIR}
              y2={linha.y}
              stroke={colors["lines-divisions"]}
              strokeWidth={1}
              strokeDasharray="3 4"
            />
          ))}

          <CaminhoAnimado
            d={pathArea}
            fill="url(#areaSimulacao)"
            opacity={progresso}
          />
          <CaminhoAnimado
            d={pathLinha}
            stroke={corLinha}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={comprimento}
            strokeDashoffset={dashOffset}
          />

          {ativo ? (
            <>
              <Line
                x1={ativo.x}
                y1={PADDING_TOPO}
                x2={ativo.x}
                y2={altura - PADDING_BASE}
                stroke={colors["second-text"]}
                strokeWidth={1}
                strokeDasharray="2 3"
              />
              <Circle
                cx={ativo.x}
                cy={ativo.y}
                r={5}
                fill={corLinha}
                stroke={colors["card-background"]}
                strokeWidth={2}
              />
            </>
          ) : (
            ultimoPonto && (
              <Circle
                cx={ultimoPonto.x}
                cy={ultimoPonto.y}
                r={4}
                fill={corLinha}
              />
            )
          )}
        </Svg>

        {/* Balão do ponto arrastado — preso às bordas do gráfico. */}
        {ativo && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              width: LARGURA_BALAO,
              left: Math.min(
                Math.max(ativo.x - LARGURA_BALAO / 2, 0),
                Math.max(0, largura - LARGURA_BALAO),
              ),
            }}
            className="bg-card-background border border-lines-divisions rounded-lg px-2 py-1 items-center"
          >
            <Text
              style={{ fontSize: moderateScale(9.5) }}
              className="text-second-text"
            >
              {formatarX(ativo.original.x)}
            </Text>
            <Text
              style={{ fontSize: moderateScale(11.5) }}
              className="text-main-text font-Inter-SemiBold"
              numberOfLines={1}
            >
              {formatarValor(ativo.original.y)}
            </Text>
          </View>
        )}

        {/* Rótulos do eixo Y — sobrepostos à esquerda, alinhados às linhas de grade */}
        <View
          pointerEvents="none"
          className="absolute left-0 top-0"
          style={{ height: altura, width: PADDING_ESQ - 6 }}
        >
          {linhasGrade.map((linha, i) => (
            <Text
              key={`roty-${i}`}
              style={{
                fontSize: rotuloSize,
                position: "absolute",
                top: linha.y - rotuloSize / 2,
                right: 0,
              }}
              className="text-desactived-text"
              numberOfLines={1}
            >
              {formatarY(linha.valor)}
            </Text>
          ))}
        </View>
      </View>

      <View
        className="flex-row justify-between mt-1"
        style={{ marginLeft: PADDING_ESQ, marginRight: PADDING_DIR }}
      >
        {rotulosX.map((rotulo, i) => (
          <Text
            key={`rotx-${i}`}
            style={{ fontSize: rotuloSize }}
            className="text-desactived-text"
          >
            {formatarX(rotulo.valor)}
          </Text>
        ))}
      </View>
      <Text
        style={{ fontSize: moderateScale(10) }}
        className="text-desactived-text mt-1.5"
      >
        Arraste o dedo no gráfico para ver cada ponto.
      </Text>
    </View>
  );
}

export const GraficoLinhaSimulacao = memo(GraficoLinhaSimulacaoBase);
