import { memo, useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { useEstadoInicial } from "@/hooks/useEstadoInicial";
import { useMetas } from "@/context/MetasContext";
import { useCompromissos } from "@/context/CompromissosContext";
import { usePerfil } from "@/context/PerfilContext";
import { useNovaTransacao } from "@/context/NovaTransacaoContext";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useDialogo } from "@/context/DialogoContext";
import { useResetApp } from "@/context/ResetAppContext";
import { apagarDadosExemplo } from "@/database/dadosExemplo";
import {
  dispensarPrimeirosPassos,
  primeirosPassosDispensado,
} from "@/utils/primeirosPassosFlag";

/**
 * Aviso no topo da Início enquanto há DADOS DE EXEMPLO ("Só olhar
 * primeiro" nos passos iniciais), com o botão que apaga só eles.
 */
export const AvisoExemplos = memo(function AvisoExemplos() {
  const colors = useThemeColors();
  const estado = useEstadoInicial();
  const { confirmar, avisar } = useDialogo();
  const { remontarDados } = useResetApp();
  const [apagando, setApagando] = useState(false);

  const handleApagar = useCallback(async () => {
    const ok = await confirmar({
      titulo: "Apagar os exemplos",
      mensagem:
        "Os dados de exemplo saem do app. O que você lançou ou importou fica como está.",
      textoConfirmar: "Apagar exemplos",
      destrutivo: true,
    });
    if (!ok) return;
    setApagando(true);
    try {
      await apagarDadosExemplo();
      // Contextos (transações, contas, metas, contas a pagar) releem tudo.
      remontarDados();
    } catch {
      await avisar({
        titulo: "Não foi possível apagar",
        mensagem: "Tente novamente.",
      });
    } finally {
      setApagando(false);
    }
  }, [confirmar, avisar, remontarDados]);

  if (!estado?.temExemplos) return null;

  const cor = "#378ADD";
  return (
    <View
      style={{ backgroundColor: `${cor}14`, borderColor: `${cor}55` }}
      className="border rounded-xl p-3.5 flex-row items-center gap-3"
    >
      <Ionicons name="eye-outline" size={20} color={cor} />
      <View className="flex-1">
        <Text
          style={{ fontSize: moderateScale(13) }}
          className="text-main-text font-Inter-Medium"
        >
          Você está vendo dados de exemplo
        </Text>
        <Text
          style={{ fontSize: moderateScale(11) }}
          className="text-second-text"
        >
          Explore à vontade. Quando quiser começar de verdade, apague.
        </Text>
      </View>
      <Pressable
        onPress={() => void handleApagar()}
        disabled={apagando}
        style={{ backgroundColor: colors["active-icon"] }}
        className="rounded-lg px-3 py-2 active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel="Apagar dados de exemplo"
      >
        <Text
          style={{ fontSize: moderateScale(11.5) }}
          className="text-white font-Inter-SemiBold"
        >
          {apagando ? "Apagando..." : "Apagar"}
        </Text>
      </Pressable>
    </View>
  );
});

type Tarefa = {
  chave: string;
  titulo: string;
  feita: boolean;
  onPress: () => void;
};

/**
 * "Primeiros passos": lista curta de tarefas que ensina o app USANDO
 * (no lugar dos 7 slides de explicação). Cada tarefa abre o lugar certo
 * e se marca sozinha pelos próprios dados. Some quando tudo estiver
 * feito ou se a pessoa dispensar.
 *
 * Sem nenhuma transação real (nem exemplos), o topo vira o "comece por
 * aqui" da tela vazia: importar extrato ou lançar a primeira transação.
 */
export const PrimeirosPassos = memo(function PrimeirosPassos() {
  const colors = useThemeColors();
  const estado = useEstadoInicial();
  const { metas } = useMetas();
  const { compromissos } = useCompromissos();
  const { perfil } = usePerfil();
  const {
    abrir: abrirNovaTransacao,
    abrirNovaMeta,
    abrirNovaContaAPagar,
  } = useNovaTransacao();
  const { navigate } = useNavegacaoAcoes();
  const [dispensado, setDispensado] = useState(primeirosPassosDispensado);

  if (!estado || dispensado) return null;

  const semDados = estado.transacoesReais === 0 && !estado.temExemplos;

  const tarefas: Tarefa[] = [
    {
      chave: "transacoes",
      titulo: "Lançar ou importar transações",
      feita: estado.transacoesReais > 0,
      onPress: abrirNovaTransacao,
    },
    {
      chave: "limite",
      titulo: "Definir um limite de gasto",
      feita: estado.temLimite,
      onPress: () => navigate("planejamento", { planejamentoTab: "Orçamento" }),
    },
    {
      chave: "meta",
      titulo: "Criar uma meta",
      feita: metas.length > 0,
      onPress: abrirNovaMeta,
    },
    {
      chave: "conta",
      titulo: "Cadastrar uma conta a pagar",
      feita: compromissos.length > 0,
      onPress: abrirNovaContaAPagar,
    },
    {
      chave: "backup",
      titulo: "Fazer um backup",
      feita: !!perfil.ultimoBackupEm,
      onPress: () => navigate("user"),
    },
  ];
  const feitas = tarefas.filter((t) => t.feita).length;
  if (feitas === tarefas.length) return null;

  const handleDispensar = () => {
    dispensarPrimeirosPassos();
    setDispensado(true);
  };

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <View className="flex-row items-center justify-between">
        <Text
          style={{ fontSize: moderateScale(15) }}
          className="text-main-text font-Inter-Medium"
        >
          Primeiros passos
        </Text>
        <View className="flex-row items-center gap-3">
          <Text
            style={{ fontSize: moderateScale(11.5) }}
            className="text-second-text"
          >
            {feitas} de {tarefas.length}
          </Text>
          <Pressable
            onPress={handleDispensar}
            hitSlop={10}
            className="active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel="Dispensar primeiros passos"
          >
            <Ionicons name="close" size={18} color={colors["second-text"]} />
          </Pressable>
        </View>
      </View>
      <View
        style={{ backgroundColor: colors["lines-divisions"] }}
        className="h-1.5 rounded-full mt-2 mb-2 overflow-hidden"
      >
        <View
          style={{
            width: `${(feitas / tarefas.length) * 100}%`,
            backgroundColor: colors["active-icon"],
          }}
          className="h-1.5 rounded-full"
        />
      </View>

      {/* TELA VAZIA: os dois jeitos de começar, grandes */}
      {semDados && (
        <View className="flex-row gap-2 mt-1 mb-2">
          <Pressable
            onPress={() => navigate("importarExtrato")}
            style={{
              backgroundColor: `${colors["sucess-color"]}1A`,
              borderColor: `${colors["sucess-color"]}55`,
            }}
            className="flex-1 border rounded-xl p-3 active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Importar extrato"
          >
            <Ionicons
              name="document-attach-outline"
              size={20}
              color={colors["sucess-color"]}
            />
            <Text
              style={{ fontSize: moderateScale(12.5) }}
              className="text-main-text font-Inter-Medium mt-1.5"
            >
              Importar extrato
            </Text>
            <Text
              style={{ fontSize: moderateScale(10.5) }}
              className="text-second-text"
            >
              Traz vários de uma vez
            </Text>
          </Pressable>
          <Pressable
            onPress={abrirNovaTransacao}
            style={{
              backgroundColor: `${colors["active-icon"]}1A`,
              borderColor: `${colors["active-icon"]}55`,
            }}
            className="flex-1 border rounded-xl p-3 active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Lançar transação"
          >
            <Ionicons
              name="create-outline"
              size={20}
              color={colors["active-icon"]}
            />
            <Text
              style={{ fontSize: moderateScale(12.5) }}
              className="text-main-text font-Inter-Medium mt-1.5"
            >
              Lançar na mão
            </Text>
            <Text
              style={{ fontSize: moderateScale(10.5) }}
              className="text-second-text"
            >
              Comece pelo de hoje
            </Text>
          </Pressable>
        </View>
      )}

      {tarefas.map((t) => (
        <Pressable
          key={t.chave}
          onPress={t.feita ? undefined : t.onPress}
          disabled={t.feita}
          className="flex-row items-center gap-2.5 py-2 active:opacity-60"
          accessibilityRole="button"
          accessibilityState={{ checked: t.feita }}
          accessibilityLabel={`${t.titulo}${t.feita ? ", feito" : ""}`}
        >
          <View
            style={
              t.feita
                ? {
                    backgroundColor: colors["sucess-color"],
                    borderColor: colors["sucess-color"],
                  }
                : { borderColor: colors["input-border"] }
            }
            className="w-5 h-5 rounded-full border-2 items-center justify-center"
          >
            {t.feita && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
          </View>
          <Text
            style={{
              fontSize: moderateScale(13),
              ...(t.feita
                ? {
                    color: colors["desactived-text"],
                    textDecorationLine: "line-through" as const,
                  }
                : null),
            }}
            className={t.feita ? "flex-1" : "text-main-text flex-1"}
          >
            {t.titulo}
          </Text>
          {!t.feita && (
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors["active-icon"]}
            />
          )}
        </Pressable>
      ))}
    </View>
  );
});
