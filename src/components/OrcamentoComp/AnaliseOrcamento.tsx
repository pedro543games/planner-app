import { memo, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Carregando } from "@/components/common/Carregando";
import {
  calcularResumoReceitasDespesas,
  listarResumoPorCategoria,
} from "@/database/queries";
import { obterCategoriaPorId } from "@/database/categorias";
import { useTransacoes } from "@/context/TransacoesContext";

type Props = {
  anoExibido: number;
  mesExibido: number; // 0-11
};

const NOMES_MES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

type Dados = {
  receitas: number;
  receitasAnterior: number;
  despesas: number;
  despesasAnterior: number;
  maiorGastoNome: string | null;
  maiorGastoValor: number;
};

/** Variação % do mês sobre o anterior; null sem base para comparar. */
function variacao(atual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return Math.round(((atual - anterior) / anterior) * 100);
}

/**
 * "Comparado a <mês anterior>": o mês ESCOLHIDO no topo da aba contra o
 * anterior a ele (antes olhava sempre o mês anterior a hoje, qualquer
 * que fosse o mês selecionado). Receitas e despesas realizadas, e a
 * categoria com maior gasto no mês escolhido.
 */
function AnaliseOrcamentoBase({ anoExibido, mesExibido }: Props) {
  const colors = useThemeColors();
  const { versaoDados } = useTransacoes();
  const [dados, setDados] = useState<Dados | null>(null);

  useEffect(() => {
    let ativo = true;
    const mesHumano = mesExibido + 1;
    const mesAno = `${anoExibido}-${String(mesHumano).padStart(2, "0")}`;
    const ultimoDia = new Date(anoExibido, mesHumano, 0).getDate();
    Promise.all([
      calcularResumoReceitasDespesas(anoExibido, mesHumano),
      listarResumoPorCategoria({
        dataInicio: `${mesAno}-01`,
        dataFim: `${mesAno}-${String(ultimoDia).padStart(2, "0")}`,
      }),
    ])
      .then(([resumo, porCategoria]) => {
        if (!ativo) return;
        // listarResumoPorCategoria já vem ordenado por totalSaidas desc.
        const maior = porCategoria.find((l) => l.totalSaidas > 0) ?? null;
        setDados({
          receitas: resumo.receitasMesAtual,
          receitasAnterior: resumo.receitasMesAnterior,
          despesas: resumo.despesasMesAtual,
          despesasAnterior: resumo.despesasMesAnterior,
          maiorGastoNome: maior
            ? (obterCategoriaPorId(maior.categoriaId)?.nome ?? "Sem categoria")
            : null,
          maiorGastoValor: maior?.totalSaidas ?? 0,
        });
      })
      .catch((e) =>
        console.warn("[AnaliseOrcamento] Falha ao carregar dados:", e),
      );
    return () => {
      ativo = false;
    };
  }, [anoExibido, mesExibido, versaoDados]);

  const mesAnterior =
    NOMES_MES[new Date(anoExibido, mesExibido - 1, 1).getMonth()];
  const vReceitas = dados
    ? variacao(dados.receitas, dados.receitasAnterior)
    : null;
  const vDespesas = dados
    ? variacao(dados.despesas, dados.despesasAnterior)
    : null;

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <Text
        style={{ fontSize: moderateScale(15) }}
        className="text-main-text font-Inter-Medium mb-3"
      >
        Comparado a {mesAnterior}
      </Text>
      {!dados ? (
        <View className="items-center py-4">
          <Carregando />
        </View>
      ) : (
        <View className="flex-row gap-2">
          <Bloco
            rotulo="Receitas"
            valor={
              vReceitas === null
                ? "—"
                : `${vReceitas > 0 ? "+" : ""}${vReceitas}%`
            }
            detalhe={FormatToCurrency(dados.receitas)}
            // Receita subir é bom.
            cor={
              vReceitas === null
                ? undefined
                : vReceitas >= 0
                  ? colors["sucess-color"]
                  : colors["error-color"]
            }
          />
          <Bloco
            rotulo="Despesas"
            valor={
              vDespesas === null
                ? "—"
                : `${vDespesas > 0 ? "+" : ""}${vDespesas}%`
            }
            detalhe={FormatToCurrency(dados.despesas)}
            // Despesa subir é ruim.
            cor={
              vDespesas === null
                ? undefined
                : vDespesas > 0
                  ? colors["error-color"]
                  : colors["sucess-color"]
            }
          />
          <Bloco
            rotulo="Maior gasto"
            valor={dados.maiorGastoNome ?? "—"}
            detalhe={
              dados.maiorGastoNome
                ? FormatToCurrency(dados.maiorGastoValor)
                : "Sem gastos"
            }
          />
        </View>
      )}
    </View>
  );
}

function Bloco({
  rotulo,
  valor,
  detalhe,
  cor,
}: {
  rotulo: string;
  valor: string;
  detalhe: string;
  cor?: string;
}) {
  return (
    <View className="flex-1 bg-input-background rounded-lg px-2.5 py-2">
      <Text
        style={{ fontSize: moderateScale(10.5) }}
        className="text-second-text"
        numberOfLines={1}
      >
        {rotulo}
      </Text>
      <Text
        style={{
          fontSize: moderateScale(13.5),
          ...(cor ? { color: cor } : null),
        }}
        className="text-main-text font-Inter-SemiBold"
        numberOfLines={1}
      >
        {valor}
      </Text>
      <Text
        style={{ fontSize: moderateScale(10) }}
        className="text-desactived-text"
        numberOfLines={1}
      >
        {detalhe}
      </Text>
    </View>
  );
}

export const AnaliseOrcamento = memo(AnaliseOrcamentoBase);
