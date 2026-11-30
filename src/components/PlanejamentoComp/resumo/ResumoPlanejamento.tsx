import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { dataHojeIso } from "@/utils/dateUtils";
import { useTransacoes } from "@/context/TransacoesContext";
import { useCompromissos } from "@/context/CompromissosContext";
import { useLimitesOrcamento } from "@/context/LimitesOrcamentoContext";
import { listarLimitesCategoria } from "@/database/limitesCategoriaQueries";
import { listarResumoPorCategoria } from "@/database/queries";
import { obterCategoriaPorId } from "@/database/categorias";
import type { PlanejamentoTab } from "@/components/PlanejamentoComp/PlanejamentoTabs";
import { CardEsteMes } from "./CardEsteMes";
import { AlertasResumo } from "./AlertasResumo";
import { ProximosDias } from "./ProximosDias";
import { MetasResumo } from "./MetasResumo";
import { CategoriasLimite, CategoriaComLimite } from "./CategoriasLimite";
import { limitesDoMes } from "./datasResumo";
import { AtalhosResumo } from "./AtalhosResumo";
import { useNavegacaoAcoes } from "@/context/NavigationContext";

type Props = {
  onIrParaAba: (aba: PlanejamentoTab) => void;
  onAbrirAgenda: () => void;
};

// Categoria apagada/desconhecida que ainda tem limite gravado.
const COR_SEM_CATEGORIA = "#8A94A3";

/**
 * Aba "Resumo" do Planejamento (ver docs/superpowers/specs/
 * 2026-11-30-planejamento-resumo-design.md). UM mês para a aba inteira:
 * o seletor do card "Este mês" vale também para os alertas e para
 * "Categorias vs limite". "Próximos 30 dias" e "Metas" não dependem de
 * mês.
 *
 * O mês é estado LOCAL. Não usa `definirMesExibido` do contexto de
 * limites, porque isso mudaria também o mês da aba Orçamento. Os limites
 * do mês são lidos direto do banco e relidos quando o contexto de limites
 * (alguém editou um limite) ou as transações mudam.
 */
function ResumoPlanejamentoBase({ onIrParaAba, onAbrirAgenda }: Props) {
  const hojeIso = useMemo(() => dataHojeIso(), []);
  const [anoHoje, mesHoje] = hojeIso.split("-").map(Number);
  const [ano, setAno] = useState(anoHoje);
  const [mes, setMes] = useState(mesHoje - 1); // 0-11

  const { versaoDados } = useTransacoes();
  const { compromissos } = useCompromissos();
  const { limites: limitesContexto } = useLimitesOrcamento();

  const [categorias, setCategorias] = useState<CategoriaComLimite[] | null>(
    null,
  );

  useEffect(() => {
    let ativo = true;
    const mesAno = `${ano}-${String(mes + 1).padStart(2, "0")}`;
    const { inicio, fim } = limitesDoMes(ano, mes);
    Promise.all([
      listarLimitesCategoria(mesAno),
      listarResumoPorCategoria({ dataInicio: inicio, dataFim: fim }),
    ])
      .then(([limites, gastos]) => {
        if (!ativo) return;
        const gastoPorCategoria = new Map<string, number>();
        for (const g of gastos)
          if (g.categoriaId)
            gastoPorCategoria.set(g.categoriaId, g.totalSaidas);
        setCategorias(
          limites.map((l) => {
            const categoria = obterCategoriaPorId(l.categoriaId);
            return {
              categoriaId: l.categoriaId,
              nome: categoria?.nome ?? "Categoria",
              cor: categoria?.cor ?? COR_SEM_CATEGORIA,
              icone: categoria?.icone ?? "pricetag-outline",
              gasto: gastoPorCategoria.get(l.categoriaId) ?? 0,
              limite: l.valorLimite,
            };
          }),
        );
      })
      .catch((e) =>
        console.warn("[ResumoPlanejamento] Falha ao carregar limites:", e),
      );
    return () => {
      ativo = false;
    };
  }, [ano, mes, versaoDados, limitesContexto]);

  const categoriasEstouradas = useMemo(
    () =>
      (categorias ?? []).filter((c) => c.gasto > c.limite).map((c) => c.nome),
    [categorias],
  );
  const compromissosVencidos = useMemo(
    () =>
      compromissos.filter((c) => !c.pago && c.dataVencimento < hojeIso).length,
    [compromissos, hojeIso],
  );

  const handleSelecionarMes = useCallback(
    (novoAno: number, novoMes: number) => {
      setAno(novoAno);
      setMes(novoMes);
    },
    [],
  );

  const irParaOrcamento = useCallback(
    () => onIrParaAba("Orçamento"),
    [onIrParaAba],
  );
  const irParaMetas = useCallback(() => onIrParaAba("Metas"), [onIrParaAba]);
  const { navigate } = useNavegacaoAcoes();
  const abrirRecorrencias = useCallback(() => navigate("recorrencias"), [navigate]);

  return (
    <View className="flex-col gap-3">
      <CardEsteMes
        ano={ano}
        mes={mes}
        hojeIso={hojeIso}
        onSelecionarMes={handleSelecionarMes}
      />
      <AlertasResumo
        categoriasEstouradas={categoriasEstouradas}
        compromissosVencidos={compromissosVencidos}
        onVerOrcamento={irParaOrcamento}
        onVerAgenda={onAbrirAgenda}
      />
      <ProximosDias hojeIso={hojeIso} onAbrirAgenda={onAbrirAgenda} />
      <AtalhosResumo
        onAbrirAgenda={onAbrirAgenda}
        onAbrirRecorrencias={abrirRecorrencias}
      />
      <MetasResumo onVerTodas={irParaMetas} />
      <CategoriasLimite
        categorias={categorias}
        onAbrirOrcamento={irParaOrcamento}
      />
    </View>
  );
}

export const ResumoPlanejamento = memo(ResumoPlanejamentoBase);
