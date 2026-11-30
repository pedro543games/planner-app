import { memo, useCallback, useMemo, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { dataHojeIso } from "@/utils/dateUtils";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { CategoriaId } from "@/database/categorias";
import { LimiteCategoria } from "@/database/limitesCategoriaQueries";
import { useLimitesOrcamento } from "@/context/LimitesOrcamentoContext";
import { VisaoGeralOrcamento } from "@/components/OrcamentoComp/VisaoGeralOrcamento";
import { CategoriasOrcamento } from "@/components/OrcamentoComp/CategoriasOrcamento";
import { AnaliseOrcamento } from "@/components/OrcamentoComp/AnaliseOrcamento";
import { DicasOrcamento } from "@/components/OrcamentoComp/DicasOrcamento";
import { DefinirLimiteCategoriaModal } from "@/components/OrcamentoComp/DefinirLimiteCategoriaModal";
import { SeletorMesTopo } from "@/components/OrcamentoComp/SeletorMesTopo";
import { useRecorrencias } from "@/context/RecorrenciasContext";

/**
 * Painel da aba "Orçamento" do Planejamento.
 *
 * IMPORTANTE: NÃO é uma tela própria. É renderizado INLINE dentro de
 * Planejamento.tsx quando `activeTab === "Orçamento"`, exatamente no
 * mesmo padrão da aba "Metas" (que renderiza <MinhasMetas />). Por
 * isso aqui não tem header, não tem ScrollView e não tem botão de
 * voltar — tudo isso já vem do Planejamento (header "Planejamento" +
 * PlanejamentoTabs + footer continuam visíveis).
 *
 * Todos os cards já leem dados reais: previsão via obterResumoPrevistoDoMes,
 * realizado via calcularResumoReceitasDespesas / listarResumoPorCategoria,
 * limites via LimitesOrcamentoContext. As dicas são conteúdo fixo de
 * educação financeira. A correspondência automática previsão × transação
 * é de uma fase seguinte.
 */
function OrcamentoResumoBase() {
  const colors = useThemeColors();
  // Mês/ano da aba inteira (SeletorMesTopo) — começa no mês corrente.
  const hojeIso = useMemo(() => dataHojeIso(), []);
  const [anoHoje, mesHoje] = hojeIso.split("-").map(Number);

  const [anoExibido, setAnoExibido] = useState(anoHoje);
  const [mesExibido, setMesExibido] = useState(mesHoje - 1); // 0-11, para bater com SeletorMesAno

  const { navigate } = useNavegacaoAcoes();

  // Modal de limite de categoria vive AQUI (não dentro de
  // CategoriasOrcamento) porque dois cards o abrem: o próprio card de
  // categorias e o botão "Definir limite" da Visão geral (donut).
  const { mesAno, limites, adicionarLimite, editarLimite, removerLimite } =
    useLimitesOrcamento();
  const [modalLimiteAberto, setModalLimiteAberto] = useState(false);
  const [limiteEditando, setLimiteEditando] = useState<LimiteCategoria | null>(
    null,
  );

  const categoriasComLimite = useMemo(
    () => limites.map((l) => l.categoriaId),
    [limites],
  );

  // Para a linha de Recorrências e a dica do momento.
  const { recorrencias } = useRecorrencias();
  const recorrenciasAtivas = recorrencias.filter((rec) => rec.ativa).length;
  const [categoriasEstouradas, setCategoriasEstouradas] = useState<string[]>(
    [],
  );

  const handleSelecionarMesAno = useCallback((ano: number, mes: number) => {
    setAnoExibido(ano);
    setMesExibido(mes);
  }, []);

  const handleAbrirRecorrencias = useCallback(() => {
    navigate("recorrencias");
  }, [navigate]);

  const handleAbrirNovoLimite = useCallback(() => {
    setLimiteEditando(null);
    setModalLimiteAberto(true);
  }, []);

  const handleEditarLimite = useCallback((limite: LimiteCategoria) => {
    setLimiteEditando(limite);
    setModalLimiteAberto(true);
  }, []);

  const handleFecharModalLimite = useCallback(() => {
    setModalLimiteAberto(false);
    setLimiteEditando(null);
  }, []);

  const handleSalvarLimite = useCallback(
    async (categoriaId: CategoriaId, valorLimite: number) => {
      if (limiteEditando) {
        await editarLimite(categoriaId, valorLimite);
      } else {
        await adicionarLimite(categoriaId, valorLimite);
      }
    },
    [limiteEditando, adicionarLimite, editarLimite],
  );

  // Ordem (ver proposta aprovada em 2026-11-30): mês no topo → previsto
  // vs realizado → limites → recorrências (base da previsão) →
  // comparativo com o mês anterior → dica do momento.
  return (
    <View className="flex-col gap-4">
      <SeletorMesTopo
        ano={anoExibido}
        mes={mesExibido}
        onSelecionar={handleSelecionarMesAno}
      />

      <VisaoGeralOrcamento
        anoExibido={anoExibido}
        mesExibido={mesExibido}
        onAbrirRecorrencias={handleAbrirRecorrencias}
      />

      <CategoriasOrcamento
        anoExibido={anoExibido}
        mesExibido={mesExibido}
        onAbrirNovoLimite={handleAbrirNovoLimite}
        onEditarLimite={handleEditarLimite}
        onCategoriasEstouradas={setCategoriasEstouradas}
      />

      <Pressable
        onPress={handleAbrirRecorrencias}
        className="bg-card-background border border-lines-divisions rounded-xl px-4 py-3 flex-row items-center gap-3 active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel="Abrir recorrências"
      >
        {/* Tinta por STYLE: "/NN" do NativeWind fica preto com cor do tema. */}
        <View
          style={{ backgroundColor: `${colors["active-icon"]}26` }}
          className="w-9 h-9 rounded-full items-center justify-center flex-shrink-0"
        >
          <Ionicons
            name="repeat-outline"
            color={colors["active-icon"]}
            size={17}
          />
        </View>
        <View className="flex-1">
          <Text
            style={{ fontSize: moderateScale(13) }}
            className="text-main-text font-Inter-Medium"
          >
            Recorrências
          </Text>
          <Text
            style={{ fontSize: moderateScale(11) }}
            className="text-second-text mt-0.5"
          >
            {recorrenciasAtivas === 0
              ? "Nenhuma ainda · cadastre para prever o mês"
              : `${recorrenciasAtivas} ${recorrenciasAtivas === 1 ? "regra ativa" : "regras ativas"} · base da previsão`}
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          color={colors["second-text"]}
          size={18}
        />
      </Pressable>

      <AnaliseOrcamento anoExibido={anoExibido} mesExibido={mesExibido} />

      <DicasOrcamento
        categoriasEstouradas={categoriasEstouradas}
        temRecorrencias={recorrenciasAtivas > 0}
        temLimites={limites.length > 0}
        onAbrirRecorrencias={handleAbrirRecorrencias}
        onNovoLimite={handleAbrirNovoLimite}
      />

      <DefinirLimiteCategoriaModal
        visivel={modalLimiteAberto}
        mesAno={mesAno}
        limiteEditando={limiteEditando}
        categoriasComLimite={categoriasComLimite}
        onFechar={handleFecharModalLimite}
        onSalvar={handleSalvarLimite}
        onExcluir={removerLimite}
      />
    </View>
  );
}

export const OrcamentoResumo = memo(OrcamentoResumoBase);
