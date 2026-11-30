import { moderateScale } from "@/utils/scale";
import {
  View,
  Text,
  Pressable,
  LayoutChangeEvent,
  Animated,
  Easing,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { memo, useCallback, useEffect, useState } from "react";
import { useTema } from "@/components/theme.provider";
import { useThemeColors } from "@/theme/useThemeColors";
import { useDialogo } from "@/context/DialogoContext";
import type { TemaPreferido } from "@/database/perfilQueries";
import { SecaoPerfil } from "./SecaoPerfil";

const OPCOES_TEMA: {
  valor: TemaPreferido;
  rotulo: string;
  descricao: string;
  icone: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    valor: "sistema",
    rotulo: "Automático",
    descricao: "Segue o tema do aparelho",
    icone: "phone-portrait-outline",
  },
  {
    valor: "claro",
    rotulo: "Claro",
    descricao: "Sempre no tema claro",
    icone: "sunny-outline",
  },
  {
    valor: "escuro",
    rotulo: "Escuro",
    descricao: "Sempre no tema escuro",
    icone: "moon-outline",
  },
];

/**
 * Escolha do tema DIRETO na tela (antes ficava num modal): um toque
 * troca. O fundo do selecionado desliza entre as 3 opções.
 */
function AparenciaBase() {
  const { temaPreferido, definirTema } = useTema();
  const { avisar } = useDialogo();
  const colors = useThemeColors();

  const indice = Math.max(
    0,
    OPCOES_TEMA.findIndex((o) => o.valor === temaPreferido),
  );

  // Largura de cada opção (medida) para posicionar o indicador.
  const [larguraOpcao, setLarguraOpcao] = useState(0);
  const posicao = useState(() => new Animated.Value(indice))[0];

  useEffect(() => {
    Animated.timing(posicao, {
      toValue: indice,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [indice, posicao]);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    // 3 opções iguais dentro do trilho (descontado o padding de 3px).
    setLarguraOpcao((e.nativeEvent.layout.width - 6) / OPCOES_TEMA.length);
  }, []);

  const handleEscolher = useCallback(
    async (valor: TemaPreferido) => {
      if (valor === temaPreferido) return;
      try {
        await definirTema(valor);
      } catch (e) {
        console.error("[Aparencia] Falha ao trocar tema:", e);
        await avisar({
          titulo: "Não foi possível alterar",
          mensagem: "Ocorreu um erro ao trocar o tema. Tente novamente.",
        });
      }
    },
    [temaPreferido, definirTema, avisar],
  );

  const descricaoAtual = OPCOES_TEMA[indice].descricao;

  return (
    <SecaoPerfil titulo="Aparência">
      <View className="py-3">
        <View
          onLayout={handleLayout}
          style={{ padding: 3 }}
          className="flex-row bg-input-background border border-lines-divisions rounded-lg"
          accessibilityRole="radiogroup"
        >
          {larguraOpcao > 0 && (
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 3,
                bottom: 3,
                left: 3,
                width: larguraOpcao,
                borderRadius: 6,
                backgroundColor: colors["active-icon"],
                transform: [
                  {
                    translateX: posicao.interpolate({
                      inputRange: [0, 1, 2],
                      outputRange: [0, larguraOpcao, larguraOpcao * 2],
                    }),
                  },
                ],
              }}
            />
          )}
          {OPCOES_TEMA.map((opcao) => {
            const ativa = opcao.valor === temaPreferido;
            return (
              <Pressable
                key={opcao.valor}
                onPress={() => void handleEscolher(opcao.valor)}
                className="flex-1 flex-row items-center justify-center gap-1.5 py-2"
                accessibilityRole="radio"
                accessibilityState={{ selected: ativa }}
                accessibilityLabel={`${opcao.rotulo}. ${opcao.descricao}`}
              >
                <Ionicons
                  name={opcao.icone}
                  size={14}
                  color={ativa ? "#fff" : colors["second-text"]}
                />
                <Text
                  style={{ fontSize: moderateScale(12) }}
                  className={
                    ativa
                      ? "text-white font-Inter-Medium"
                      : "text-second-text font-Inter-Medium"
                  }
                  numberOfLines={1}
                >
                  {opcao.rotulo}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text
          style={{ fontSize: moderateScale(11) }}
          className="text-desactived-text mt-2 ml-0.5"
        >
          {descricaoAtual}
        </Text>
      </View>
    </SecaoPerfil>
  );
}

export const Aparencia = memo(AparenciaBase);
