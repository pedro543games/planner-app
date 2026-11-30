import { moderateScale } from "@/utils/scale";
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  Text,
  View,
} from "react-native";
import { memo, useEffect, useRef, useState } from "react";

export const TABS_PLANEJAMENTO = [
  "Resumo",
  "Metas",
  "Orçamento",
  "Simulações",
] as const;
const TABS = TABS_PLANEJAMENTO;
export type PlanejamentoTab = (typeof TABS)[number];

type Props = {
  activeTab: PlanejamentoTab;
  onChangeTab: (tab: PlanejamentoTab) => void;
};

// Largura "de base" do sublinhado. Ele é desenhado com esta largura e
// esticado/encolhido via scaleX — assim tanto a posição (translateX)
// quanto o tamanho animam no driver nativo (width não pode).
const LARGURA_BASE = 100;

/** Posição do TEXTO de cada aba, relativa à barra (o sublinhado acompanha o texto, não a aba inteira). */
type Medida = { x: number; largura: number };

/**
 * Barra de abas do Planejamento — opção "B": texto com sublinhado roxo
 * que DESLIZA (spring) até a aba tocada, no mesmo ritmo do ponto do
 * Footer. As abas têm a largura do PRÓPRIO texto e o espaço que sobra
 * é dividido por igual ENTRE elas (justify-between). Antes cada aba
 * ocupava 1/4 da largura com o texto centralizado: como "Metas" é curto
 * e "Orçamento"/"Simulações" são longos, os vãos entre as palavras
 * ficavam desiguais e "Orçamento" parecia deslocado para a direita.
 *
 * Todas as abas usam a MESMA fonte (Medium) e só a cor muda: se a ativa
 * ficasse em negrito, a largura do texto mudaria a cada toque e o
 * sublinhado "tremeria" ao se ajustar.
 */
function PlanejamentoTabsBase({ activeTab, onChangeTab }: Props) {
  const tabTextSize = moderateScale(13);

  // Cada aba mede: onde a aba começa na barra + onde o texto está
  // dentro dela. Somando os dois dá a posição do texto na barra.
  const [posAbas, setPosAbas] = useState<Record<number, number>>({});
  const [textos, setTextos] = useState<Record<number, Medida>>({});

  const posicao = useState(() => new Animated.Value(0))[0];
  const escala = useState(() => new Animated.Value(0))[0]; // 0 = invisível até medir
  const jaPosicionado = useRef(false);

  const handleLayoutAba = (indice: number) => (e: LayoutChangeEvent) => {
    const { x } = e.nativeEvent.layout;
    setPosAbas((ant) => (ant[indice] === x ? ant : { ...ant, [indice]: x }));
  };

  const handleLayoutTexto = (indice: number) => (e: LayoutChangeEvent) => {
    const { x, width: largura } = e.nativeEvent.layout;
    setTextos((ant) => {
      const atual = ant[indice];
      if (atual && atual.x === x && atual.largura === largura) return ant;
      return { ...ant, [indice]: { x, largura } };
    });
  };

  const indiceAtivo = TABS.indexOf(activeTab);

  useEffect(() => {
    const xAba = posAbas[indiceAtivo];
    const texto = textos[indiceAtivo];
    if (xAba === undefined || !texto) return;

    // Um pouco mais largo que o texto (4px de cada lado) — fica mais
    // equilibrado que rente às letras.
    const largura = texto.largura + 8;
    const destinoX = xAba + texto.x - 4;
    const destinoEscala = largura / LARGURA_BASE;

    if (!jaPosicionado.current) {
      // Primeira medição: posiciona direto, sem "voar" da borda esquerda.
      posicao.setValue(destinoX);
      escala.setValue(destinoEscala);
      jaPosicionado.current = true;
      return;
    }

    const mola = {
      useNativeDriver: true,
      damping: 14,
      stiffness: 180,
      mass: 0.8,
    };
    Animated.parallel([
      Animated.spring(posicao, { ...mola, toValue: destinoX }),
      Animated.spring(escala, { ...mola, toValue: destinoEscala }),
    ]).start();
  }, [indiceAtivo, posAbas, textos, posicao, escala]);

  return (
    <View
      className="flex-row justify-between border-b border-lines-divisions"
      accessibilityRole="tablist"
    >
      {TABS.map((tab, indice) => {
        const isActive = tab === activeTab;
        return (
          <Pressable
            key={tab}
            onPress={() => onChangeTab(tab)}
            onLayout={handleLayoutAba(indice)}
            className="items-center pt-1 pb-3"
            // Área de toque maior para cima, sem mudar o visual.
            hitSlop={{ top: 8, bottom: 4, left: 10, right: 10 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <Text
              onLayout={handleLayoutTexto(indice)}
              style={{ fontSize: tabTextSize }}
              className={`font-Inter-Medium ${isActive ? "text-active-icon" : "text-second-text"}`}
              numberOfLines={1}
            >
              {tab}
            </Text>
          </Pressable>
        );
      })}

      {/* Sublinhado deslizante — por cima da borda inferior da barra. */}
      <Animated.View
        pointerEvents="none"
        className="bg-active-icon rounded-full"
        style={{
          position: "absolute",
          left: 0,
          bottom: -1,
          height: 2.5,
          width: LARGURA_BASE,
          // Antes da primeira medição a escala é 0: o sublinhado nem
          // aparece, em vez de surgir no canto esquerdo.
          transformOrigin: "left",
          transform: [{ translateX: posicao }, { scaleX: escala }],
        }}
      />
    </View>
  );
}

export const PlanejamentoTabs = memo(PlanejamentoTabsBase);
