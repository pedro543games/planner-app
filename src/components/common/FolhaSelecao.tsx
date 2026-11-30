import { memo, ReactNode } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { useAnimacaoModal } from "@/hooks/useAnimacaoModal";

/**
 * Folha de ESCOLHA (categoria, conta...) no mesmo visual da
 * FolhaFormulario: sobe de baixo com animação, alça, título + fechar e a
 * lista rolável. Sem rodapé — tocar num item já escolhe e fecha.
 *
 * Abre por cima da folha do formulário (os dois são Modal do RN, então
 * empilham).
 */
function FolhaSelecaoBase({
  visivel,
  onFechar,
  titulo,
  rotulo,
  children,
}: {
  visivel: boolean;
  onFechar: () => void;
  titulo: string;
  /** Linha pequena acima do título (ex: "Data da transação"). */
  rotulo?: string;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: alturaTela } = useWindowDimensions();
  const { montado, progresso, aoMostrar } = useAnimacaoModal(visivel, 260, 180);

  const translateY = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [alturaTela * 0.5, 0],
  });

  return (
    <Modal
      visible={montado}
      transparent
      animationType="none"
      onShow={aoMostrar}
      onRequestClose={onFechar}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: progresso,
          // Um pouco mais leve: quase sempre abre por cima de outra folha.
          backgroundColor: "rgba(0,0,0,0.45)",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={onFechar}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: alturaTela * 0.75,
          transform: [{ translateY }],
        }}
      >
        <View
          style={{ paddingBottom: insets.bottom + 8 }}
          className="bg-card-background border-t border-lines-divisions rounded-t-3xl overflow-hidden flex-shrink"
        >
          <View className="w-10 h-1 rounded-full bg-input-border self-center mt-2.5 mb-2" />
          <View className="flex-row items-center px-5 pb-2 pt-1">
            <View className="flex-1">
              {rotulo ? (
                <Text
                  style={{ fontSize: moderateScale(11) }}
                  className="text-second-text"
                >
                  {rotulo}
                </Text>
              ) : null}
              <Text
                style={{ fontSize: moderateScale(rotulo ? 20 : 16) }}
                className="text-main-text font-Inter-SemiBold"
                numberOfLines={1}
              >
                {titulo}
              </Text>
            </View>
            <Pressable
              onPress={onFechar}
              hitSlop={10}
              className="active:opacity-60"
              accessibilityRole="button"
              accessibilityLabel="Fechar"
            >
              <Ionicons name="close" color={colors["second-text"]} size={22} />
            </Pressable>
          </View>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}

export const FolhaSelecao = memo(FolhaSelecaoBase);

/**
 * Um item da FolhaSelecao: ícone/selo à esquerda, nome (+ detalhe) e o
 * check quando é o escolhido. O escolhido ganha fundo da cor de
 * destaque com alfa (por STYLE — `/NN` renderiza preto no NativeWind).
 */
export const ItemSelecao = memo(function ItemSelecao({
  esquerda,
  titulo,
  detalhe,
  selecionado,
  onPress,
  corTitulo,
}: {
  esquerda: ReactNode;
  titulo: string;
  detalhe?: string;
  selecionado?: boolean;
  onPress: () => void;
  /** Cor do texto (ex: ação "Nova categoria"). */
  corTitulo?: string;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      style={
        selecionado
          ? { backgroundColor: `${colors["active-icon"]}1A` }
          : undefined
      }
      className="flex-row items-center gap-3 px-3 py-2.5 rounded-xl active:opacity-60"
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selecionado }}
      accessibilityLabel={titulo}
    >
      {esquerda}
      <View className="flex-1">
        <Text
          style={{
            fontSize: moderateScale(14),
            ...(corTitulo ? { color: corTitulo } : null),
          }}
          className={
            selecionado
              ? "text-active-icon font-Inter-Medium"
              : corTitulo
                ? "font-Inter-Medium"
                : "text-main-text"
          }
          numberOfLines={1}
        >
          {titulo}
        </Text>
        {detalhe ? (
          <Text
            style={{ fontSize: moderateScale(11) }}
            className="text-second-text"
            numberOfLines={1}
          >
            {detalhe}
          </Text>
        ) : null}
      </View>
      {selecionado && (
        <Ionicons
          name="checkmark-circle"
          color={colors["active-icon"]}
          size={20}
        />
      )}
    </Pressable>
  );
});

/** Ícone em quadrado arredondado com fundo da própria cor (alfa). */
export function IconeSelecao({
  nome,
  cor,
}: {
  nome: keyof typeof Ionicons.glyphMap;
  cor: string;
}) {
  return (
    <View
      style={{ backgroundColor: `${cor}26` }}
      className="w-9 h-9 rounded-xl items-center justify-center"
    >
      <Ionicons name={nome} color={cor} size={17} />
    </View>
  );
}
