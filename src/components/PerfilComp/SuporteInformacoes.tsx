import { moderateScale } from "@/utils/scale";
import { View, Text, Modal } from "react-native";
import { memo, useCallback, useState } from "react";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import { MenuItem } from "./MenuItem";
import { SecaoPerfil } from "./SecaoPerfil";
import { SobreUnifyModal } from "./SobreUnifyModal";
import { OnboardingFluxo } from "@/components/Onboarding/OnboardingFluxo";
import { useResetApp } from "@/context/ResetAppContext";
import { useDialogo } from "@/context/DialogoContext";
import { useThemeColors } from "@/theme/useThemeColors";

// Versão exibida no "Sobre o Unify" — vem do app.json (expo.version),
// que é mantido igual ao package.json e às tags de commit (vX.Y.Z).
// Nunca hardcodar aqui, senão a tela e a versão real divergem.
const VERSAO_APP = Constants.expoConfig?.version ?? "—";

// Página publicada pelo GitHub Pages a partir de docs/privacidade/ deste
// repositório. A Play Store exige o mesmo link na ficha da loja e dentro
// do app — se a URL mudar, atualizar nos dois lugares.
const URL_POLITICA_PRIVACIDADE =
  "https://pedromedeiros06.github.io/unify/privacidade/";

/**
 * Fim do Perfil: grupo "Sobre" (apresentação, novidades, privacidade),
 * o "Apagar dados" SEPARADO num card próprio (ação destrutiva não fica
 * no meio de itens comuns) e o rodapé com versão e idioma.
 */
function SuporteInformacoesBase() {
  const { apagando, apagarDadosDoApp } = useResetApp();
  const { confirmar, avisar } = useDialogo();
  const colors = useThemeColors();
  const [sobreAberto, setSobreAberto] = useState(false);
  const [tourAberto, setTourAberto] = useState(false);
  const fecharTour = useCallback(() => setTourAberto(false), []);

  // O Unify não tem login/conta — não existe "sair da conta". A ação
  // equivalente aqui é apagar tudo que está salvo localmente e voltar
  // o app ao estado de primeiro uso.
  const handleApagarDados = useCallback(async () => {
    if (apagando) return;

    const ok = await confirmar({
      titulo: "Apagar dados do app",
      mensagem:
        "Isso remove permanentemente todas as transações, metas, contas a pagar, recorrências, limites e o perfil deste dispositivo. Não é possível desfazer.",
      textoConfirmar: "Apagar tudo",
      destrutivo: true,
    });
    if (!ok) return;

    try {
      await apagarDadosDoApp();
    } catch (e) {
      console.error("[SuporteInformacoes] Falha ao apagar dados:", e);
      await avisar({
        titulo: "Erro",
        mensagem: "Não foi possível apagar os dados. Tente novamente.",
      });
    }
  }, [apagando, apagarDadosDoApp, confirmar, avisar]);

  return (
    <View className="gap-4">
      <SecaoPerfil titulo="Sobre">
        <MenuItem
          icone="school-outline"
          titulo="Rever apresentação"
          subtitulo="Como usar as principais funções"
          onPress={() => setTourAberto(true)}
        />
        <MenuItem
          icone="document-text-outline"
          titulo="Novidades da versão"
          subtitulo={`Versão ${VERSAO_APP}`}
          onPress={() => setSobreAberto(true)}
        />
        <MenuItem
          icone="shield-checkmark-outline"
          titulo="Política de privacidade"
          iconeDireita="open-outline"
          onPress={() =>
            void WebBrowser.openBrowserAsync(URL_POLITICA_PRIVACIDADE)
          }
          isLast
        />
      </SecaoPerfil>

      {/* AÇÃO DESTRUTIVA — sozinha, com borda vermelha (cor por style:
          classes com /NN renderizam preto no NativeWind atual). */}
      <View
        style={{ borderColor: `${colors["error-color"]}55` }}
        className="bg-card-background border rounded-xl px-4"
      >
        <MenuItem
          icone="trash-outline"
          titulo="Apagar dados do app"
          subtitulo={
            apagando
              ? "Apagando..."
              : "Remove tudo deste aparelho · não dá para desfazer"
          }
          destructive
          isLast
          onPress={handleApagarDados}
        />
      </View>

      <Text
        style={{ fontSize: moderateScale(11) }}
        className="text-desactived-text text-center"
      >
        Unify v{VERSAO_APP} · Português (Brasil) · dados só neste aparelho
      </Text>

      <SobreUnifyModal
        visivel={sobreAberto}
        onFechar={() => setSobreAberto(false)}
      />

      {/* Mesma apresentação da primeira abertura, sem a etapa de cadastro. */}
      <Modal
        visible={tourAberto}
        animationType="slide"
        onRequestClose={fecharTour}
        statusBarTranslucent
      >
        <OnboardingFluxo modo="revisao" onConcluir={fecharTour} />
      </Modal>
    </View>
  );
}

export const SuporteInformacoes = memo(SuporteInformacoesBase);
