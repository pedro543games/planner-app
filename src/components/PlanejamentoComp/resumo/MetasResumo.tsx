import { memo, useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import { useMetas } from "@/context/MetasContext";
import {
  Meta,
  CamposMeta,
  calcularPercentualMeta,
  metaEstaConcluida,
} from "@/database/metasQueries";
import { EditarMetaModal } from "@/components/PlanejamentoComp/EditarMetaModal";
import { MetasSkeleton } from "@/components/common/MetasSkeleton";

type Props = { onVerTodas: () => void };

const LARGURA_CARD = 158;

/**
 * Bloco 4 do Resumo: metas em andamento lado a lado (rolagem
 * horizontal). Mesma ordenação do antigo card "Metas financeiras": mais
 * perto de concluir primeiro; se nenhuma tem progresso, as mais novas.
 * Segurar edita; "Ver todas" leva à aba Metas.
 */
function MetasResumoBase({ onVerTodas }: Props) {
  const colors = useThemeColors();
  const { metas, carregando, adicionarMeta, editarMeta, removerMeta } =
    useMetas();
  const [modal, setModal] = useState<{
    aberto: boolean;
    editando: Meta | null;
  }>({ aberto: false, editando: null });

  const emAndamento = useMemo(() => {
    const lista = metas.filter((m) => !metaEstaConcluida(m));
    return lista.some((m) => m.progressoAtual > 0)
      ? [...lista].sort(
          (a, b) => calcularPercentualMeta(b) - calcularPercentualMeta(a),
        )
      : [...lista].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  }, [metas]);

  const handleSalvar = useCallback(
    async (id: string | null, campos: CamposMeta) => {
      if (id) await editarMeta(id, campos);
      else await adicionarMeta(campos);
    },
    [adicionarMeta, editarMeta],
  );

  if (carregando) return <MetasSkeleton />;

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl py-4">
      <View className="flex-row justify-between items-center mb-3 px-4">
        <Text
          style={{ fontSize: moderateScale(15) }}
          className="text-main-text font-Inter-Medium"
        >
          Metas
        </Text>
        <View className="flex-row items-center gap-4">
          {metas.length > 0 && (
            <Pressable
              onPress={onVerTodas}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Ver todas as metas"
            >
              <Text
                style={{ fontSize: moderateScale(12) }}
                className="text-active-icon font-Inter-Medium"
              >
                Ver todas
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setModal({ aberto: true, editando: null })}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Adicionar meta"
          >
            <Ionicons
              name="add-circle-outline"
              color={colors["active-icon"]}
              size={20}
            />
          </Pressable>
        </View>
      </View>

      {emAndamento.length === 0 ? (
        <Pressable
          onPress={() => setModal({ aberto: true, editando: null })}
          className="mx-4 items-center py-5 rounded-xl border border-dashed border-input-border active:opacity-70"
          accessibilityRole="button"
        >
          <Ionicons
            name="flag-outline"
            color={colors["active-icon"]}
            size={22}
          />
          <Text
            style={{ fontSize: moderateScale(12.5) }}
            className="text-main-text font-Inter-Medium mt-1.5"
          >
            {metas.length === 0
              ? "Crie sua primeira meta"
              : "Todas as metas concluídas"}
          </Text>
          <Text
            style={{ fontSize: moderateScale(11) }}
            className="text-desactived-text mt-0.5"
          >
            {metas.length === 0
              ? "Viagem, reserva, um sonho…"
              : "Toque para criar uma nova"}
          </Text>
        </Pressable>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
        >
          {emAndamento.map((meta) => (
            <CardMeta
              key={meta.id}
              meta={meta}
              onEditar={(m) => setModal({ aberto: true, editando: m })}
            />
          ))}
        </ScrollView>
      )}

      <EditarMetaModal
        visivel={modal.aberto}
        metaEditando={modal.editando}
        onFechar={() => setModal({ aberto: false, editando: null })}
        onSalvar={handleSalvar}
        onExcluir={removerMeta}
      />
    </View>
  );
}

const CardMeta = memo(function CardMeta({
  meta,
  onEditar,
}: {
  meta: Meta;
  onEditar: (m: Meta) => void;
}) {
  const percentual = calcularPercentualMeta(meta);
  return (
    <Pressable
      onLongPress={() => onEditar(meta)}
      delayLongPress={350}
      style={{ width: LARGURA_CARD }}
      className="bg-input-background border border-lines-divisions rounded-xl p-3 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${meta.nome}, ${percentual}% concluído. Toque e segure para editar.`}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <View
          style={{ backgroundColor: `${meta.cor}22` }}
          className="w-7 h-7 rounded-full items-center justify-center"
        >
          <Ionicons
            name={meta.icone as keyof typeof Ionicons.glyphMap}
            color={meta.cor}
            size={14}
          />
        </View>
        <Text
          style={{ fontSize: moderateScale(12.5) }}
          className="text-main-text font-Inter-Medium flex-1"
          numberOfLines={1}
        >
          {meta.nome}
        </Text>
      </View>
      <Text
        style={{ fontSize: moderateScale(10.5) }}
        className="text-desactived-text mb-1.5"
        numberOfLines={1}
      >
        {FormatToCurrency(meta.progressoAtual)} de{" "}
        {FormatToCurrency(meta.valorMeta)}
      </Text>
      <View className="h-1.5 bg-lines-divisions rounded-full overflow-hidden">
        <View
          style={{ width: `${percentual}%`, backgroundColor: meta.cor }}
          className="h-full rounded-full"
        />
      </View>
      <Text
        style={{ fontSize: moderateScale(11) }}
        className="text-second-text mt-1"
      >
        {percentual}%
      </Text>
    </Pressable>
  );
});

export const MetasResumo = memo(MetasResumoBase);
