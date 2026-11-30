import { memo, ReactNode } from "react";
import { BotaoCabecalho } from "@/components/common/CabecalhoAba";
import { View, Text } from "react-native";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { useNavegacaoAcoes } from "@/context/NavigationContext";

type Props = {
  titulo: string;
  subtitulo?: string;
  // Elemento opcional à direita (ex: botão de ação da tela).
  direita?: ReactNode;
};

/**
 * Cabeçalho padrão das telas fora do footer (Contas, Relatório...):
 * botão voltar + título + subtítulo. Mesmo visual do header de
 * Recorrências, já com cores do tema.
 */
function CabecalhoTelaBase({ titulo, subtitulo, direita }: Props) {
  const colors = useThemeColors();
  const { goBack } = useNavegacaoAcoes();
  const titleSize = moderateScale(22);

  return (
    <View className="w-full flex-row items-center gap-3">
      <BotaoCabecalho icone="arrow-back" onPress={goBack} rotulo="Voltar" />

      <View className="flex-1">
        <Text
          style={{ fontSize: titleSize, letterSpacing: titleSize * -0.03, color: colors["main-text"] }}
          className="font-Inter-SemiBold"
        >
          {titulo}
        </Text>
        {subtitulo && (
          <Text style={{ fontSize: moderateScale(12), color: colors["second-text"] }} className="mt-1">
            {subtitulo}
          </Text>
        )}
      </View>
      {direita}
    </View>
  );
}

export const CabecalhoTela = memo(CabecalhoTelaBase);
