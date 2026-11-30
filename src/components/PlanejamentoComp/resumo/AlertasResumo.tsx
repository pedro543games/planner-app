import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";

type Props = {
  /** Nomes das categorias que passaram do limite no mês exibido. */
  categoriasEstouradas: string[];
  /** Compromissos não pagos com vencimento já passado (qualquer mês). */
  compromissosVencidos: number;
  onVerOrcamento: () => void;
  onVerAgenda: () => void;
};

/**
 * Bloco 2 do Resumo: só aparece quando há algo errado. Cada alerta é
 * uma linha tocável que leva ao lugar onde se resolve.
 */
function AlertasResumoBase({
  categoriasEstouradas,
  compromissosVencidos,
  onVerOrcamento,
  onVerAgenda,
}: Props) {
  if (categoriasEstouradas.length === 0 && compromissosVencidos === 0)
    return null;

  const textoCategorias =
    categoriasEstouradas.length === 1
      ? `${categoriasEstouradas[0]} passou do limite`
      : `${categoriasEstouradas.length} categorias passaram do limite`;
  const textoVencidos =
    compromissosVencidos === 1
      ? "1 conta vencida"
      : `${compromissosVencidos} contas vencidas`;

  return (
    <View className="gap-2">
      {categoriasEstouradas.length > 0 && (
        <LinhaAlerta
          icone="trending-up"
          texto={textoCategorias}
          acao="Ver orçamento"
          onPress={onVerOrcamento}
        />
      )}
      {compromissosVencidos > 0 && (
        <LinhaAlerta
          icone="alert-circle-outline"
          texto={textoVencidos}
          acao="Ver agenda"
          onPress={onVerAgenda}
        />
      )}
    </View>
  );
}

function LinhaAlerta({
  icone,
  texto,
  acao,
  onPress,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  texto: string;
  acao: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const cor = colors["error-color"];
  return (
    <Pressable
      onPress={onPress}
      // Tinta e borda por STYLE (hex + alfa): modificador "/NN" do
      // NativeWind fica preto com cores do tema.
      style={{ backgroundColor: `${cor}14`, borderColor: `${cor}55` }}
      className="flex-row items-center gap-2.5 border rounded-xl px-3.5 py-3 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${texto}. ${acao}`}
    >
      <Ionicons name={icone} color={cor} size={17} />
      <Text
        style={{ fontSize: moderateScale(12.5) }}
        className="text-main-text flex-1"
        numberOfLines={1}
      >
        {texto}
      </Text>
      <Text
        style={{ fontSize: moderateScale(11.5), color: cor }}
        className="font-Inter-Medium"
      >
        {acao}
      </Text>
      <Ionicons name="chevron-forward" color={cor} size={14} />
    </Pressable>
  );
}

export const AlertasResumo = memo(AlertasResumoBase);
