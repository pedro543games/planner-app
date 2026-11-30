import { useThemeColors } from "@/theme/useThemeColors";
import { Pressable, Animated, Easing } from "react-native";
import { memo, useEffect, useRef } from "react";

type Props = {
  valor: boolean;
  onAlternar: (novoValor: boolean) => void;
  desabilitado?: boolean;
  accessibilityLabel?: string;
  /** Cor do trilho desligado. Padrão: lines-divisions do tema. */
  corDesligado?: string;
};

const LARGURA = 44;
const ALTURA = 26;
const MARGEM = 3;
const BOLINHA = ALTURA - MARGEM * 2;
const DESLOCAMENTO = LARGURA - BOLINHA - MARGEM * 2;

/**
 * Interruptor liga/desliga do próprio app — substitui o `Switch` do
 * React Native, que no Android renderiza o componente Material do
 * sistema. Trilho arredondado com a cor do tema e bolinha que desliza.
 *
 * A animação roda com `useNativeDriver: false` porque interpola a cor
 * de fundo do trilho (cor não é suportada pelo driver nativo); como é
 * um único valor curto, o custo é desprezível.
 */
function InterruptorBase({ valor, onAlternar, desabilitado, accessibilityLabel, corDesligado }: Props) {
  const colors = useThemeColors();
  const progresso = useRef(new Animated.Value(valor ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progresso, {
      toValue: valor ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [valor, progresso]);

  const corTrilho = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [corDesligado ?? colors["lines-divisions"], colors["active-icon"]],
  });
  const deslocamento = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [0, DESLOCAMENTO],
  });

  return (
    <Pressable
      onPress={() => onAlternar(!valor)}
      disabled={desabilitado}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: valor, disabled: desabilitado }}
      accessibilityLabel={accessibilityLabel}
      style={{ opacity: desabilitado ? 0.5 : 1 }}
    >
      <Animated.View
        style={{
          width: LARGURA,
          height: ALTURA,
          borderRadius: ALTURA / 2,
          padding: MARGEM,
          backgroundColor: corTrilho,
        }}
      >
        <Animated.View
          style={{
            width: BOLINHA,
            height: BOLINHA,
            borderRadius: BOLINHA / 2,
            backgroundColor: "#fff",
            transform: [{ translateX: deslocamento }],
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

export const Interruptor = memo(InterruptorBase);
