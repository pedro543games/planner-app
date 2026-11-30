import { moderateScale } from "@/utils/scale";
import { View, Text } from "react-native";
import { memo, useMemo, useState } from "react";
import {
  CampoMoeda,
  CampoTaxa,
  CampoNumero,
} from "@/components/SimulacoesComp/CamposSimulacao";
import { DetalhesSimulacao } from "@/components/SimulacoesComp/StatTilesSimulacao";
import { ResultadoDestaque } from "@/components/SimulacoesComp/ResultadoDestaque";
import { corDoTipo } from "@/components/SimulacoesComp/SeletorTipoSimulacao";
import { useThemeColors } from "@/theme/useThemeColors";
import { GraficoLinhaSimulacao } from "@/components/SimulacoesComp/GraficoLinhaSimulacao";
import { BlocoAcoesSimulacao } from "@/components/SimulacoesComp/BlocoAcoesSimulacao";
import { simularEmprestimo, ParametrosEmprestimo } from "@/utils/simulacoes";
import { FormatToCurrency } from "@/utils/formatNumber";

function formatarMilhar(valor: number): string {
  if (Math.abs(valor) >= 1000) return `R$ ${Math.round(valor / 1000)} mil`;
  return `R$ ${Math.round(valor)}`;
}

type Props = {
  parametrosIniciais?: ParametrosEmprestimo;
};

function SimuladorEmprestimoBase({ parametrosIniciais }: Props) {
  const tituloSecaoSize = moderateScale(15);
  const legendaSize = moderateScale(11);

  const [valorSolicitado, setValorSolicitado] = useState(
    parametrosIniciais?.valorSolicitado ?? 0,
  );
  const [prazoMeses, setPrazoMeses] = useState(
    parametrosIniciais?.prazoMeses ?? 24,
  );
  const [taxaAnualPct, setTaxaAnualPct] = useState(
    parametrosIniciais?.taxaAnualPct ?? 0,
  );

  const parametros: ParametrosEmprestimo = {
    valorSolicitado,
    prazoMeses,
    taxaAnualPct,
  };
  const resultado = useMemo(() => simularEmprestimo(parametros), [parametros]);

  const colors = useThemeColors();
  const cor = corDoTipo("emprestimo");
  const vazio = valorSolicitado <= 0 || prazoMeses <= 0;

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
        resumo={`${prazoMeses}x · juros ${FormatToCurrency(resultado.jurosPagos)}`}
        vazio={vazio}
        textoVazio="Preencha o valor, o prazo e a taxa para ver a parcela."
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
            label="Valor do empréstimo"
            valor={valorSolicitado}
            onChange={setValorSolicitado}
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
          maximo={120}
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

            <Text
              style={{ fontSize: legendaSize }}
              className="text-desactived-text mt-3"
            >
              Os valores são estimativas e podem variar de acordo com as
              condições reais.
            </Text>
          </View>

          <BlocoAcoesSimulacao
            tipo="emprestimo"
            parametros={parametros}
            resultado={resultado}
            tituloPadrao="Empréstimo"
            textoCompartilhar={[
              "Simulação de empréstimo — Unify",
              `Valor: ${FormatToCurrency(valorSolicitado)}`,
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

export const SimuladorEmprestimo = memo(SimuladorEmprestimoBase);
