import { moderateScale } from "@/utils/scale";
import { View, Text } from "react-native";
import { ReactNode } from "react";

/**
 * Grupo de itens do Perfil: título pequeno FORA do card (estilo lista de
 * ajustes) e o card logo abaixo. Deixa a tela mais leve que vários cards
 * com título grande dentro — o título só organiza, não compete com os
 * itens. `children` normalmente são MenuItem (o último com isLast).
 */
export function SecaoPerfil({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <View>
      <Text
        style={{ fontSize: moderateScale(12) }}
        className="text-second-text font-Inter-Medium mb-1.5 ml-1"
      >
        {titulo}
      </Text>
      <View className="bg-card-background border border-lines-divisions rounded-xl px-4">
        {children}
      </View>
    </View>
  );
}

// Utilitários de data relativa moram em @/utils/tempoRelativo (também
// usados nas simulações salvas); reexportados aqui para o Perfil.
export { haQuanto, lerDataBanco } from "@/utils/tempoRelativo";
