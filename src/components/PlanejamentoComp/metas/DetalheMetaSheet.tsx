import { memo, useCallback, useEffect, useState } from "react";
import { useAnimacaoModal } from "@/hooks/useAnimacaoModal";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import { useDialogo } from "@/context/DialogoContext";
import { useMetas } from "@/context/MetasContext";
import { useTransacoes } from "@/context/TransacoesContext";
import {
  Meta,
  calcularPercentualMeta,
  metaEstaConcluida,
} from "@/database/metasQueries";
import {
  ItemHistoricoMeta,
  desvincularTransacao,
  listarHistoricoDaMeta,
} from "@/database/metaTransacoesQueries";
import { obterIconeMeta } from "@/database/iconesMeta";
import { dataIsoParaBR } from "@/utils/dateUtils";
import { useProgressoEntrada } from "@/components/common/animacoes";
import { SeloStatus, statusDaMeta } from "./CardMeta";
import { VincularTransacaoMetaModal } from "./VincularTransacaoMetaModal";

type Props = {
  /** Meta aberta (null = folha fechada). */
  meta: Meta | null;
  onFechar: () => void;
  onEditar: (meta: Meta) => void;
};

/**
 * Folha de detalhe de uma meta, que sobe de baixo ao tocar no card:
 * progresso, prazo/aporte, "Vincular transação" e o Histórico de valores
 * vinculados (listarHistoricoDaMeta — a query já existia, esperando esta
 * tela). Tocar num item do histórico oferece remover o vínculo (a
 * transação em si nunca muda).
 *
 * A meta exibida é relida do contexto pelo id, para o progresso
 * atualizar na hora depois de vincular/desvincular.
 */
function DetalheMetaSheetBase({ meta: metaAberta, onFechar, onEditar }: Props) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: alturaTela } = useWindowDimensions();
  const { confirmar } = useDialogo();
  const { metas, recarregar } = useMetas();
  const { versaoDados } = useTransacoes();

  // Mantém a última meta aberta durante a animação de saída.
  const [ultimaMeta, setUltimaMeta] = useState<Meta | null>(metaAberta);
  if (metaAberta && metaAberta !== ultimaMeta) setUltimaMeta(metaAberta);
  const meta = ultimaMeta
    ? (metas.find((m) => m.id === ultimaMeta.id) ?? ultimaMeta)
    : null;
  const visivel = metaAberta !== null;

  const [historico, setHistorico] = useState<ItemHistoricoMeta[] | null>(null);
  const [versaoHistorico, setVersaoHistorico] = useState(0);
  const [vinculando, setVinculando] = useState(false);

  const metaId = meta?.id;
  useEffect(() => {
    if (!visivel || !metaId) return;
    let ativo = true;
    listarHistoricoDaMeta(metaId)
      .then((itens) => {
        if (ativo) setHistorico(itens);
      })
      .catch((e) =>
        console.warn("[DetalheMeta] Falha ao carregar histórico:", e),
      );
    return () => {
      ativo = false;
    };
  }, [visivel, metaId, versaoHistorico, versaoDados]);

  // ---- Animação: fundo escurece + folha sobe ---------------------------
  const { montado, progresso, aoMostrar } = useAnimacaoModal(visivel, 260, 180);
  useEffect(() => {
    if (visivel) setHistorico(null);
  }, [visivel]);
  const translateY = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [alturaTela * 0.6, 0],
  });

  const percentual = meta ? calcularPercentualMeta(meta) : 0;
  const barra = useProgressoEntrada(`${visivel}:${percentual}`, 800);
  const larguraBarra = barra.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", `${percentual}%`],
  });

  const handleRemoverVinculo = useCallback(
    async (item: ItemHistoricoMeta) => {
      if (!meta) return;
      const ok = await confirmar({
        titulo: "Remover da meta?",
        mensagem: `${item.transacaoNome} · ${FormatToCurrency(Math.abs(item.valorVinculado))}\n\nSó o vínculo é removido; a transação continua igual.`,
        textoConfirmar: "Remover",
        destrutivo: true,
      });
      if (!ok) return;
      await desvincularTransacao(meta.id, item.transacaoId);
      await recarregar();
      setVersaoHistorico((v) => v + 1);
    },
    [meta, confirmar, recarregar],
  );

  if (!meta) return null;

  const icone = obterIconeMeta(meta.icone);
  const concluida = metaEstaConcluida(meta);
  const faltam = Math.max(0, meta.valorMeta - meta.progressoAtual);
  const corBarra = concluida ? colors["sucess-color"] : icone.cor;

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
          accessibilityLabel="Fechar detalhe da meta"
        />
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: "85%",
          transform: [{ translateY }],
        }}
      >
        <View
          style={{ paddingBottom: insets.bottom + 16 }}
          className="bg-card-background border border-lines-divisions rounded-t-3xl px-5 pt-3"
        >
          <View className="w-10 h-1 rounded-full bg-input-border self-center mb-4" />

          <View className="flex-row items-center gap-2.5">
            <View
              style={{ backgroundColor: `${icone.cor}22` }}
              className="w-9 h-9 rounded-full items-center justify-center"
            >
              <Ionicons name={icone.nome} color={icone.cor} size={17} />
            </View>
            <Text
              style={{ fontSize: moderateScale(16) }}
              className="text-main-text font-Inter-SemiBold flex-1"
              numberOfLines={1}
            >
              {meta.nome}
            </Text>
            <Pressable
              onPress={() => onEditar(meta)}
              hitSlop={10}
              className="flex-row items-center gap-1 active:opacity-60"
              accessibilityRole="button"
              accessibilityLabel="Editar meta"
            >
              <Ionicons
                name="pencil-outline"
                color={colors["active-icon"]}
                size={14}
              />
              <Text
                style={{ fontSize: moderateScale(12) }}
                className="text-active-icon font-Inter-Medium"
              >
                Editar
              </Text>
            </Pressable>
          </View>

          <View className="flex-row items-baseline gap-1.5 mt-4">
            <Text
              style={{ fontSize: moderateScale(24), letterSpacing: -0.5 }}
              className="text-main-text font-Inter-SemiBold"
            >
              {FormatToCurrency(meta.progressoAtual)}
            </Text>
            <Text
              style={{ fontSize: moderateScale(13) }}
              className="text-second-text"
            >
              de {FormatToCurrency(meta.valorMeta)}
            </Text>
          </View>
          <View className="h-2 bg-lines-divisions rounded-full overflow-hidden mt-2.5 mb-2">
            <Animated.View
              style={{ width: larguraBarra, backgroundColor: corBarra }}
              className="h-full rounded-full"
            />
          </View>
          <View className="flex-row justify-between items-center mb-1">
            <Text
              style={{ fontSize: moderateScale(11.5) }}
              className="text-second-text"
            >
              {concluida
                ? "Meta atingida"
                : `Faltam ${FormatToCurrency(faltam)}`}
              {meta.dataAlvo ? ` · prazo ${dataIsoParaBR(meta.dataAlvo)}` : ""}
            </Text>
            <Text
              style={{ fontSize: moderateScale(11.5) }}
              className="text-main-text font-Inter-Medium"
            >
              {percentual}%
            </Text>
          </View>
          {!concluida && (
            <View className="mt-1.5">
              <SeloStatus status={statusDaMeta(meta)} />
            </View>
          )}

          {!concluida && (
            <Pressable
              onPress={() => setVinculando(true)}
              className="bg-active-icon rounded-xl py-3.5 flex-row items-center justify-center gap-2 mt-4 active:opacity-80"
              accessibilityRole="button"
            >
              <Ionicons name="link-outline" color="#fff" size={16} />
              <Text
                style={{ fontSize: moderateScale(14) }}
                className="text-white font-Inter-SemiBold"
              >
                Vincular transação
              </Text>
            </Pressable>
          )}

          <Text
            style={{ fontSize: moderateScale(13.5) }}
            className="text-main-text font-Inter-Medium mt-5 mb-1"
          >
            Histórico
          </Text>
          <ScrollView
            style={{ maxHeight: alturaTela * 0.3 }}
            showsVerticalScrollIndicator={false}
          >
            {historico === null ? null : historico.length === 0 ? (
              <Text
                style={{ fontSize: moderateScale(12) }}
                className="text-desactived-text py-3"
              >
                Nenhuma transação vinculada ainda. Use “Vincular transação”
                quando guardar dinheiro para esta meta.
              </Text>
            ) : (
              historico.map((item) => {
                const positivo = item.valorVinculado >= 0;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => void handleRemoverVinculo(item)}
                    className="flex-row items-center py-2.5 border-t border-lines-divisions-30 active:opacity-70"
                    accessibilityRole="button"
                    accessibilityLabel={`${item.transacaoNome}, ${FormatToCurrency(item.valorVinculado)}. Toque para remover da meta.`}
                  >
                    <View className="flex-1">
                      <Text
                        style={{ fontSize: moderateScale(12.5) }}
                        className="text-main-text"
                        numberOfLines={1}
                      >
                        {item.transacaoNome}
                      </Text>
                      <Text
                        style={{ fontSize: moderateScale(10.5) }}
                        className="text-desactived-text"
                      >
                        {dataIsoParaBR(item.transacaoData)}
                      </Text>
                    </View>
                    <Text
                      style={{ fontSize: moderateScale(12.5) }}
                      className={`font-Inter-Medium ${positivo ? "text-sucess-color" : "text-error-color"}`}
                    >
                      {positivo ? "+ " : "− "}
                      {FormatToCurrency(Math.abs(item.valorVinculado))}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      </Animated.View>

      <VincularTransacaoMetaModal
        visivel={vinculando}
        meta={meta}
        onFechar={() => setVinculando(false)}
        onVinculado={() => setVersaoHistorico((v) => v + 1)}
      />
    </Modal>
  );
}

export const DetalheMetaSheet = memo(DetalheMetaSheetBase);
