import { memo, useEffect, useState } from "react";
import { Animated, Text, View } from "react-native";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import { calcularResumoReceitasDespesas } from "@/database/queries";
import { somarCompromissosNaoPagosNoPeriodo } from "@/database/compromissosQueries";
import { useTransacoes } from "@/context/TransacoesContext";
import { useCompromissos } from "@/context/CompromissosContext";
import { SeletorMesAno } from "@/components/common/SeletorMesAno";
import { Carregando } from "@/components/common/Carregando";
import {
  ValorAnimado,
  useProgressoEntrada,
} from "@/components/common/animacoes";
import { diasEntre, limitesDoMes } from "./datasResumo";

type Props = {
  ano: number;
  mes: number; // 0-11
  hojeIso: string;
  onSelecionarMes: (ano: number, mes: number) => void;
};

type Dados = { receitas: number; despesas: number; aPagar: number };

// Acima disto a barra fica em "atenção" (amarelo); acima de 100%, vermelha.
const LIMIAR_ATENCAO = 80;

/**
 * Bloco 1 do Resumo: a resposta para "como está o mês e quanto ainda
 * posso gastar". Junta o que antes eram "Visão geral do mês" e
 * "Orçamento mensal".
 *
 * Livre para gastar = receitas − despesas lançadas − compromissos ainda
 * não pagos com vencimento no mês (a mesma conta do antigo "saldo
 * projetado"). A barra mostra quanto da receita já está comprometido.
 */
function CardEsteMesBase({ ano, mes, hojeIso, onSelecionarMes }: Props) {
  const colors = useThemeColors();
  const { versaoDados } = useTransacoes();
  // Pagar/criar compromisso muda o "a pagar".
  const { compromissos } = useCompromissos();

  const [dados, setDados] = useState<Dados | null>(null);

  useEffect(() => {
    let ativo = true;
    const { inicio, fim } = limitesDoMes(ano, mes);
    Promise.all([
      calcularResumoReceitasDespesas(ano, mes + 1),
      somarCompromissosNaoPagosNoPeriodo(inicio, fim),
    ])
      .then(([resumo, aPagar]) => {
        if (!ativo) return;
        setDados({
          receitas: resumo.receitasMesAtual,
          despesas: resumo.despesasMesAtual,
          aPagar,
        });
      })
      .catch((e) => console.warn("[CardEsteMes] Falha ao carregar dados:", e));
    return () => {
      ativo = false;
    };
  }, [ano, mes, versaoDados, compromissos]);

  const { inicio, fim } = limitesDoMes(ano, mes);
  const mesAtual = hojeIso >= inicio && hojeIso <= fim;
  const mesPassado = fim < hojeIso;

  const livre = dados ? dados.receitas - dados.despesas - dados.aPagar : 0;
  const comprometido = dados ? dados.despesas + dados.aPagar : 0;
  const percentual =
    dados && dados.receitas > 0
      ? Math.round((comprometido / dados.receitas) * 100)
      : null;
  const corBarra =
    percentual === null
      ? colors["active-icon"]
      : percentual > 100
        ? colors["error-color"]
        : percentual >= LIMIAR_ATENCAO
          ? colors["warn-color"]
          : colors["active-icon"];

  const progresso = useProgressoEntrada(percentual, 800);
  const larguraBarra = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", `${Math.min(100, percentual ?? 0)}%`],
  });

  const rotuloDestaque = mesAtual
    ? "Livre para gastar até o fim do mês"
    : mesPassado
      ? "Sobrou no mês"
      : "Previsto para o mês";
  const diasRestantes = diasEntre(hojeIso, fim);
  const textoPrazoMes = mesAtual
    ? diasRestantes === 0
      ? "Último dia do mês"
      : `${diasRestantes} ${diasRestantes === 1 ? "dia restante" : "dias restantes"}`
    : mesPassado
      ? "Mês encerrado"
      : "Mês futuro";

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <View className="flex-row justify-between items-center mb-3">
        <Text
          style={{ fontSize: moderateScale(15) }}
          className="text-main-text font-Inter-Medium"
        >
          {mesAtual ? "Este mês" : "Resumo do mês"}
        </Text>
        <SeletorMesAno
          ano={ano}
          mes={mes}
          onSelecionar={onSelecionarMes}
          alinhamento="direita"
        />
      </View>

      {!dados ? (
        <View className="items-center py-8">
          <Carregando />
        </View>
      ) : (
        <>
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-second-text"
          >
            {rotuloDestaque}
          </Text>
          <ValorAnimado
            valor={livre}
            formatar={FormatToCurrency}
            style={{ fontSize: moderateScale(26), letterSpacing: -0.5 }}
            className={`${livre < 0 ? "text-error-color" : "text-main-text"} font-Inter-SemiBold mt-0.5 mb-3`}
            numberOfLines={1}
          />

          {percentual === null ? (
            <Text
              style={{ fontSize: moderateScale(11) }}
              className="text-desactived-text"
            >
              Nenhuma receita lançada neste mês ainda.
            </Text>
          ) : (
            <>
              <View className="h-2 bg-lines-divisions rounded-full overflow-hidden">
                <Animated.View
                  style={{ width: larguraBarra, backgroundColor: corBarra }}
                  className="h-full rounded-full"
                />
              </View>
              <View className="flex-row justify-between mt-1.5">
                <Text
                  style={{ fontSize: moderateScale(11) }}
                  className="text-second-text"
                >
                  {percentual}% da receita comprometida
                </Text>
                <Text
                  style={{ fontSize: moderateScale(11) }}
                  className="text-second-text"
                >
                  {textoPrazoMes}
                </Text>
              </View>
            </>
          )}

          <View className="flex-row gap-2 mt-3.5">
            <MiniBloco
              rotulo="Receitas"
              valor={dados.receitas}
              cor={colors["sucess-color"]}
            />
            <MiniBloco
              rotulo="Despesas"
              valor={dados.despesas}
              cor={colors["error-color"]}
            />
            <MiniBloco
              rotulo="A pagar"
              valor={dados.aPagar}
              cor={colors["warn-color"]}
            />
          </View>
        </>
      )}
    </View>
  );
}

function MiniBloco({
  rotulo,
  valor,
  cor,
}: {
  rotulo: string;
  valor: number;
  cor: string;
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
        style={{ fontSize: moderateScale(12.5), color: cor }}
        className="font-Inter-Medium"
        numberOfLines={1}
      >
        {FormatToCurrency(valor)}
      </Text>
    </View>
  );
}

export const CardEsteMes = memo(CardEsteMesBase);
