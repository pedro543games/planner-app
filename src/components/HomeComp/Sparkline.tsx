import { Animated, View } from "react-native";
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { memo, useMemo } from "react";
import { useProgressoEntrada } from "@/components/common/animacoes";

type Props = {
  data: number[];
  width?: number;
  height?: number;
};

const PathAnimado = Animated.createAnimatedComponent(Path);
const CircleAnimado = Animated.createAnimatedComponent(Circle);

// Gera o "d" de um <Path> SVG a partir de uma lista de valores,
// normalizando para caber no viewBox. Devolve também o comprimento total
// da linha (soma dos segmentos) — usado para "desenhar" o traço com
// strokeDasharray/strokeDashoffset — e o último ponto.
function montarLinha(data: number[], width: number, height: number) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = width / (data.length - 1);

  const pontos = data.map((value, index) => ({
    x: index * stepX,
    y: height - ((value - min) / range) * height,
  }));

  let comprimento = 0;
  for (let i = 1; i < pontos.length; i++) {
    comprimento += Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y);
  }

  const d = pontos.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  return { d, comprimento, ultimo: pontos[pontos.length - 1] };
}

function SparklineBase({ data, width = 160, height = 60 }: Props) {
  // useMemo evita recalcular o path a cada re-render do card pai
  const linha = useMemo(() => montarLinha(data, width, height), [data, width, height]);

  // Redesenha a linha sempre que a série muda (ex.: saldo novo ou filtro
  // de banco) — o traço "corre" da esquerda para a direita.
  const progresso = useProgressoEntrada(linha?.d, 1100, 300);

  if (!linha) return null;

  const dashOffset = progresso.interpolate({ inputRange: [0, 1], outputRange: [linha.comprimento, 0] });
  // O ponto final só aparece quando o traço chega nele.
  const opacidadePonto = progresso.interpolate({ inputRange: [0, 0.85, 1], outputRange: [0, 0, 1] });

  return (
    <View style={{ width, height }}>
      {/* overflow visível para o ponto final (r=3.5) não ser cortado na borda */}
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }}>
        <Defs>
          <LinearGradient id="sparklineGradient" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8D51E6" />
            <Stop offset="1" stopColor="#10B981" />
          </LinearGradient>
        </Defs>
        <PathAnimado
          d={linha.d}
          stroke="url(#sparklineGradient)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={`${linha.comprimento} ${linha.comprimento}`}
          strokeDashoffset={dashOffset}
        />
        <CircleAnimado cx={linha.ultimo.x} cy={linha.ultimo.y} r={3.5} fill="#10B981" opacity={opacidadePonto} />
      </Svg>
    </View>
  );
}

export const Sparkline = memo(SparklineBase);
