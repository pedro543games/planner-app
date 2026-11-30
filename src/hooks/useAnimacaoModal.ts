import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";

/**
 * Montagem + animação de entrada/saída de um <Modal> do RN.
 *
 * - `montado` vai no `visible` do Modal: ao fechar, ele continua montado
 *   até a animação de saída terminar.
 * - `aoMostrar` vai no `onShow` do Modal. A entrada SÓ começa quando o
 *   Modal já está na tela: iniciada junto do "montar", a animação nativa
 *   corria antes de o conteúdo existir e a tela aparecia pronta, sem o
 *   movimento (o bug das folhas que "só apareciam").
 * - `progresso` vai de 0 (fechado) a 1 (aberto) — cada modal interpola
 *   o seu efeito (subir, fade, escala).
 */
export function useAnimacaoModal(
  visivel: boolean,
  duracaoEntrada = 240,
  duracaoSaida = 170,
) {
  const [montado, setMontado] = useState(visivel);
  const progresso = useState(() => new Animated.Value(0))[0];
  // Reaberto enquanto ainda fechava: o Modal não desmontou, então o
  // onShow não dispara de novo — a entrada é chamada direto.
  const montadoRef = useRef(montado);

  const aoMostrar = useCallback(() => {
    Animated.timing(progresso, {
      toValue: 1,
      duration: duracaoEntrada,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progresso, duracaoEntrada]);

  useEffect(() => {
    if (visivel) {
      if (montadoRef.current) {
        aoMostrar();
      } else {
        progresso.setValue(0);
        montadoRef.current = true;
        setMontado(true);
      }
      return;
    }
    if (!montadoRef.current) return;
    Animated.timing(progresso, {
      toValue: 0,
      duration: duracaoSaida,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        montadoRef.current = false;
        setMontado(false);
      }
    });
  }, [visivel, progresso, aoMostrar, duracaoSaida]);

  return { montado, progresso, aoMostrar };
}
