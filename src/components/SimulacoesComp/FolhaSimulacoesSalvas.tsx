import { memo } from "react";
import { useAnimacaoModal } from "@/hooks/useAnimacaoModal";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SimulacaoSalva } from "@/database/simulacoesQueries";
import { SimulacoesRecentes } from "@/components/SimulacoesComp/SimulacoesRecentes";

type Props = {
  visivel: boolean;
  onFechar: () => void;
  onAbrir: (s: SimulacaoSalva) => void;
};

/**
 * Folha que sobe de baixo com as simulações salvas — aberta pelo atalho
 * "Salvas · N" do topo, para não precisar rolar até o fim da aba. Usa o
 * MESMO SimulacoesRecentes do fim da página (restaurar, compartilhar
 * texto/PDF, excluir); ao restaurar, a folha fecha.
 */
function FolhaSimulacoesSalvasBase({ visivel, onFechar, onAbrir }: Props) {
  const insets = useSafeAreaInsets();
  const { height: alturaTela } = useWindowDimensions();
  const { montado, progresso, aoMostrar } = useAnimacaoModal(visivel, 260, 180);

  const translateY = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [alturaTela * 0.6, 0],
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
          backgroundColor: "rgba(0,0,0,0.55)",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={onFechar}
          accessibilityRole="button"
          accessibilityLabel="Fechar simulações salvas"
        />
      </Animated.View>
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: "80%",
          transform: [{ translateY }],
        }}
      >
        <View
          style={{ paddingBottom: insets.bottom + 12 }}
          className="bg-main-background rounded-t-3xl px-4 pt-3"
        >
          <View className="w-10 h-1 rounded-full bg-input-border self-center mb-3" />
          <ScrollView showsVerticalScrollIndicator={false}>
            <SimulacoesRecentes
              onAbrir={(s) => {
                onFechar();
                onAbrir(s);
              }}
            />
          </ScrollView>
        </View>
      </Animated.View>
    </Modal>
  );
}

export const FolhaSimulacoesSalvas = memo(FolhaSimulacoesSalvasBase);
