import { memo, useCallback, useState } from "react";
import { MenuItem } from "./MenuItem";
import { SecaoPerfil } from "./SecaoPerfil";
import {
  verificarDisponibilidadeBloqueio,
  autenticar,
} from "@/utils/autenticacaoLocal";
import { usePerfil } from "@/context/PerfilContext";
import { useCompromissos } from "@/context/CompromissosContext";
import { useLembretes } from "@/context/LembretesContext";
import { useNotificacoes } from "@/context/NotificacoesContext";
import { useDialogo } from "@/context/DialogoContext";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useCategorias } from "@/context/CategoriasContext";

/**
 * Grupo "Geral" do Perfil: categorias, notificações e bloqueio. (O tema
 * saiu daqui para o seletor da seção Aparência; "Idioma" virou rodapé.)
 */
function PreferenciasBase() {
  const { navigate } = useNavegacaoAcoes();
  const { personalizadas } = useCategorias();
  const qtdCategorias = personalizadas.filter((c) => !c.arquivada).length;

  const { perfil, carregando, atualizarPerfil } = usePerfil();
  const { ressincronizarNotificacoes: ressincronizarCompromissos } =
    useCompromissos();
  const { ressincronizarNotificacoes: ressincronizarLembretes } =
    useLembretes();
  const { recarregar: recarregarHistoricoNotificacoes } = useNotificacoes();
  const { avisar } = useDialogo();

  // true enquanto o toggle está aplicando a mudança (cancelar/reagendar
  // todas as notificações pode levar um instante). Bloqueia toques
  // repetidos e mostra o estado no subtítulo.
  const [aplicando, setAplicando] = useState(false);

  const notificacoesAtivas = perfil.notificacoesAtivas;

  // Ligar o bloqueio exige que o aparelho tenha alguma trava (biometria
  // ou PIN) e uma autenticação na hora — confirma que o usuário consegue
  // desbloquear antes de prender o app. Desligar também pede, para
  // ninguém com o celular desbloqueado na mão tirar a proteção.
  const [aplicandoBloqueio, setAplicandoBloqueio] = useState(false);
  const handleToggleBloqueio = useCallback(
    async (novoValor: boolean) => {
      if (aplicandoBloqueio || carregando) return;
      setAplicandoBloqueio(true);
      try {
        if (novoValor) {
          const disp = await verificarDisponibilidadeBloqueio();
          if (!disp.disponivel) {
            await avisar({
              titulo: "Bloqueio indisponível",
              mensagem: disp.motivo,
            });
            return;
          }
        }
        const ok = await autenticar(
          novoValor
            ? "Confirme para ativar o bloqueio"
            : "Confirme para desativar o bloqueio",
        );
        if (!ok) return;
        await atualizarPerfil({ bloqueioAtivo: novoValor });
      } finally {
        setAplicandoBloqueio(false);
      }
    },
    [aplicandoBloqueio, carregando, atualizarPerfil, avisar],
  );

  const handleToggleNotificacoes = useCallback(
    async (novoValor: boolean) => {
      if (aplicando || carregando) return;
      setAplicando(true);
      try {
        // 1) Persiste a preferência ANTES de reagendar — assim
        //    agendarNotificacao*, que relê essa flag do banco, já vê o
        //    novo valor ao ser chamado pela ressincronização.
        await atualizarPerfil({ notificacoesAtivas: novoValor });

        // 2) Aplica em massa: liga -> reagenda pendentes futuros;
        //    desliga -> cancela tudo que estava agendado.
        await Promise.all([
          ressincronizarCompromissos(novoValor),
          ressincronizarLembretes(novoValor),
        ]);

        // 3) O histórico pode ter ganhado/perdido linhas agendadas.
        await recarregarHistoricoNotificacoes();
      } catch (e) {
        console.error("[Preferencias] Falha ao alternar notificações:", e);
        // Reverte a preferência se algo falhou no meio.
        await atualizarPerfil({ notificacoesAtivas: !novoValor }).catch(
          () => {},
        );
        await avisar({
          titulo: "Não foi possível alterar",
          mensagem:
            "Ocorreu um erro ao ajustar as notificações. Tente novamente.",
        });
      } finally {
        setAplicando(false);
      }
    },
    [
      aplicando,
      carregando,
      atualizarPerfil,
      ressincronizarCompromissos,
      ressincronizarLembretes,
      recarregarHistoricoNotificacoes,
      avisar,
    ],
  );

  return (
    <SecaoPerfil titulo="Geral">
      <MenuItem
        icone="pricetags-outline"
        titulo="Categorias"
        subtitulo={
          qtdCategorias > 0
            ? `${qtdCategorias} personalizada${qtdCategorias === 1 ? "" : "s"}`
            : "Crie categorias do seu jeito"
        }
        onPress={() => navigate("categorias")}
      />
      <MenuItem
        icone="notifications-outline"
        titulo="Notificações"
        subtitulo={
          aplicando
            ? "Aplicando..."
            : notificacoesAtivas
              ? "Lembretes e avisos de vencimento"
              : "Você não receberá lembretes nem avisos"
        }
        toggleValue={notificacoesAtivas}
        onToggleChange={handleToggleNotificacoes}
      />
      <MenuItem
        icone="finger-print-outline"
        titulo="Bloqueio do app"
        subtitulo={
          aplicandoBloqueio
            ? "Aguardando confirmação..."
            : perfil.bloqueioAtivo
              ? "Pede biometria ou senha ao abrir"
              : "Proteja seus dados com biometria ou senha"
        }
        toggleValue={perfil.bloqueioAtivo}
        onToggleChange={handleToggleBloqueio}
        isLast
      />
    </SecaoPerfil>
  );
}

export const Preferencias = memo(PreferenciasBase);
