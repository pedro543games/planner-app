import { memo } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/theme/useThemeColors";
import { SeletorMesAno } from "@/components/common/SeletorMesAno";

type Props = {
  ano: number;
  mes: number; // 0-11
  onSelecionar: (ano: number, mes: number) => void;
};

/**
 * Mês da aba Orçamento inteira, no topo: setas ‹ › para o mês anterior/
 * seguinte e, no meio, o SeletorMesAno (toque abre a grade de 12 meses).
 * Antes ficava escondido dentro do card da Visão geral, mas já mandava
 * nos outros cards também.
 */
function SeletorMesTopoBase({ ano, mes, onSelecionar }: Props) {
  const colors = useThemeColors();
  const mover = (delta: number) => {
    const d = new Date(ano, mes + delta, 1);
    onSelecionar(d.getFullYear(), d.getMonth());
  };
  return (
    <View className="flex-row items-center justify-center gap-5">
      <Pressable
        onPress={() => mover(-1)}
        hitSlop={12}
        className="w-8 h-8 rounded-full bg-input-background items-center justify-center active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel="Mês anterior"
      >
        <Ionicons name="chevron-back" color={colors["second-text"]} size={16} />
      </Pressable>
      <SeletorMesAno ano={ano} mes={mes} onSelecionar={onSelecionar} />
      <Pressable
        onPress={() => mover(1)}
        hitSlop={12}
        className="w-8 h-8 rounded-full bg-input-background items-center justify-center active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel="Próximo mês"
      >
        <Ionicons
          name="chevron-forward"
          color={colors["second-text"]}
          size={16}
        />
      </Pressable>
    </View>
  );
}

export const SeletorMesTopo = memo(SeletorMesTopoBase);
