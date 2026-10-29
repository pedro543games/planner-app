import { memo, useCallback, useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { useContas } from "@/context/ContasContext";
import { useDialogo } from "@/context/DialogoContext";
import { SeloConta } from "@/components/ContasComp/SeletorConta";
import { obterTransferencia, PernasTransferencia } from "@/database/contasQueries";

type PropsInfo = {
  transferenciaId: string;
  desabilitado: boolean;
  // Chamado depois de desfazer — o modal fecha (a transação mudou de natureza).
  onDesfeita: () => void;
};

/**
 * Cabeçalho do modal de edição quando a transação é uma perna de
 * transferência: mostra "Conta A -> Conta B" e oferece desfazer o
 * vínculo (as duas linhas voltam a ser entrada/saída comuns).
 *
 * Transferências não são mais criadas pelo app (removidas na v0.7.0
 * antes da publicação — causavam lançamentos duplicados). Este bloco
 * fica só para quem já tem transferências salvas da versão de teste:
 * dá para ver, editar, excluir as duas pontas ou desfazer o vínculo.
 */
function InfoTransferenciaBase({ transferenciaId, desabilitado, onDesfeita }: PropsInfo) {
  const colors = useThemeColors();
  const { obterConta, desfazerTransferencia } = useContas();
  const { confirmar } = useDialogo();
  const [pernas, setPernas] = useState<PernasTransferencia | null>(null);

  useEffect(() => {
    let ativo = true;
    obterTransferencia(transferenciaId)
      .then((p) => {
        if (ativo) setPernas(p);
      })
      .catch((e) => console.warn("[InfoTransferencia] Falha ao carregar:", e));
    return () => {
      ativo = false;
    };
  }, [transferenciaId]);

  const origem = pernas?.saida ? obterConta(pernas.saida.bancoId) : undefined;
  const destino = pernas?.entrada ? obterConta(pernas.entrada.bancoId) : undefined;

  const desfazer = useCallback(async () => {
    const ok = await confirmar({
      titulo: "Desfazer transferência?",
      mensagem:
        "As duas transações continuam existindo, mas voltam a contar como entrada e saída comuns (em receitas, despesas e orçamento).",
      textoConfirmar: "Desfazer",
    });
    if (!ok) return;
    await desfazerTransferencia(transferenciaId);
    onDesfeita();
  }, [confirmar, desfazerTransferencia, transferenciaId, onDesfeita]);

  return (
    <View
      style={{ backgroundColor: `${colors["active-icon"]}14`, borderColor: `${colors["active-icon"]}55` }}
      className="border rounded-xl p-3 mb-4"
    >
      <View className="flex-row items-center gap-2 mb-2">
        <Ionicons name="swap-horizontal" size={14} color={colors["active-icon"]} />
        <Text style={{ fontSize: moderateScale(12), color: colors["active-icon"] }} className="font-Inter-Medium">
          Transferência entre suas contas
        </Text>
      </View>
      <View className="flex-row items-center gap-2">
        {origem && <SeloConta sigla={origem.sigla} cor={origem.cor} tamanho={22} />}
        <Text style={{ fontSize: moderateScale(12), color: colors["main-text"] }} className="flex-shrink" numberOfLines={1}>
          {origem?.nome ?? "?"}
        </Text>
        <Ionicons name="arrow-forward" size={14} color={colors["second-text"]} />
        {destino && <SeloConta sigla={destino.sigla} cor={destino.cor} tamanho={22} />}
        <Text style={{ fontSize: moderateScale(12), color: colors["main-text"] }} className="flex-shrink" numberOfLines={1}>
          {destino?.nome ?? "?"}
        </Text>
      </View>
      <Text style={{ fontSize: moderateScale(10), color: colors["second-text"] }} className="mt-2">
        Valor e data editados aqui valem para as duas pontas. Não entra em receitas, despesas nem orçamento.
      </Text>
      <Pressable onPress={desfazer} disabled={desabilitado} hitSlop={6} className="mt-2 self-start">
        <Text style={{ fontSize: moderateScale(11), color: colors["active-icon"] }} className="font-Inter-Medium">
          Não é transferência? Desfazer
        </Text>
      </Pressable>
    </View>
  );
}

export const InfoTransferencia = memo(InfoTransferenciaBase);
