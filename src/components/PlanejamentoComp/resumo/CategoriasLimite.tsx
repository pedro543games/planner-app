import { memo } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import { Carregando } from "@/components/common/Carregando";
import { useProgressoEntrada } from "@/components/common/animacoes";

export type CategoriaComLimite = {
  categoriaId: string;
  nome: string;
  cor: string;
  icone: keyof typeof Ionicons.glyphMap;
  gasto: number;
  limite: number;
};

type Props = {
  /** null = carregando. */
  categorias: CategoriaComLimite[] | null;
  onAbrirOrcamento: () => void;
};

const MAX_CATEGORIAS = 5;
// A partir daqui a barra fica em "atenção" (amarelo).
const LIMIAR_ATENCAO = 80;

/**
 * Bloco 5 do Resumo: gasto do mês contra o limite de cada categoria,
 * as mais apertadas primeiro (até 5). No lugar do antigo donut de
 * distribuição — que repetia a Análise gráfica da Início e não mostrava
 * limite nenhum.
 */
function CategoriasLimiteBase({ categorias, onAbrirOrcamento }: Props) {
  const colors = useThemeColors();
  const ordenadas = (categorias ?? [])
    .slice()
    .sort((a, b) => b.gasto / b.limite - a.gasto / a.limite)
    .slice(0, MAX_CATEGORIAS);

  // Barras crescem juntas quando os dados chegam/mudam.
  const progresso = useProgressoEntrada(
    ordenadas.map((c) => `${c.categoriaId}:${c.gasto}:${c.limite}`).join("|"),
    800,
  );

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <View className="flex-row justify-between items-center mb-3">
        <Text
          style={{ fontSize: moderateScale(15) }}
          className="text-main-text font-Inter-Medium"
        >
          Categorias vs limite
        </Text>
        <Pressable
          onPress={onAbrirOrcamento}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Abrir orçamento"
        >
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-active-icon font-Inter-Medium"
          >
            Orçamento
          </Text>
        </Pressable>
      </View>

      {categorias === null ? (
        <View className="items-center py-6">
          <Carregando />
        </View>
      ) : ordenadas.length === 0 ? (
        <Pressable
          onPress={onAbrirOrcamento}
          className="items-center py-5 rounded-xl border border-dashed border-input-border active:opacity-70"
          accessibilityRole="button"
        >
          <Ionicons
            name="speedometer-outline"
            color={colors["active-icon"]}
            size={22}
          />
          <Text
            style={{ fontSize: moderateScale(12.5) }}
            className="text-main-text font-Inter-Medium mt-1.5"
          >
            Defina limites por categoria
          </Text>
          <Text
            style={{ fontSize: moderateScale(11) }}
            className="text-desactived-text mt-0.5 text-center px-4"
          >
            Acompanhe aqui quanto já gastou de cada um.
          </Text>
        </Pressable>
      ) : (
        <View className="gap-3.5">
          {ordenadas.map((c) => {
            const pct = Math.round((c.gasto / c.limite) * 100);
            const estourou = c.gasto > c.limite;
            const cor = estourou
              ? colors["error-color"]
              : pct >= LIMIAR_ATENCAO
                ? colors["warn-color"]
                : colors["active-icon"];
            const largura = progresso.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", `${Math.min(100, pct)}%`],
            });
            return (
              <View key={c.categoriaId}>
                <View className="flex-row items-center mb-1.5">
                  <Ionicons name={c.icone} color={c.cor} size={14} />
                  <Text
                    style={{ fontSize: moderateScale(12.5) }}
                    className="text-main-text flex-1 ml-2"
                    numberOfLines={1}
                  >
                    {c.nome}
                  </Text>
                  <Text
                    style={{ fontSize: moderateScale(11.5) }}
                    className={
                      estourou
                        ? "text-error-color font-Inter-Medium"
                        : "text-second-text"
                    }
                    numberOfLines={1}
                  >
                    {FormatToCurrency(c.gasto)} / {FormatToCurrency(c.limite)}
                  </Text>
                </View>
                <View className="h-1.5 bg-lines-divisions rounded-full overflow-hidden">
                  <Animated.View
                    style={{ width: largura, backgroundColor: cor }}
                    className="h-full rounded-full"
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export const CategoriasLimite = memo(CategoriasLimiteBase);
