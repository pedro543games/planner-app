import { memo, useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Carregando } from "@/components/common/Carregando";
import {
  ValorAnimado,
  useProgressoEntrada,
} from "@/components/common/animacoes";
import { obterResumoPrevistoDoMes } from "@/database/orcamentoQueries";
import { calcularResumoReceitasDespesas } from "@/database/queries";
import { somarCompromissosNaoPagosNoPeriodo } from "@/database/compromissosQueries";
import { useTransacoes } from "@/context/TransacoesContext";
import { useCompromissos } from "@/context/CompromissosContext";

type Props = {
  anoExibido: number;
  mesExibido: number; // 0-11
  onAbrirRecorrencias: () => void;
};

type Dados = {
  receitaPrevista: number;
  despesaPrevista: number;
  receitaRealizada: number;
  despesaRealizada: number;
  aVencer: number;
};

/**
 * "Previsto vs realizado" do mês — substitui o antigo donut, que
 * empilhava despesa prevista e realizada sobre a receita como se
 * somassem (e pintava a despesa prevista de verde).
 *
 * Destaque: sobra prevista = receitas previstas − despesas previstas
 * (das recorrências; o mesmo "Disponível previsto" de antes).
 * Duas barras:
 *  - Receitas: realizado contra previsto;
 *  - Despesas: realizado + a vencer (compromissos não pagos do mês, parte
 *    clara da barra) contra previsto.
 * Se o realizado passa do previsto, a barra usa o maior dos dois como
 * escala, para o excesso aparecer.
 */
function VisaoGeralOrcamentoBase({
  anoExibido,
  mesExibido,
  onAbrirRecorrencias,
}: Props) {
  const colors = useThemeColors();
  const { versaoDados } = useTransacoes();
  const { compromissos } = useCompromissos();
  const [dados, setDados] = useState<Dados | null>(null);

  useEffect(() => {
    let ativo = true;
    const mesHumano = mesExibido + 1;
    const mesAno = `${anoExibido}-${String(mesHumano).padStart(2, "0")}`;
    const ultimoDia = new Date(anoExibido, mesHumano, 0).getDate();
    Promise.all([
      obterResumoPrevistoDoMes(mesAno),
      calcularResumoReceitasDespesas(anoExibido, mesHumano),
      somarCompromissosNaoPagosNoPeriodo(
        `${mesAno}-01`,
        `${mesAno}-${String(ultimoDia).padStart(2, "0")}`,
      ),
    ])
      .then(([previsto, realizado, aVencer]) => {
        if (!ativo) return;
        setDados({
          receitaPrevista: previsto.receitasPrevistas,
          despesaPrevista: previsto.despesasPrevistas,
          receitaRealizada: realizado.receitasMesAtual,
          despesaRealizada: realizado.despesasMesAtual,
          aVencer,
        });
      })
      .catch((e) =>
        console.warn("[VisaoGeralOrcamento] Falha ao carregar dados:", e),
      );
    return () => {
      ativo = false;
    };
  }, [anoExibido, mesExibido, versaoDados, compromissos]);

  const progresso = useProgressoEntrada(
    dados ? JSON.stringify(dados) : null,
    850,
  );

  if (!dados) {
    return (
      <View className="bg-card-background border border-lines-divisions rounded-xl p-4 items-center py-10">
        <Carregando />
      </View>
    );
  }

  const semPrevisao =
    dados.receitaPrevista === 0 && dados.despesaPrevista === 0;
  const sobra = dados.receitaPrevista - dados.despesaPrevista;

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <Text
        style={{ fontSize: moderateScale(12) }}
        className="text-second-text"
      >
        {semPrevisao ? "Sem previsão para este mês" : "Sobra prevista no mês"}
      </Text>
      {semPrevisao ? (
        <Pressable
          onPress={onAbrirRecorrencias}
          className="flex-row items-center gap-1 mt-1 mb-3 active:opacity-60"
          accessibilityRole="button"
        >
          <Text
            style={{ fontSize: moderateScale(13) }}
            className="text-active-icon font-Inter-Medium"
          >
            Cadastre recorrências para prever o mês
          </Text>
          <Ionicons
            name="chevron-forward"
            color={colors["active-icon"]}
            size={14}
          />
        </Pressable>
      ) : (
        <ValorAnimado
          valor={sobra}
          formatar={FormatToCurrency}
          style={{ fontSize: moderateScale(25), letterSpacing: -0.5 }}
          className={`${sobra < 0 ? "text-error-color" : "text-main-text"} font-Inter-SemiBold mt-0.5 mb-3.5`}
          numberOfLines={1}
        />
      )}

      <LinhaBarra
        rotulo="Receitas"
        detalhe={
          semPrevisao
            ? `${FormatToCurrency(dados.receitaRealizada)} recebidos`
            : `${FormatToCurrency(dados.receitaRealizada)} de ${FormatToCurrency(dados.receitaPrevista)} previstos`
        }
        previsto={dados.receitaPrevista}
        realizado={dados.receitaRealizada}
        aVencer={0}
        cor={colors["sucess-color"]}
        progresso={progresso}
      />
      <View className="h-3.5" />
      <LinhaBarra
        rotulo="Despesas"
        detalhe={
          semPrevisao
            ? `${FormatToCurrency(dados.despesaRealizada)} gastos${dados.aVencer > 0 ? ` + ${FormatToCurrency(dados.aVencer)} a vencer` : ""}`
            : `${FormatToCurrency(dados.despesaRealizada)}${dados.aVencer > 0 ? ` + ${FormatToCurrency(dados.aVencer)} a vencer` : ""} de ${FormatToCurrency(dados.despesaPrevista)}`
        }
        previsto={dados.despesaPrevista}
        realizado={dados.despesaRealizada}
        aVencer={dados.aVencer}
        cor={colors["error-color"]}
        progresso={progresso}
      />
      {dados.aVencer > 0 && (
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className="text-desactived-text mt-2"
        >
          Parte clara da barra: compromissos ainda não pagos neste mês.
        </Text>
      )}
    </View>
  );
}

function LinhaBarra({
  rotulo,
  detalhe,
  previsto,
  realizado,
  aVencer,
  cor,
  progresso,
}: {
  rotulo: string;
  detalhe: string;
  previsto: number;
  realizado: number;
  aVencer: number;
  cor: string;
  progresso: Animated.Value;
}) {
  const escala = Math.max(previsto, realizado + aVencer);
  const pctRealizado = escala > 0 ? (realizado / escala) * 100 : 0;
  const pctAVencer = escala > 0 ? (aVencer / escala) * 100 : 0;
  const largura = (pct: number) =>
    progresso.interpolate({
      inputRange: [0, 1],
      outputRange: ["0%", `${pct}%`],
    });

  return (
    <View>
      <View className="flex-row justify-between items-baseline mb-1.5">
        <Text
          style={{ fontSize: moderateScale(12.5) }}
          className="text-main-text font-Inter-Medium"
        >
          {rotulo}
        </Text>
        <Text
          style={{ fontSize: moderateScale(11) }}
          className="text-second-text flex-shrink ml-3"
          numberOfLines={1}
        >
          {detalhe}
        </Text>
      </View>
      <View className="h-2 bg-lines-divisions rounded-full overflow-hidden flex-row">
        <Animated.View
          style={{ width: largura(pctRealizado), backgroundColor: cor }}
          className="h-full"
        />
        {/* A vencer: mesma cor, mais clara (hex + alfa por style). */}
        <Animated.View
          style={{ width: largura(pctAVencer), backgroundColor: `${cor}59` }}
          className="h-full"
        />
      </View>
    </View>
  );
}

export const VisaoGeralOrcamento = memo(VisaoGeralOrcamentoBase);
