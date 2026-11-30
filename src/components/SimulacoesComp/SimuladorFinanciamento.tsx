import { moderateScale } from "@/utils/scale";
import { View, Text } from "react-native";
import { memo, useMemo, useState } from "react";
import {
  CampoMoeda,
  CampoMoedaSomenteLeitura,
  CampoTaxa,
  CampoNumero,
  CampoEntradaFinanciamento,
} from "@/components/SimulacoesComp/CamposSimulacao";
import { DetalhesSimulacao } from "@/components/SimulacoesComp/StatTilesSimulacao";
import { ResultadoDestaque } from "@/components/SimulacoesComp/ResultadoDestaque";
import { corDoTipo } from "@/components/SimulacoesComp/SeletorTipoSimulacao";
import { useThemeColors } from "@/theme/useThemeColors";
import { GraficoLinhaSimulacao } from "@/components/SimulacoesComp/GraficoLinhaSimulacao";
import { BlocoAcoesSimulacao } from "@/components/SimulacoesComp/BlocoAcoesSimulacao";
import {
  simularFinanciamento,
  ParametrosFinanciamento,
} from "@/utils/simulacoes";
import { FormatToCurrency } from "@/utils/formatNumber";

function formatarMilhar(valor: number): string {
  if (Math.abs(valor) >= 1000) return `R$ ${Math.round(valor / 1000)} mil`;
  return `R$ ${Math.round(valor)}`;
}

type Props = {
  parametrosIniciais?: ParametrosFinanciamento;
};

function SimuladorFinanciamentoBase({ parametrosIniciais }: Props) {
  const tituloSecaoSize = moderateScale(15);
  const legendaSize = moderateScale(11);

  const [valorBem, setValorBem] = useState(parametrosIniciais?.valorBem ?? 0);
  const [entrada, setEntrada] = useState(parametrosIniciais?.entrada ?? 0);
  const [prazoMeses, setPrazoMeses] = useState(
    parametrosIniciais?.prazoMeses ?? 240,
  );
  const [taxaAnualPct, setTaxaAnualPct] = useState(
    parametrosIniciais?.taxaAnualPct ?? 0,
  );

  const parametros: ParametrosFinanciamento = {
    valorBem,
    entrada,
    prazoMeses,
    taxaAnualPct,
  };
  const resultado = useMemo(
    () => simularFinanciamento(parametros),
    [parametros],
  );

  const pctEntrada = valorBem > 0 ? (entrada / valorBem) * 100 : 0;

  const colors = useThemeColors();
  const cor = corDoTipo("financiamento");
  // Sem valor a financiar ou prazo, a conta não diz nada — convite.
  const vazio = resultado.valorFinanciado <= 0 || prazoMeses <= 0;

  // Parcela mensal vai para o destaque; o resto fica nos detalhes.
  const detalhes = [
    {
      rotulo: "Valor total pago",
      valor: FormatToCurrency(resultado.totalPago),
    },
    {
      rotulo: "Juros pagos",
      valor: FormatToCurrency(resultado.jurosPagos),
      corValor: colors["error-color"],
    },
    {
      rotulo: "Custo efetivo total",
      valor: `${resultado.custoEfetivoTotalPct.toFixed(1)}%`,
    },
  ];

  return (
    <View className="flex-col gap-4">
      {/* RESULTADO EM DESTAQUE — acima do formulário, muda enquanto digita */}
      <ResultadoDestaque
        cor={cor}
        rotulo="Parcela mensal"
        valor={resultado.parcelaMensal}
        formatar={FormatToCurrency}
        resumo={`${prazoMeses}x · total pago ${FormatToCurrency(resultado.totalPago)}`}
        vazio={vazio}
        textoVazio="Preencha o valor do bem, o prazo e a taxa para ver a parcela."
      />

      {/* FORMULÁRIO */}
      <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
        <Text
          style={{ fontSize: tituloSecaoSize }}
          className="text-main-text font-Inter-Medium mb-3"
        >
          Seus dados
        </Text>

        <View className="flex-row gap-3 mb-4">
          <CampoMoeda
            label="Valor do imóvel ou bem"
            valor={valorBem}
            onChange={setValorBem}
          />
          <CampoEntradaFinanciamento
            label="Entrada"
            valorBem={valorBem}
            entrada={entrada}
            onChange={setEntrada}
          />
        </View>

        <View className="flex-row gap-3 mb-4">
          <CampoMoedaSomenteLeitura
            label="Valor a financiar"
            valor={resultado.valorFinanciado}
            destaque
          />
          <CampoNumero
            label="Prazo"
            valor={prazoMeses}
            onChange={setPrazoMeses}
            sufixo="meses"
          />
        </View>

        <CampoTaxa
          label="Taxa de juros ao ano"
          valor={taxaAnualPct}
          onChange={setTaxaAnualPct}
          minimo={0}
          maximo={40}
        />
      </View>

      {/* DETALHES + AÇÕES — só com dados para mostrar (sem gráfico reto de R$ 0). */}
      {!vazio && (
        <>
          {/* RESULTADO */}
          <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
            <Text
              style={{ fontSize: tituloSecaoSize }}
              className="text-main-text font-Inter-Medium mb-3"
            >
              Detalhes
            </Text>

            <DetalhesSimulacao itens={detalhes} />

            <View className="mt-4 bg-input-background border border-lines-divisions rounded-xl p-3">
              <Text
                style={{ fontSize: legendaSize }}
                className="text-second-text mb-2"
              >
                Evolução do saldo devedor
              </Text>
              <GraficoLinhaSimulacao
                serie={resultado.saldoDevedor}
                formatarX={(x) => `${Math.round(x)}m`}
                formatarY={formatarMilhar}
                formatarValor={FormatToCurrency}
                cor={cor}
              />
            </View>

            <View className="flex-row items-start gap-2 mt-3">
              <Text
                style={{ fontSize: legendaSize }}
                className="text-desactived-text flex-1"
              >
                Os valores são estimativas e podem variar de acordo com as
                condições reais.
              </Text>
            </View>
          </View>

          <BlocoAcoesSimulacao
            tipo="financiamento"
            parametros={parametros}
            resultado={resultado}
            tituloPadrao="Financiamento"
            textoCompartilhar={[
              "Simulação de financiamento — Unify",
              `Valor do bem: ${FormatToCurrency(valorBem)}`,
              `Entrada: ${FormatToCurrency(entrada)} (${pctEntrada.toFixed(0)}%)`,
              `Valor financiado: ${FormatToCurrency(resultado.valorFinanciado)}`,
              `Prazo: ${prazoMeses} meses`,
              `Taxa: ${taxaAnualPct}% a.a.`,
              "",
              `Parcela mensal: ${FormatToCurrency(resultado.parcelaMensal)}`,
              `Total pago: ${FormatToCurrency(resultado.totalPago)}`,
              `Juros pagos: ${FormatToCurrency(resultado.jurosPagos)}`,
              `Custo efetivo total: ${resultado.custoEfetivoTotalPct.toFixed(1)}%`,
            ].join("\n")}
          />
        </>
      )}
    </View>
  );
}

export const SimuladorFinanciamento = memo(SimuladorFinanciamentoBase);
