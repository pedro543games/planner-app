import { memo, ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";

/** Tamanho único dos botões redondos de topo (abas e telas internas). */
export const TAMANHO_BOTAO_TOPO = 40;

/**
 * Botão redondo do topo das telas — UM visual só para todos (sino da
 * Início, agenda do Planejamento, exportar/novo das Transações, voltar
 * das telas internas): fundo de input, borda, ícone neutro. Antes cada
 * tela tinha o seu (redondo cinza, quadrado roxo, quadrado arredondado).
 */
export const BotaoCabecalho = memo(function BotaoCabecalho({
  icone,
  onPress,
  rotulo,
  contador,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  /** Rótulo de acessibilidade (o botão não tem texto). */
  rotulo: string;
  /** Bolinha vermelha com número (ex: notificações não lidas). */
  contador?: number;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={{
        width: TAMANHO_BOTAO_TOPO,
        height: TAMANHO_BOTAO_TOPO,
        borderRadius: TAMANHO_BOTAO_TOPO / 2,
        backgroundColor: colors["input-background"],
        borderColor: colors["input-border"],
      }}
      className="border items-center justify-center active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={rotulo}
    >
      <Ionicons name={icone} color={colors["second-text"]} size={18} />
      {!!contador && contador > 0 && (
        <View
          style={{
            position: "absolute",
            top: -2,
            right: -2,
            minWidth: 16,
            height: 16,
            paddingHorizontal: 3,
            borderRadius: 8,
            backgroundColor: colors["error-color"],
            borderColor: colors["main-background"],
          }}
          className="border items-center justify-center"
        >
          <Text
            style={{ fontSize: 9, lineHeight: 12 }}
            className="text-white font-Inter-Bold"
          >
            {contador > 9 ? "9+" : contador}
          </Text>
        </View>
      )}
    </Pressable>
  );
});

/**
 * Topo padrão das abas do rodapé (Início, Transações, Planejamento,
 * Perfil): título grande, subtítulo de uma linha e, à direita, até dois
 * BotaoCabecalho. Mesma tipografia do CabecalhoTela das telas internas.
 */
function CabecalhoAbaBase({
  titulo,
  subtitulo,
  direita,
}: {
  titulo: string;
  subtitulo?: string;
  direita?: ReactNode;
}) {
  const titleSize = moderateScale(22);
  return (
    <View className="w-full flex-row items-center gap-3">
      <View className="flex-1">
        <Text
          style={{ fontSize: titleSize, letterSpacing: titleSize * -0.03 }}
          className="text-main-text font-Inter-SemiBold"
          numberOfLines={1}
        >
          {titulo}
        </Text>
        {subtitulo ? (
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-second-text mt-0.5"
            numberOfLines={2}
          >
            {subtitulo}
          </Text>
        ) : null}
      </View>
      {direita ? (
        <View className="flex-row items-center gap-2">{direita}</View>
      ) : null}
    </View>
  );
}

export const CabecalhoAba = memo(CabecalhoAbaBase);
