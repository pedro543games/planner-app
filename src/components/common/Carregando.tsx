import { useThemeColors } from "@/theme/useThemeColors";
import { View, Animated, Easing } from "react-native";
import { memo, useEffect, useRef } from "react";

type Props = {
  /** "pequeno" para blocos/cards, "grande" para telas inteiras. */
  tamanho?: "pequeno" | "grande";
  /** Padrão: active-icon do tema. */
  cor?: string;
};

const QUANTIDADE = 3;
const DURACAO_PULSO = 420;

/**
 * Indicador de carregamento do próprio app — substitui o
 * `ActivityIndicator`, que no Android é o spinner circular do
 * Material. Três pontos na cor do tema que pulsam em sequência.
 *
 * Só anima opacidade e escala, então roda no driver nativo e não
 * pesa na thread JS enquanto as consultas ao banco estão rodando.
 */
function CarregandoBase({ tamanho = "pequeno", cor }: Props) {
  const colors = useThemeColors();
  const diametro = tamanho === "grande" ? 12 : 8;
  const espaco = tamanho === "grande" ? 8 : 5;

  const valores = useRef(Array.from({ length: QUANTIDADE }, () => new Animated.Value(0))).current;

  useEffect(() => {
    const animacoes = valores.map((valor, indice) =>
      Animated.loop(
        Animated.sequence([
          // Defasagem: cada ponto começa um pouco depois do anterior.
          Animated.delay(indice * (DURACAO_PULSO / 2)),
          Animated.timing(valor, { toValue: 1, duration: DURACAO_PULSO, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(valor, { toValue: 0, duration: DURACAO_PULSO, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          // Completa o ciclo para os três ficarem com o mesmo período.
          Animated.delay((QUANTIDADE - 1 - indice) * (DURACAO_PULSO / 2)),
        ])
      )
    );
    animacoes.forEach((a) => a.start());
    return () => animacoes.forEach((a) => a.stop());
  }, [valores]);

  const corPonto = cor ?? colors["active-icon"];

  return (
    <View
      className="flex-row items-center justify-center"
      style={{ gap: espaco, height: diametro * 2 }}
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
    >
      {valores.map((valor, indice) => (
        <Animated.View
          key={indice}
          style={{
            width: diametro,
            height: diametro,
            borderRadius: diametro / 2,
            backgroundColor: corPonto,
            opacity: valor.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
            transform: [{ scale: valor.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.15] }) }],
          }}
        />
      ))}
    </View>
  );
}

export const Carregando = memo(CarregandoBase);
