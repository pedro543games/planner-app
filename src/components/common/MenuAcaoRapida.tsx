import { colors as coresIdentidade } from "@/theme/colors";
import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable, Modal, Animated, Easing, useWindowDimensions } from "react-native";
import { memo, useEffect, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alturaFooterFlutuante } from "@/components/Footer";

type Acao = "novaTransacao" | "importarExtrato" | "novaMeta" | "novoCompromisso";

type Props = {
  visivel: boolean;
  onFechar: () => void;
  onSelecionar: (acao: Acao) => void;
};

// Nomes do dia a dia + uma linha do que cada opção faz — quem chega
// não precisa saber o que é "compromisso" ou "meta" no app.
const OPCOES: {
  acao: Acao;
  titulo: string;
  descricao: string;
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
}[] = [
  { acao: "novaTransacao", titulo: "Gastei ou recebi", descricao: "Registrar uma transação", icone: "add-circle-outline", cor: coresIdentidade["active-icon"] },
  { acao: "importarExtrato", titulo: "Importar extrato", descricao: "Trazer várias do banco de uma vez", icone: "document-attach-outline", cor: coresIdentidade["sucess-color"] },
  { acao: "novoCompromisso", titulo: "Conta a pagar", descricao: "Vence num dia e o app avisa", icone: "calendar-outline", cor: "#378ADD" },
  { acao: "novaMeta", titulo: "Juntar dinheiro", descricao: "Criar uma meta", icone: "flag-outline", cor: coresIdentidade["warn-color"] },
];

// A altura da barra flutuante (com margem e safe area) vem do próprio
// Footer (`alturaFooterFlutuante`), para o menu ficar sempre logo acima
// dela. O +12 no `bottom` do card dá folga para o botão "+", que cresce
// uns 3px além da barra quando o menu abre.

function MenuAcaoRapidaBase({ visivel, onFechar, onSelecionar }: Props) {
  const colors = useThemeColors();
  const itemTitleSize = moderateScale(13);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const progresso = useRef(new Animated.Value(0)).current;
  // Controla se o <Modal> está de fato montado. Diferente de `visivel`:
  // ao fechar, mantemos montado (true) até a animação de saída terminar,
  // e só então desmontamos — senão o Modal do RN remove o conteúdo da
  // tela instantaneamente assim que `visivel` vira false, sem dar tempo
  // nenhum da animação ser percebida.
  //
  // IMPORTANTE: começa SEMPRE em false (não `useState(visivel)`). Se o
  // Modal já montasse com o conteúdo visível no mesmo frame em que
  // `progresso` ainda é 0→1, o Android pintava o card já opaco antes da
  // animação pegar — o menu "aparecia do nada". Montando num tick
  // separado, o primeiro frame do card já é com opacity 0.
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    if (visivel) {
      progresso.setValue(0);
      setMontado(true);
      // Espera o Modal montar (próximo frame) antes de animar a entrada,
      // senão o timing pode "pular" para o estado final no Android.
      const raf = requestAnimationFrame(() => {
        Animated.timing(progresso, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
      return () => cancelAnimationFrame(raf);
    }

    Animated.timing(progresso, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setMontado(false);
    });
  }, [visivel, progresso]);

  const translateY = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0], // sobe 16px ao abrir, desce 16px ao fechar
  });

  const alturaFooter = alturaFooterFlutuante(insets.bottom);

  return (
    <Modal
      visible={montado}
      transparent
      animationType="none"
      onRequestClose={onFechar}
      // Cobre status bar / navigation bar — senão sobra uma faixa branca
      // (fundo default do Modal) na altura dos botões de navegação.
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* Área de fundo: toque fora fecha o menu. Fade próprio (via
          Animated.View + opacity), não usa animationType do Modal para
          poder combinar com o slide do card sem dessincronizar.
          Cor por STYLE (rgba) + position:absolute cobrindo a tela
          inteira — inclusive sob a barra de navegação do sistema, senão
          sobra uma faixa branca (fundo default do Modal) ali embaixo. */}
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: progresso,
          backgroundColor: "rgba(0,0,0,0.4)",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={onFechar}
          accessibilityRole="button"
          accessibilityLabel="Fechar menu de ações rápidas"
        />
      </Animated.View>

      {/* Card flutuante ancorado acima do botão + (centralizado
          horizontalmente, posicionado a partir da base da tela). */}
      <Animated.View
        pointerEvents={montado ? "auto" : "none"}
        style={{
          position: "absolute",
          bottom: alturaFooter + 12,
          left: width / 2 - 140,
          width: 280,
          opacity: progresso,
          transform: [{ translateY }],
        }}
      >
        <View className="bg-card-background border border-lines-divisions rounded-2xl py-2 shadow-lg">
          {OPCOES.map((opcao, index) => (
            <Pressable
              key={opcao.acao}
              onPress={() => onSelecionar(opcao.acao)}
              className={`flex-row items-center gap-3 px-4 py-3 active:opacity-70 ${
                index < OPCOES.length - 1 ? "border-b border-lines-divisions-60" : ""
              }`}
              accessibilityRole="button"
              accessibilityLabel={`${opcao.titulo}. ${opcao.descricao}`}
            >
              <View style={{ backgroundColor: `${opcao.cor}22` }} className="w-9 h-9 rounded-xl items-center justify-center">
                <Ionicons name={opcao.icone} color={opcao.cor} size={17} />
              </View>
              <View className="flex-1">
                <Text style={{ fontSize: itemTitleSize }} className="text-main-text font-Inter-Medium">
                  {opcao.titulo}
                </Text>
                <Text style={{ fontSize: moderateScale(10.5) }} className="text-second-text">
                  {opcao.descricao}
                </Text>
              </View>
            </Pressable>
          ))}

          {/* Seta apontando para o botão +, reforçando a ancoragem visual */}
          <View
            style={{
              position: "absolute",
              bottom: -6,
              left: "50%",
              marginLeft: -6,
              width: 12,
              height: 12,
              backgroundColor: colors["card-background"],
              borderRightWidth: 1,
              borderBottomWidth: 1,
              borderColor: colors["lines-divisions"],
              transform: [{ rotate: "45deg" }],
            }}
          />
        </View>
      </Animated.View>
    </Modal>
  );
}

export const MenuAcaoRapida = memo(MenuAcaoRapidaBase);
export type { Acao };