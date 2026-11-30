import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useRecorrencias } from "@/context/RecorrenciasContext";

type Props = {
  onAbrirAgenda: () => void;
  onAbrirRecorrencias: () => void;
};

/** Um atalho grande: ícone na cor, título e uma linha do que é. */
function Atalho({
  icone,
  cor,
  titulo,
  descricao,
  onPress,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
  titulo: string;
  descricao: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-1 bg-card-background border border-lines-divisions rounded-xl p-3 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${descricao}`}
    >
      <View
        style={{ backgroundColor: `${cor}26` }}
        className="w-9 h-9 rounded-xl items-center justify-center mb-2"
      >
        <Ionicons name={icone} size={18} color={cor} />
      </View>
      <Text
        style={{ fontSize: moderateScale(13) }}
        className="text-main-text font-Inter-Medium"
      >
        {titulo}
      </Text>
      <Text
        style={{ fontSize: moderateScale(10.5) }}
        className="text-second-text"
        numberOfLines={2}
      >
        {descricao}
      </Text>
    </Pressable>
  );
}

/**
 * Atalhos visíveis para duas telas que antes ficavam escondidas: a
 * Agenda (era só um ícone no topo do Planejamento) e as Recorrências
 * (estavam dentro do Orçamento).
 */
function AtalhosResumoBase({ onAbrirAgenda, onAbrirRecorrencias }: Props) {
  const { recorrencias } = useRecorrencias();
  const ativas = recorrencias.filter((r) => r.ativa).length;
  return (
    <View className="flex-row gap-3">
      <Atalho
        icone="calendar-outline"
        cor="#378ADD"
        titulo="Agenda do mês"
        descricao="Contas, lembretes e metas no calendário"
        onPress={onAbrirAgenda}
      />
      <Atalho
        icone="repeat-outline"
        cor="#10B981"
        titulo="Fixos do mês"
        descricao={
          ativas > 0
            ? `${ativas} recorrência${ativas === 1 ? "" : "s"} · salário, aluguel…`
            : "Salário, aluguel, assinaturas que se repetem"
        }
        onPress={onAbrirRecorrencias}
      />
    </View>
  );
}

export const AtalhosResumo = memo(AtalhosResumoBase);
