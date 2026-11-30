import { memo } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import {
  Meta,
  calcularPercentualMeta,
  calcularAporteSugerido,
  metaEstaConcluida,
} from "@/database/metasQueries";
import { obterIconeMeta } from "@/database/iconesMeta";
import { useProgressoEntrada } from "@/components/common/animacoes";

const CirculoAnimado = Animated.createAnimatedComponent(Circle);

const MESES_CURTOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/** "mar/27" a partir de "2027-03-15". */
function mesAnoCurto(iso: string): string {
  const [ano, mes] = iso.split("-").map(Number);
  return `${MESES_CURTOS[mes - 1]}/${String(ano).slice(2)}`;
}

export type StatusMeta = {
  texto: string;
  tom: "sucesso" | "atencao" | "neutro" | "destaque";
};

/**
 * Selo de status de uma meta — mesma regra do aporte sugerido que já
 * existia (calcularAporteSugerido): com prazo, quanto guardar por mês;
 * prazo vencido, aviso; sem prazo, quanto falta.
 */
export function statusDaMeta(meta: Meta): StatusMeta {
  if (metaEstaConcluida(meta)) return { texto: "Concluída", tom: "sucesso" };
  const aporte = calcularAporteSugerido(meta);
  if (aporte?.tipo === "noPrazo") {
    return {
      texto:
        aporte.meses > 1
          ? `Guarde ${FormatToCurrency(aporte.porMes)}/mês até ${mesAnoCurto(aporte.dataAlvo)}`
          : `Guarde ${FormatToCurrency(aporte.porMes)} este mês`,
      tom: "destaque",
    };
  }
  if (aporte?.tipo === "prazoVencido")
    return { texto: "Prazo passou · ajuste a data", tom: "atencao" };
  return {
    texto: `Sem prazo · faltam ${FormatToCurrency(Math.max(0, meta.valorMeta - meta.progressoAtual))}`,
    tom: "neutro",
  };
}

export function useCorDoTom(tom: StatusMeta["tom"]): string {
  const colors = useThemeColors();
  return tom === "sucesso"
    ? colors["sucess-color"]
    : tom === "atencao"
      ? colors["warn-color"]
      : tom === "destaque"
        ? colors["active-icon"]
        : colors["second-text"];
}

/** Selo colorido (fundo = cor com alfa por STYLE; "/NN" do NativeWind fica preto). */
export const SeloStatus = memo(function SeloStatus({
  status,
}: {
  status: StatusMeta;
}) {
  const cor = useCorDoTom(status.tom);
  return (
    <View
      style={{ backgroundColor: `${cor}1F` }}
      className="self-start px-2 py-0.5 rounded-full"
    >
      <Text
        style={{ fontSize: moderateScale(10.5), color: cor }}
        className="font-Inter-Medium"
        numberOfLines={1}
      >
        {status.texto}
      </Text>
    </View>
  );
});

/**
 * Anel de progresso com a % no centro. O traço cresce de 0 até a % ao
 * montar e sempre que a % muda (ex.: depois de vincular uma transação).
 */
export const AnelMeta = memo(function AnelMeta({
  percentual,
  cor,
  tamanho = moderateScale(56),
}: {
  percentual: number;
  cor: string;
  tamanho?: number;
}) {
  const colors = useThemeColors();
  const espessura = moderateScale(4.5);
  const raio = (tamanho - espessura) / 2;
  const circunferencia = 2 * Math.PI * raio;
  const centro = tamanho / 2;
  const fracao = Math.min(100, Math.max(0, percentual)) / 100;

  const progresso = useProgressoEntrada(percentual, 900);
  const dashOffset = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [circunferencia, circunferencia * (1 - fracao)],
  });

  return (
    <View
      style={{ width: tamanho, height: tamanho }}
      className="items-center justify-center flex-shrink-0"
    >
      <Svg width={tamanho} height={tamanho} style={{ position: "absolute" }}>
        <Circle
          cx={centro}
          cy={centro}
          r={raio}
          stroke={colors["lines-divisions"]}
          strokeWidth={espessura}
          fill="none"
        />
        <CirculoAnimado
          cx={centro}
          cy={centro}
          r={raio}
          stroke={cor}
          strokeWidth={espessura}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circunferencia}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${centro} ${centro})`}
        />
      </Svg>
      <Text
        style={{ fontSize: moderateScale(12) }}
        className="text-main-text font-Inter-SemiBold"
      >
        {percentual}%
      </Text>
    </View>
  );
});

/**
 * Card de uma meta na aba Metas. TOCAR abre o detalhe (progresso,
 * vincular transação, histórico); SEGURAR abre a edição direto, como
 * antes. A setinha › agora corresponde a uma ação de verdade.
 */
export const CardMeta = memo(function CardMeta({
  meta,
  onAbrir,
  onEditar,
}: {
  meta: Meta;
  onAbrir: (meta: Meta) => void;
  onEditar: (meta: Meta) => void;
}) {
  const colors = useThemeColors();
  const icone = obterIconeMeta(meta.icone);
  const percentual = calcularPercentualMeta(meta);
  const status = statusDaMeta(meta);
  const corAnel = status.tom === "atencao" ? colors["warn-color"] : icone.cor;

  return (
    <Pressable
      onPress={() => onAbrir(meta)}
      onLongPress={() => onEditar(meta)}
      delayLongPress={350}
      className="bg-card-background border border-lines-divisions rounded-xl p-4 flex-row items-center gap-3.5 active:opacity-80"
      accessibilityRole="button"
      accessibilityLabel={`${meta.nome}, ${percentual}% concluído. ${status.texto}. Toque para ver detalhes, segure para editar.`}
    >
      <AnelMeta percentual={percentual} cor={corAnel} />

      <View className="flex-1">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name={icone.nome} color={icone.cor} size={14} />
          <Text
            style={{ fontSize: moderateScale(14.5) }}
            className="text-main-text font-Inter-SemiBold flex-1"
            numberOfLines={1}
          >
            {meta.nome}
          </Text>
        </View>
        <Text
          style={{ fontSize: moderateScale(12) }}
          className="text-second-text mt-0.5 mb-1.5"
          numberOfLines={1}
        >
          {FormatToCurrency(meta.progressoAtual)} de{" "}
          {FormatToCurrency(meta.valorMeta)}
        </Text>
        <SeloStatus status={status} />
      </View>

      <Ionicons
        name="chevron-forward"
        color={colors["second-text"]}
        size={18}
      />
    </Pressable>
  );
});
