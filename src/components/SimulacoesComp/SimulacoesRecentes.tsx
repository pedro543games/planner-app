import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/theme/useThemeColors";
import { View, Text, Pressable } from "react-native";
import { memo, useCallback, useMemo, useState } from "react";
import { useSimulacoes } from "@/context/SimulacoesContext";
import { SimulacaoSalva, TipoSimulacao } from "@/database/simulacoesQueries";
import { TIPOS_SIMULACAO } from "@/components/SimulacoesComp/SeletorTipoSimulacao";
import { MenuAcoesSimulacao } from "@/components/SimulacoesComp/MenuAcoesSimulacao";
import { resumoDaSimulacao } from "@/utils/metricasSimulacao";
import { haQuanto } from "@/utils/tempoRelativo";

type Props = {
  onAbrir: (s: SimulacaoSalva) => void;
};

const SimulacaoItem = memo(function SimulacaoItem({
  simulacao,
  onAbrirMenu,
}: {
  simulacao: SimulacaoSalva;
  onAbrirMenu: (s: SimulacaoSalva) => void;
}) {
  const colors = useThemeColors();
  const meta = TIPOS_SIMULACAO.find((t) => t.tipo === simulacao.tipo)!;
  const resumo = resumoDaSimulacao(simulacao);

  return (
    <Pressable
      onPress={() => onAbrirMenu(simulacao)}
      className="flex-row items-center gap-3 py-2.5 border-b border-lines-divisions active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${simulacao.titulo}. Toque para ver detalhes e opções.`}
    >
      <View
        style={{ backgroundColor: `${meta.cor}26` }}
        className="w-9 h-9 rounded-xl items-center justify-center flex-shrink-0"
      >
        <Ionicons name={meta.icone} color={meta.cor} size={16} />
      </View>
      <View className="flex-1">
        <Text
          style={{ fontSize: moderateScale(13) }}
          className="text-main-text font-Inter-Medium"
          numberOfLines={1}
        >
          {simulacao.titulo}
        </Text>
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className="text-desactived-text"
          numberOfLines={1}
        >
          {resumo.subtitulo}
        </Text>
      </View>
      <View className="items-end">
        <Text
          style={{
            fontSize: moderateScale(13),
            ...(resumo.positivo ? { color: colors["sucess-color"] } : null),
          }}
          className={
            resumo.positivo
              ? "font-Inter-SemiBold"
              : "text-main-text font-Inter-SemiBold"
          }
          numberOfLines={1}
        >
          {resumo.destaque}
        </Text>
        {/* Quando foi salva — ajuda a achar "aquela de ontem". */}
        <Text
          style={{ fontSize: moderateScale(10) }}
          className="text-desactived-text"
        >
          {haQuanto(simulacao.criadoEm, { semanas: true })}
        </Text>
      </View>
    </Pressable>
  );
});

/** Chip do filtro por tipo. */
function ChipTipo({
  rotulo,
  ativo,
  onPress,
}: {
  rotulo: string;
  ativo: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={
        ativo
          ? {
              borderColor: colors["active-icon"],
              backgroundColor: `${colors["active-icon"]}26`,
            }
          : { borderColor: colors["lines-divisions"] }
      }
      className="border rounded-full px-2.5 py-1 active:opacity-70"
      accessibilityRole="radio"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={rotulo}
    >
      <Text
        style={{ fontSize: moderateScale(11.5) }}
        className={
          ativo ? "text-active-icon font-Inter-Medium" : "text-second-text"
        }
      >
        {rotulo}
      </Text>
    </Pressable>
  );
}

function SimulacoesRecentesBase({ onAbrir }: Props) {
  const { simulacoes, carregando, removerSimulacao } = useSimulacoes();

  // Simulação cujo detalhe está aberto (null = fechado).
  const [simulacaoNoMenu, setSimulacaoNoMenu] = useState<SimulacaoSalva | null>(
    null,
  );
  const [filtro, setFiltro] = useState<TipoSimulacao | "todas">("todas");

  const handleExcluir = useCallback(
    (id: string) => {
      void removerSimulacao(id);
    },
    [removerSimulacao],
  );
  const handleFecharMenu = useCallback(() => setSimulacaoNoMenu(null), []);

  // Tipos presentes (o filtro só aparece com 2 ou mais).
  const tiposPresentes = useMemo(
    () =>
      TIPOS_SIMULACAO.filter((t) => simulacoes.some((s) => s.tipo === t.tipo)),
    [simulacoes],
  );
  // Filtro de um tipo que deixou de existir (excluiu a última) volta a "todas".
  const filtroEfetivo =
    filtro !== "todas" && tiposPresentes.some((t) => t.tipo === filtro)
      ? filtro
      : "todas";
  const visiveis =
    filtroEfetivo === "todas"
      ? simulacoes
      : simulacoes.filter((s) => s.tipo === filtroEfetivo);

  if (carregando || simulacoes.length === 0) {
    // Sem simulações salvas ainda: não mostra o card (a tela já tem
    // bastante conteúdo com o simulador ativo).
    return null;
  }

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <Text
        style={{ fontSize: moderateScale(15) }}
        className="text-main-text font-Inter-Medium mb-2"
      >
        Simulações salvas · {simulacoes.length}
      </Text>

      {tiposPresentes.length > 1 && (
        <View className="flex-row flex-wrap gap-1.5 mb-1">
          <ChipTipo
            rotulo="Todas"
            ativo={filtroEfetivo === "todas"}
            onPress={() => setFiltro("todas")}
          />
          {tiposPresentes.map((t) => (
            <ChipTipo
              key={t.tipo}
              rotulo={t.titulo}
              ativo={filtroEfetivo === t.tipo}
              onPress={() => setFiltro(t.tipo)}
            />
          ))}
        </View>
      )}

      {visiveis.map((simulacao) => (
        <SimulacaoItem
          key={simulacao.id}
          simulacao={simulacao}
          onAbrirMenu={setSimulacaoNoMenu}
        />
      ))}

      <MenuAcoesSimulacao
        simulacao={simulacaoNoMenu}
        onFechar={handleFecharMenu}
        onRestaurar={onAbrir}
        onExcluir={handleExcluir}
      />
    </View>
  );
}

export const SimulacoesRecentes = memo(SimulacoesRecentesBase);
