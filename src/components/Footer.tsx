import { ScreenType } from "@/context/NavigationContext";
import { useThemeColors } from "@/theme/useThemeColors";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, View, Animated, Easing, useWindowDimensions, LayoutChangeEvent } from "react-native";
import { useEffect, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Ícone "vazado" para abas inativas e "cheio" para a ativa — a troca de
// glifo reforça qual aba está selecionada sem precisar de texto.
const tabs = [
  { name: "home", label: "Início", icon: "home-outline", iconAtivo: "home" },
  { name: "transations", label: "Transações", icon: "swap-horizontal-outline", iconAtivo: "swap-horizontal" },
  { name: "Add", label: "Adicionar", icon: "add", iconAtivo: "add" },
  { name: "planejamento", label: "Planejamento", icon: "calendar-outline", iconAtivo: "calendar" },
  { name: "user", label: "Perfil", icon: "person-outline", iconAtivo: "person" },
] as const;

export type ScreenName = (typeof tabs)[number]["name"];

// Medidas da barra flutuante. Exportadas via `alturaFooterFlutuante` para
// o MenuAcaoRapida se ancorar logo acima dela sem duplicar a conta.
const ALTURA_BARRA = 56;
const MARGEM_LATERAL = 16;
const MARGEM_INFERIOR_SEM_INSET = 28;
const MARGEM_ACIMA_DO_INSET = 20;

// Área de toque extra (sem mudar o tamanho visual). A barra tem só 56px
// e fica perto da área de gestos do sistema, então cada aba aceita toques
// até 14px acima e abaixo dela. O wrapper reserva esse espaço em cima
// (paddingTop) para o toque "acima da barra" cair dentro dele e chegar
// à aba pelo hitSlop.
const FOLGA_TOQUE_VERTICAL = 14;
const HIT_SLOP_ABA = { top: FOLGA_TOQUE_VERTICAL, bottom: FOLGA_TOQUE_VERTICAL, left: 0, right: 0 };
const HIT_SLOP_MAIS = { top: FOLGA_TOQUE_VERTICAL, bottom: FOLGA_TOQUE_VERTICAL, left: 8, right: 8 };

// Botão "+": quadrado de 40px dentro da barra de 56px. Ao abrir o menu
// cresce para ~62px (40 × 1.55) — só o bastante para passar uns 3px da
// borda de cima e da de baixo da barra — e gira 45° (vira "×").
const TAMANHO_MAIS = 40;
const ESCALA_MAIS_ABERTO = 1.55;
const LARGURA_SLOT_MAIS = 56;

/** Distância da base da tela até o topo da barra (inclui o safe area). */
export function alturaFooterFlutuante(insetInferior: number): number {
  const margem = insetInferior > 0 ? insetInferior + MARGEM_ACIMA_DO_INSET : MARGEM_INFERIOR_SEM_INSET;
  return ALTURA_BARRA + margem;
}

type FooterProps = {
  activeScreen: ScreenType;
  onChangeScreen: (screen: any) => void;
  // Chamado especificamente quando o botão central "+" é tocado — ele
  // não é uma tela navegável (ScreenType), então precisa de um handler
  // próprio em vez de reusar onChangeScreen, que espera um ScreenType válido.
  onPressAdicionar: () => void;
  // Quando o menu de ações rápidas está aberto, o botão "+" cresce além
  // da barra, gira 45° (vira "×") e fica vermelho, sinalizando que tocar
  // de novo fecha.
  menuAcaoAberto?: boolean;
};

type Medida = { x: number; largura: number };

export function Footer({ activeScreen, onChangeScreen, onPressAdicionar, menuAcaoAberto = false }: FooterProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const isSmallDevice = width < 375;
  const tamanhoIcone = isSmallDevice ? 20 : 22;

  const indiceAtivo = tabs.findIndex((t) => t.name !== "Add" && t.name === activeScreen);
  const temAbaAtiva = indiceAtivo >= 0;

  // ---- Ponto indicador -------------------------------------------------
  // Cada aba informa sua posição pelo onLayout; o ponto desliza (spring)
  // até o centro da aba ativa. Em telas que não são abas (ex.: Relatório
  // com footer visível) o ponto some em vez de apontar para nada.
  const [medidas, setMedidas] = useState<Record<number, Medida>>({});
  const posicaoPonto = useState(() => new Animated.Value(0))[0];
  const opacidadePonto = useState(() => new Animated.Value(0))[0];
  const pontoJaPosicionado = useRef(false);

  const handleLayoutAba = (indice: number) => (e: LayoutChangeEvent) => {
    const { x, width: largura } = e.nativeEvent.layout;
    setMedidas((anteriores) => {
      const atual = anteriores[indice];
      if (atual && atual.x === x && atual.largura === largura) return anteriores;
      return { ...anteriores, [indice]: { x, largura } };
    });
  };

  useEffect(() => {
    const medida = temAbaAtiva ? medidas[indiceAtivo] : undefined;
    if (!medida) {
      Animated.timing(opacidadePonto, { toValue: 0, duration: 150, useNativeDriver: true }).start();
      return;
    }
    const destino = medida.x + medida.largura / 2 - 2.5;
    if (!pontoJaPosicionado.current) {
      // Primeira medição: posiciona direto, sem "voar" da borda esquerda.
      posicaoPonto.setValue(destino);
      pontoJaPosicionado.current = true;
    } else {
      Animated.spring(posicaoPonto, {
        toValue: destino,
        useNativeDriver: true,
        damping: 14,
        stiffness: 180,
        mass: 0.8,
      }).start();
    }
    Animated.timing(opacidadePonto, { toValue: 1, duration: 150, useNativeDriver: true }).start();
  }, [indiceAtivo, temAbaAtiva, medidas, posicaoPonto, opacidadePonto]);

  // ---- Pulinho do ícone ------------------------------------------------
  // Um Animated.Value por aba: a que fica ativa sobe 6px e assenta em 3px
  // (fica levemente acima das outras, abrindo espaço para o ponto); as
  // demais voltam a 0. Tocar na aba que já está ativa não reanima.
  const deslocamentos = useState(() => tabs.map(() => new Animated.Value(0)))[0];
  useEffect(() => {
    deslocamentos.forEach((valor, indice) => {
      if (indice === indiceAtivo) {
        Animated.sequence([
          Animated.timing(valor, { toValue: -6, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(valor, { toValue: -3, useNativeDriver: true, damping: 8, stiffness: 220 }),
        ]).start();
      } else {
        Animated.spring(valor, { toValue: 0, useNativeDriver: true, damping: 14, stiffness: 200 }).start();
      }
    });
  }, [indiceAtivo, deslocamentos]);

  // ---- Botão "+" -------------------------------------------------------
  // Progresso 0→1 do estado "menu aberto": escala, rotação e cross-fade
  // do fundo roxo para o vermelho. Cor não anima no native driver, por
  // isso são duas camadas sobrepostas com opacidade cruzada.
  const progressoMenu = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(progressoMenu, {
      toValue: menuAcaoAberto ? 1 : 0,
      useNativeDriver: true,
      damping: 13,
      stiffness: 200,
      mass: 0.8,
    }).start();
  }, [menuAcaoAberto, progressoMenu]);

  const rotacaoMais = progressoMenu.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] });
  const escalaMais = progressoMenu.interpolate({ inputRange: [0, 1], outputRange: [1, ESCALA_MAIS_ABERTO] });

  const margemInferior =
    insets.bottom > 0 ? insets.bottom + MARGEM_ACIMA_DO_INSET : MARGEM_INFERIOR_SEM_INSET;

  return (
    // Wrapper transparente que só posiciona a barra: deixa os toques nas
    // laterais/abaixo passarem para a tela (box-none).
    <View
      pointerEvents="box-none"
      style={{ paddingHorizontal: MARGEM_LATERAL, paddingBottom: margemInferior, paddingTop: FOLGA_TOQUE_VERTICAL }}
    >
      <View
        className="bg-card-background border border-lines-divisions flex-row items-center"
        style={{
          height: ALTURA_BARRA,
          borderRadius: 20,
          paddingHorizontal: 4,
          elevation: 8,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          overflow: "visible",
        }}
      >
        {/* Ponto que desliza sob a aba ativa */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            bottom: 7,
            width: 5,
            height: 5,
            borderRadius: 3,
            backgroundColor: colors["active-icon"],
            opacity: opacidadePonto,
            transform: [{ translateX: posicaoPonto }],
          }}
        />

        {tabs.map((tab, indice) => {
          if (tab.name === "Add") {
            return (
              <View
                key={tab.name}
                style={{ width: LARGURA_SLOT_MAIS, height: "100%", alignItems: "center", justifyContent: "center" }}
                className="overflow-visible"
              >
                <Pressable
                  onPress={onPressAdicionar}
                  accessibilityRole="button"
                  accessibilityLabel={menuAcaoAberto ? "Fechar ações rápidas" : "Adicionar"}
                  hitSlop={HIT_SLOP_MAIS}
                  style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.92 : 1 }] })}
                >
                  <Animated.View
                    style={{
                      width: TAMANHO_MAIS,
                      height: TAMANHO_MAIS,
                      borderRadius: 14,
                      // Contorno na cor da barra: quando o botão cresce
                      // além dela, "recorta" a borda em vez de encostar.
                      borderWidth: 3,
                      borderColor: colors["card-background"],
                      backgroundColor: colors["active-icon"],
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      transform: [{ scale: escalaMais }, { rotate: rotacaoMais }],
                    }}
                  >
                    {/* Camada vermelha revelada quando o menu abre */}
                    <Animated.View
                      pointerEvents="none"
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: colors["error-color"],
                        opacity: progressoMenu,
                      }}
                    />
                    <Ionicons name="add" size={24} color="#FFFFFF" />
                  </Animated.View>
                </Pressable>
              </View>
            );
          }

          const ativa = indice === indiceAtivo;
          return (
            <Pressable
              key={tab.name}
              onLayout={handleLayoutAba(indice)}
              onPress={() => onChangeScreen(tab.name)}
              hitSlop={HIT_SLOP_ABA}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: ativa }}
              style={{ flex: 1, height: "100%", alignItems: "center", justifyContent: "center" }}
            >
              <Animated.View style={{ transform: [{ translateY: deslocamentos[indice] }] }}>
                <Ionicons
                  name={ativa ? tab.iconAtivo : tab.icon}
                  size={tamanhoIcone}
                  color={ativa ? colors["active-icon"] : colors["desactived-text"]}
                />
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
