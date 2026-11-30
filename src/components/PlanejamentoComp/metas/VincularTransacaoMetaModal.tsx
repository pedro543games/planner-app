import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useAnimacaoModal } from "@/hooks/useAnimacaoModal";
import {
  Animated,
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import { useDialogo } from "@/context/DialogoContext";
import {
  useTransacoes,
  Transacao,
  mapearParaTransacaoUI,
} from "@/context/TransacoesContext";
import { useMetas } from "@/context/MetasContext";
import { listarTransacoesFiltradas } from "@/database/queries";
import { Meta } from "@/database/metasQueries";
import {
  listarTransacoesVinculadas,
  vincularTransacaoAMeta,
} from "@/database/metaTransacoesQueries";
import { corTextoSobre } from "@/utils/contrasteCor";

type Props = {
  visivel: boolean;
  meta: Meta | null;
  onFechar: () => void;
  /** Depois de vincular com sucesso (o detalhe recarrega o histórico). */
  onVinculado: () => void;
};

function normalizarBusca(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

type Linha = {
  transacao: Transacao;
  nomeBusca: string;
  vinculo: "livre" | "nestaMeta" | "outraMeta";
};

/**
 * "Vincular transação" aberto A PARTIR DE UMA META — o caminho inverso
 * do VincularMetaModal (que parte da transação). Mesmas regras:
 *  - o vínculo é MANUAL e não altera a transação;
 *  - entrada soma ao progresso, saída (retirada da reserva) subtrai;
 *  - dá para vincular só parte do valor, nunca mais que |valor|;
 *  - uma transação fica em no máximo uma meta: as que já estão em outra
 *    aparecem desabilitadas.
 *
 * Passo 1: escolher a transação (busca + lista virtualizada, mais
 * recentes primeiro, entradas antes — o caso comum é "guardei dinheiro").
 * Passo 2: confirmar o valor.
 *
 * Mesmo shell do VincularTransacaoCompromissoModal (Modal + fade/scale
 * próprio), porque a raiz do conteúdo precisa ser uma FlatList.
 */
function VincularTransacaoMetaModalBase({
  visivel,
  meta,
  onFechar,
  onVinculado,
}: Props) {
  const colors = useThemeColors();
  const { avisar } = useDialogo();
  const { versaoDados } = useTransacoes();
  const { recarregar } = useMetas();

  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [vinculadas, setVinculadas] = useState<Map<string, string>>(new Map());
  const [busca, setBusca] = useState("");
  const [escolhida, setEscolhida] = useState<Transacao | null>(null);
  const [valorTexto, setValorTexto] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Só consulta o banco com o modal aberto.
  useEffect(() => {
    if (!visivel) return;
    let ativo = true;
    Promise.all([listarTransacoesFiltradas({}), listarTransacoesVinculadas()])
      .then(([linhas, mapa]) => {
        if (!ativo) return;
        setTransacoes(linhas.map(mapearParaTransacaoUI));
        setVinculadas(mapa);
      })
      .catch((e) =>
        console.warn("[VincularTransacaoMeta] Falha ao carregar:", e),
      );
    return () => {
      ativo = false;
    };
  }, [visivel, versaoDados]);

  // Reabriu: começa do passo 1, sem busca.
  useEffect(() => {
    if (!visivel) return;
    setBusca("");
    setEscolhida(null);
    setValorTexto("");
  }, [visivel]);

  // ---- Animação de entrada/saída ---------------------------------------
  const { montado, progresso, aoMostrar } = useAnimacaoModal(visivel, 200, 150);
  const escala = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  // ---- Lista ------------------------------------------------------------
  const listaCompleta = useMemo<Linha[]>(() => {
    if (!visivel || !meta) return [];
    // listarTransacoesFiltradas já vem da mais recente para a mais
    // antiga; só passamos as entradas para a frente (sort estável).
    return transacoes
      .map((t): Linha => {
        const metaDoVinculo = vinculadas.get(t.id);
        return {
          transacao: t,
          nomeBusca: normalizarBusca(t.nome),
          vinculo: !metaDoVinculo
            ? "livre"
            : metaDoVinculo === meta.id
              ? "nestaMeta"
              : "outraMeta",
        };
      })
      .sort((a, b) =>
        a.transacao.tipo === b.transacao.tipo
          ? 0
          : a.transacao.tipo === "entrada"
            ? -1
            : 1,
      );
  }, [visivel, meta, transacoes, vinculadas]);

  const listaVisivel = useMemo(() => {
    const termo = normalizarBusca(busca.trim());
    return termo
      ? listaCompleta.filter((l) => l.nomeBusca.includes(termo))
      : listaCompleta;
  }, [listaCompleta, busca]);

  const handleEscolher = useCallback((linha: Linha) => {
    if (linha.vinculo !== "livre") return;
    setEscolhida(linha.transacao);
    setValorTexto(String(Math.round(Math.abs(linha.transacao.valor) * 100)));
  }, []);

  // ---- Passo 2: valor ---------------------------------------------------
  const valorNumerico = valorTexto ? parseInt(valorTexto, 10) / 100 : 0;
  const valorMaximo = escolhida ? Math.abs(escolhida.valor) : 0;
  const valorValido = valorNumerico > 0 && valorNumerico <= valorMaximo;

  const handleConfirmar = useCallback(async () => {
    if (!meta || !escolhida || !valorValido || salvando) return;
    setSalvando(true);
    try {
      const sinal = escolhida.tipo === "entrada" ? 1 : -1;
      await vincularTransacaoAMeta(
        meta.id,
        escolhida.id,
        valorNumerico * sinal,
      );
      await recarregar();
      onVinculado();
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível vincular",
        mensagem:
          "Ocorreu um erro ao vincular a transação à meta. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    meta,
    escolhida,
    valorValido,
    salvando,
    valorNumerico,
    recarregar,
    onVinculado,
    onFechar,
    avisar,
  ]);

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
      <View className="flex-1 items-center justify-center px-5">
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            opacity: progresso,
            backgroundColor: "rgba(0,0,0,0.6)",
          }}
        >
          <Pressable
            style={{ flex: 1 }}
            onPress={salvando ? undefined : onFechar}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
          />
        </Animated.View>

        <Animated.View
          style={{
            opacity: progresso,
            transform: [{ scale: escala }],
            width: "100%",
            maxWidth: 400,
            maxHeight: "85%",
          }}
        >
          <View className="bg-card-background border border-lines-divisions rounded-2xl overflow-hidden">
            <View className="p-5 pb-3">
              <View className="flex-row justify-between items-start mb-3">
                <View className="flex-1 pr-2">
                  <Text
                    style={{ fontSize: moderateScale(17) }}
                    className="text-main-text font-Inter-SemiBold"
                  >
                    {escolhida
                      ? "Quanto vai para a meta?"
                      : "Vincular transação"}
                  </Text>
                  {meta && (
                    <Text
                      style={{ fontSize: moderateScale(12) }}
                      className="text-second-text mt-1"
                      numberOfLines={1}
                    >
                      Meta: {meta.nome}
                    </Text>
                  )}
                </View>
                <Pressable
                  onPress={onFechar}
                  disabled={salvando}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Fechar"
                >
                  <Ionicons
                    name="close"
                    color={colors["second-text"]}
                    size={22}
                  />
                </Pressable>
              </View>

              {!escolhida && (
                <View className="flex-row items-center gap-2 bg-input-background border border-input-border rounded-xl px-3 py-2">
                  <Ionicons
                    name="search-outline"
                    color={colors["second-text"]}
                    size={16}
                  />
                  <TextInput
                    value={busca}
                    onChangeText={setBusca}
                    placeholder="Buscar por nome"
                    placeholderTextColor={colors["desactived-text"]}
                    returnKeyType="search"
                    style={{
                      flex: 1,
                      color: colors["main-text"],
                      fontSize: moderateScale(13),
                      padding: 0,
                    }}
                    className="font-Inter-Regular"
                    accessibilityLabel="Buscar transação por nome"
                  />
                  {busca.length > 0 && (
                    <Pressable
                      onPress={() => setBusca("")}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Limpar busca"
                    >
                      <Ionicons
                        name="close-circle"
                        color={colors["second-text"]}
                        size={16}
                      />
                    </Pressable>
                  )}
                </View>
              )}
            </View>

            {escolhida ? (
              <View className="px-5 pb-5">
                <View className="flex-row items-center gap-3 bg-input-background border border-lines-divisions rounded-xl p-3 mb-4">
                  <View
                    style={{ backgroundColor: escolhida.banco.cor }}
                    className="w-9 h-9 rounded-full items-center justify-center"
                  >
                    <Text
                      style={{
                        fontSize: 9,
                        color: corTextoSobre(escolhida.banco.cor),
                      }}
                      className="font-Inter-Bold"
                    >
                      {escolhida.banco.sigla}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text
                      style={{ fontSize: moderateScale(13) }}
                      className="text-main-text font-Inter-Medium"
                      numberOfLines={1}
                    >
                      {escolhida.nome}
                    </Text>
                    <Text
                      style={{ fontSize: moderateScale(10.5) }}
                      className="text-desactived-text"
                    >
                      {escolhida.data} · {FormatToCurrency(escolhida.valor)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setEscolhida(null)}
                    disabled={salvando}
                    hitSlop={8}
                    accessibilityRole="button"
                  >
                    <Text
                      style={{ fontSize: moderateScale(12) }}
                      className="text-active-icon font-Inter-Medium"
                    >
                      Trocar
                    </Text>
                  </Pressable>
                </View>

                <Text
                  style={{ fontSize: moderateScale(11) }}
                  className="text-second-text mb-1.5"
                >
                  Valor vinculado (até {FormatToCurrency(valorMaximo)})
                </Text>
                <TextInput
                  value={valorNumerico.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                  onChangeText={(t) => setValorTexto(t.replace(/[^0-9]/g, ""))}
                  keyboardType="number-pad"
                  editable={!salvando}
                  style={{
                    color: colors["main-text"],
                    fontSize: moderateScale(18),
                  }}
                  className="bg-input-background border border-input-border rounded-xl px-3.5 py-3 font-Inter-SemiBold"
                  accessibilityLabel="Valor vinculado à meta"
                />
                <Text
                  style={{ fontSize: moderateScale(11) }}
                  className={`mt-1.5 ${valorNumerico > valorMaximo ? "text-error-color" : "text-desactived-text"}`}
                >
                  {valorNumerico > valorMaximo
                    ? "Não pode passar do valor da transação."
                    : escolhida.tipo === "saida"
                      ? "É uma saída: vai REDUZIR o progresso da meta (retirada)."
                      : "Soma ao progresso da meta. A transação não é alterada."}
                </Text>

                <Pressable
                  onPress={handleConfirmar}
                  disabled={!valorValido || salvando}
                  style={{ opacity: !valorValido || salvando ? 0.45 : 1 }}
                  className="bg-active-icon rounded-xl py-3.5 items-center mt-5 active:opacity-80"
                  accessibilityRole="button"
                >
                  <Text
                    style={{ fontSize: moderateScale(14) }}
                    className="text-white font-Inter-SemiBold"
                  >
                    {salvando ? "Vinculando…" : "Vincular"}
                  </Text>
                </Pressable>
              </View>
            ) : listaVisivel.length === 0 ? (
              <View className="items-center px-5 pb-8 pt-2">
                <Ionicons
                  name="receipt-outline"
                  color={colors["desactived-text"]}
                  size={26}
                />
                <Text
                  style={{ fontSize: moderateScale(12) }}
                  className="text-desactived-text text-center mt-2"
                >
                  {listaCompleta.length === 0
                    ? "Nenhuma transação ainda. Importe ou registre a transação de quando você guardou o dinheiro."
                    : "Nenhuma transação encontrada para essa busca."}
                </Text>
              </View>
            ) : (
              <FlatList
                data={listaVisivel}
                keyExtractor={(l) => l.transacao.id}
                renderItem={({ item }) => (
                  <LinhaTransacao linha={item} onEscolher={handleEscolher} />
                )}
                ItemSeparatorComponent={Separador}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingBottom: 20,
                  paddingTop: 4,
                }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                initialNumToRender={12}
                maxToRenderPerBatch={12}
                windowSize={7}
                removeClippedSubviews
              />
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const LinhaTransacao = memo(function LinhaTransacao({
  linha,
  onEscolher,
}: {
  linha: Linha;
  onEscolher: (l: Linha) => void;
}) {
  const colors = useThemeColors();
  const { transacao, vinculo } = linha;
  const bloqueada = vinculo !== "livre";
  const entrada = transacao.tipo === "entrada";
  return (
    <Pressable
      onPress={() => onEscolher(linha)}
      disabled={bloqueada}
      style={{ opacity: bloqueada ? 0.45 : 1 }}
      className="flex-row items-center gap-3 border border-lines-divisions bg-input-background rounded-xl p-3 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${transacao.nome}, ${FormatToCurrency(transacao.valor)}, ${transacao.data}${
        vinculo === "outraMeta"
          ? ", já está em outra meta"
          : vinculo === "nestaMeta"
            ? ", já está nesta meta"
            : ""
      }`}
    >
      <View
        style={{ backgroundColor: transacao.banco.cor }}
        className="w-9 h-9 rounded-full items-center justify-center"
      >
        <Text
          style={{ fontSize: 9, color: corTextoSobre(transacao.banco.cor) }}
          className="font-Inter-Bold"
        >
          {transacao.banco.sigla}
        </Text>
      </View>
      <View className="flex-1">
        <Text
          style={{ fontSize: moderateScale(13) }}
          className="text-main-text font-Inter-Medium"
          numberOfLines={1}
        >
          {transacao.nome}
        </Text>
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className="text-desactived-text"
          numberOfLines={1}
        >
          {transacao.data}
          {vinculo === "outraMeta"
            ? " · já está em outra meta"
            : vinculo === "nestaMeta"
              ? " · já está nesta meta"
              : ""}
        </Text>
      </View>
      <Text
        style={{
          fontSize: moderateScale(13),
          color: entrada ? colors["sucess-color"] : colors["main-text"],
        }}
        className="font-Inter-SemiBold"
        numberOfLines={1}
      >
        {entrada ? "+ " : "− "}
        {FormatToCurrency(Math.abs(transacao.valor))}
      </Text>
    </Pressable>
  );
});

function Separador() {
  return <View style={{ height: 8 }} />;
}

export const VincularTransacaoMetaModal = memo(VincularTransacaoMetaModalBase);
