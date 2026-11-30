import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable, Animated } from "react-native";
import { memo, useCallback, useMemo, useState } from "react";
import { useMetas } from "@/context/MetasContext";
import {
  Meta,
  CamposMeta,
  calcularPercentualMeta,
  metaEstaConcluida,
  calcularAporteSugerido,
} from "@/database/metasQueries";
import { EditarMetaModal } from "@/components/PlanejamentoComp/EditarMetaModal";
import { MetasSkeleton } from "@/components/common/MetasSkeleton";
import {
  ValorAnimado,
  useProgressoEntrada,
} from "@/components/common/animacoes";
import { CardMeta } from "@/components/PlanejamentoComp/metas/CardMeta";
import { DetalheMetaSheet } from "@/components/PlanejamentoComp/metas/DetalheMetaSheet";

type Filtro = "andamento" | "concluidas";

/**
 * Aba "Metas" do Planejamento.
 *
 *  1. Resumo: total guardado nas metas EM ANDAMENTO (antes misturava as
 *     concluídas no "guardado" mas não no "total de metas") + quanto
 *     guardar por mês para bater todos os prazos.
 *  2. Filtro Em andamento / Concluídas (substitui a navegação para a
 *     tela separada "Metas concluídas").
 *  3. Cards: tocar abre o detalhe; segurar edita.
 *  4. Detalhe (DetalheMetaSheet): progresso, vincular transação, histórico.
 */
function MinhasMetasBase() {
  const colors = useThemeColors();
  const { metas, carregando, adicionarMeta, editarMeta, removerMeta } =
    useMetas();

  const [filtro, setFiltro] = useState<Filtro>("andamento");
  const [metaAberta, setMetaAberta] = useState<Meta | null>(null);
  const [modalEdicao, setModalEdicao] = useState<{
    aberto: boolean;
    editando: Meta | null;
  }>({ aberto: false, editando: null });

  const emAndamento = useMemo(
    () =>
      metas
        .filter((m) => !metaEstaConcluida(m))
        .sort((a, b) => calcularPercentualMeta(b) - calcularPercentualMeta(a)),
    [metas],
  );
  const concluidas = useMemo(() => metas.filter(metaEstaConcluida), [metas]);

  const guardado = emAndamento.reduce((acc, m) => acc + m.progressoAtual, 0);
  const objetivo = emAndamento.reduce((acc, m) => acc + m.valorMeta, 0);
  const percentualGeral =
    objetivo > 0 ? Math.min(100, Math.round((guardado / objetivo) * 100)) : 0;
  // Soma do aporte mensal das metas com prazo em dia.
  const aportes = emAndamento.map((m) => calcularAporteSugerido(m));
  const porMesTotal = aportes.reduce(
    (acc, a) => acc + (a?.tipo === "noPrazo" ? a.porMes : 0),
    0,
  );
  const prazosVencidos = aportes.filter(
    (a) => a?.tipo === "prazoVencido",
  ).length;

  const barra = useProgressoEntrada(percentualGeral, 900);
  const larguraBarra = barra.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", `${percentualGeral}%`],
  });

  const abrirNova = useCallback(
    () => setModalEdicao({ aberto: true, editando: null }),
    [],
  );
  const abrirEdicao = useCallback((meta: Meta) => {
    // Vindo do detalhe: fecha a folha antes de abrir o formulário.
    setMetaAberta(null);
    setModalEdicao({ aberto: true, editando: meta });
  }, []);

  const handleSalvar = useCallback(
    async (id: string | null, campos: CamposMeta) => {
      if (id) await editarMeta(id, campos);
      else await adicionarMeta(campos);
    },
    [adicionarMeta, editarMeta],
  );

  if (carregando) return <MetasSkeleton />;

  const lista = filtro === "andamento" ? emAndamento : concluidas;

  return (
    <View className="flex-col gap-4">
      {/* 1. RESUMO */}
      <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
        <Text
          style={{ fontSize: moderateScale(12) }}
          className="text-second-text"
        >
          Guardado nas metas
        </Text>
        <View className="flex-row items-end justify-between mt-0.5">
          <ValorAnimado
            valor={guardado}
            formatar={FormatToCurrency}
            style={{ fontSize: moderateScale(25), letterSpacing: -0.5 }}
            className="text-main-text font-Inter-SemiBold flex-shrink"
            numberOfLines={1}
          />
          {objetivo > 0 && (
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-second-text mb-1 ml-2"
            >
              de {FormatToCurrency(objetivo)} · {percentualGeral}%
            </Text>
          )}
        </View>
        <View className="h-2 bg-lines-divisions rounded-full overflow-hidden mt-2.5">
          <Animated.View
            style={{ width: larguraBarra }}
            className="h-full rounded-full bg-active-icon"
          />
        </View>

        {emAndamento.length > 0 && (
          <View className="flex-row items-center gap-2 mt-3">
            <Ionicons
              name={
                porMesTotal > 0
                  ? "calendar-outline"
                  : "information-circle-outline"
              }
              color={
                porMesTotal > 0 ? colors["sucess-color"] : colors["second-text"]
              }
              size={15}
            />
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-main-text flex-1"
            >
              {porMesTotal > 0 ? (
                <>
                  Guarde{" "}
                  <Text className="text-sucess-color font-Inter-SemiBold">
                    {FormatToCurrency(porMesTotal)}/mês
                  </Text>{" "}
                  para bater os prazos
                </>
              ) : (
                <Text className="text-second-text">
                  Defina um prazo nas metas para ver quanto guardar por mês.
                </Text>
              )}
            </Text>
          </View>
        )}
        {prazosVencidos > 0 && (
          <View className="flex-row items-center gap-2 mt-1.5">
            <Ionicons
              name="alert-circle-outline"
              color={colors["warn-color"]}
              size={15}
            />
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-warn-color flex-1"
            >
              {prazosVencidos === 1
                ? "1 meta com prazo vencido"
                : `${prazosVencidos} metas com prazo vencido`}
            </Text>
          </View>
        )}
      </View>

      {/* 2. FILTRO */}
      <View className="flex-row gap-2">
        <ChipFiltro
          texto={`Em andamento · ${emAndamento.length}`}
          ativo={filtro === "andamento"}
          onPress={() => setFiltro("andamento")}
        />
        <ChipFiltro
          texto={`Concluídas · ${concluidas.length}`}
          ativo={filtro === "concluidas"}
          onPress={() => setFiltro("concluidas")}
        />
      </View>

      {/* 3. CARDS */}
      {lista.length === 0 ? (
        <View className="bg-card-background border border-lines-divisions rounded-xl items-center py-10 px-6">
          <Ionicons
            name={filtro === "andamento" ? "flag-outline" : "trophy-outline"}
            color={colors["desactived-text"]}
            size={28}
          />
          <Text
            style={{ fontSize: moderateScale(13) }}
            className="text-desactived-text text-center mt-2"
          >
            {filtro === "andamento"
              ? "Nenhuma meta em andamento. Crie uma abaixo para começar."
              : "Nenhuma meta concluída ainda. Elas aparecem aqui quando o valor guardado chega ao objetivo."}
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {lista.map((meta) => (
            <CardMeta
              key={meta.id}
              meta={meta}
              onAbrir={setMetaAberta}
              onEditar={abrirEdicao}
            />
          ))}
        </View>
      )}

      {/* NOVA META */}
      <Pressable
        onPress={abrirNova}
        className="border border-dashed border-input-border rounded-xl p-4 flex-row items-center gap-3 active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel="Criar nova meta"
      >
        <View className="w-10 h-10 rounded-full bg-input-background items-center justify-center">
          <Ionicons name="add" color={colors["active-icon"]} size={20} />
        </View>
        <View className="flex-1">
          <Text
            style={{ fontSize: moderateScale(14) }}
            className="text-active-icon font-Inter-Medium"
          >
            Nova meta
          </Text>
          <Text
            style={{ fontSize: moderateScale(11) }}
            className="text-desactived-text"
          >
            Defina um objetivo e um prazo, e o Unify calcula quanto guardar.
          </Text>
        </View>
      </Pressable>

      <DetalheMetaSheet
        meta={metaAberta}
        onFechar={() => setMetaAberta(null)}
        onEditar={abrirEdicao}
      />

      <EditarMetaModal
        visivel={modalEdicao.aberto}
        metaEditando={modalEdicao.editando}
        onFechar={() => setModalEdicao({ aberto: false, editando: null })}
        onSalvar={handleSalvar}
        onExcluir={removerMeta}
      />
    </View>
  );
}

const ChipFiltro = memo(function ChipFiltro({
  texto,
  ativo,
  onPress,
}: {
  texto: string;
  ativo: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`px-3.5 py-1.5 rounded-full border ${ativo ? "bg-active-icon border-active-icon" : "border-lines-divisions"}`}
      accessibilityRole="tab"
      accessibilityState={{ selected: ativo }}
    >
      <Text
        style={{ fontSize: moderateScale(12) }}
        className={ativo ? "text-white font-Inter-Medium" : "text-second-text"}
      >
        {texto}
      </Text>
    </Pressable>
  );
});

export const MinhasMetas = memo(MinhasMetasBase);
