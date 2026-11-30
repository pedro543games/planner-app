import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { memo } from "react";
import { TipoSimulacao } from "@/database/simulacoesQueries";

// Cor de identidade de cada simulador — fixa, não muda com o tema
// (mesma ideia das cores das categorias). Roxo/âmbar/verde/azul.
export const TIPOS_SIMULACAO: {
  tipo: TipoSimulacao;
  titulo: string;
  descricao: string;
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
}[] = [
  {
    tipo: "financiamento",
    titulo: "Financiamento",
    descricao: "Parcelas e custos de um financiamento, com entrada opcional",
    icone: "business-outline",
    cor: "#7C3AED",
  },
  {
    tipo: "emprestimo",
    titulo: "Empréstimo",
    descricao: "Parcelas de um empréstimo pessoal, sem entrada",
    icone: "cash-outline",
    cor: "#F59E0B",
  },
  {
    tipo: "investimento",
    titulo: "Investimentos",
    descricao: "Veja quanto seu investimento pode render",
    icone: "trending-up-outline",
    cor: "#10B981",
  },
  {
    tipo: "cambio",
    titulo: "Câmbio",
    descricao: "Calcule IOF e spread ao trocar de moeda",
    icone: "swap-horizontal-outline",
    cor: "#378ADD",
  },
];

/** Cor de identidade do tipo (atalho para os simuladores). */
export function corDoTipo(tipo: TipoSimulacao): string {
  return TIPOS_SIMULACAO.find((t) => t.tipo === tipo)?.cor ?? "#7C3AED";
}

// Descrição curta para caber no card da grade (a longa, acima, continua
// sendo usada como rótulo de acessibilidade).
const DESCRICAO_CURTA: Record<TipoSimulacao, string> = {
  financiamento: "Imóvel, carro, com entrada",
  emprestimo: "Pessoal, sem entrada",
  investimento: "Acumular, retiradas, renda",
  cambio: "IOF e spread",
};

type Props = {
  selecionado: TipoSimulacao;
  onSelecionar: (tipo: TipoSimulacao) => void;
  /** Quantas simulações salvas existem (0 esconde o atalho). */
  quantidadeSalvas: number;
  onAbrirSalvas: () => void;
};

/**
 * Escolha do tipo de simulação: os 4 tipos VISÍVEIS numa grade 2×2 (antes
 * ficavam num dropdown), cada um na sua cor. O selecionado ganha borda e
 * fundo suave da cor. No canto, atalho para as simulações salvas.
 */
function SeletorTipoSimulacaoBase({
  selecionado,
  onSelecionar,
  quantidadeSalvas,
  onAbrirSalvas,
}: Props) {
  const colors = useThemeColors();
  return (
    <View>
      <View className="flex-row justify-between items-center mb-2">
        <Text
          style={{ fontSize: moderateScale(12) }}
          className="text-second-text"
        >
          O que você quer simular?
        </Text>
        {quantidadeSalvas > 0 && (
          <Pressable
            onPress={onAbrirSalvas}
            hitSlop={10}
            className="flex-row items-center gap-1 active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel={`Ver simulações salvas (${quantidadeSalvas})`}
          >
            <Ionicons
              name="bookmark-outline"
              color={colors["active-icon"]}
              size={13}
            />
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-active-icon font-Inter-Medium"
            >
              Salvas · {quantidadeSalvas}
            </Text>
          </Pressable>
        )}
      </View>
      <View
        className="flex-row flex-wrap justify-between"
        style={{ rowGap: 8 }}
      >
        {TIPOS_SIMULACAO.map((t) => {
          const ativo = t.tipo === selecionado;
          return (
            <Pressable
              key={t.tipo}
              onPress={() => onSelecionar(t.tipo)}
              style={{
                width: "48.8%",
                borderColor: ativo ? t.cor : colors["lines-divisions"],
                backgroundColor: ativo
                  ? `${t.cor}1A`
                  : colors["card-background"],
              }}
              className="border rounded-xl p-3 active:opacity-80"
              accessibilityRole="radio"
              accessibilityState={{ selected: ativo }}
              accessibilityLabel={`${t.titulo}: ${t.descricao}`}
            >
              <Ionicons name={t.icone} color={t.cor} size={19} />
              <Text
                style={{ fontSize: moderateScale(13) }}
                className="text-main-text font-Inter-Medium mt-1.5"
                numberOfLines={1}
              >
                {t.titulo}
              </Text>
              <Text
                style={{ fontSize: moderateScale(10.5) }}
                className="text-desactived-text"
                numberOfLines={1}
              >
                {DESCRICAO_CURTA[t.tipo]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const SeletorTipoSimulacao = memo(SeletorTipoSimulacaoBase);
