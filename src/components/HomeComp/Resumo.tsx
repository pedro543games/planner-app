import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { FormatToCurrency } from "@/utils/formatNumber";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Sparkline } from "@/components/HomeComp/Sparkline";
import { BancosConectados, BancoComSaldo } from "@/components/HomeComp/BancosConectados";
import { useTransacoes } from "@/context/TransacoesContext";
import { useContas } from "@/context/ContasContext";
import { calcularSaldoAcumuladoAte, listarSerieSaldoDiario } from "@/database/queries";
import { ValorAnimado } from "@/components/common/animacoes";

const DIAS_SPARKLINE = 30;

function maskCurrency(formatted: string) {
  return formatted.replace(/[0-9]/g, "•");
}

/** "aaaa-mm-dd" de hoje, um mês atrás no calendário (mesmo dia-do-mês). */
function dataMesAnteriorIso(): string {
  const hoje = new Date();
  const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, hoje.getDate());
  const ano = mesAnterior.getFullYear();
  const mes = String(mesAnterior.getMonth() + 1).padStart(2, "0");
  const dia = String(mesAnterior.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function ResumoBase() {
  const colors = useThemeColors();
  const title = moderateScale(28);
  const subtilte = moderateScale(12);

  const [visible, setVisible] = useState(true);
  // Sobe a cada transação criada/editada/excluída — refaz saldo e
  // sparkline sem precisar sair e voltar para a Home.
  const { versaoDados } = useTransacoes();

  // Saldo de cada conta (saldo inicial + entradas - saídas) vem do
  // ContasContext, que já recarrega a cada
  // mudança de transação.
  const { contas, carregando } = useContas();
  const [bancosSelecionados, setBancosSelecionados] = useState<string[]>([]);

  const [saldoMesAnterior, setSaldoMesAnterior] = useState<number | null>(null);
  const [historicoSaldo, setHistoricoSaldo] = useState<number[]>([]);

  // undefined = "sem filtro" para as queries (todos os bancos); só
  // manda a lista quando há seleção ativa.
  const filtroBancos = bancosSelecionados.length > 0 ? bancosSelecionados : undefined;

  // Variação % e Sparkline recalculam sempre que o filtro de banco
  // muda — ambos precisam refletir só os bancos selecionados, igual ao
  // saldo principal.
  useEffect(() => {
    let ativo = true;

    async function carregarSerieETendencia() {
      const [saldoAnterior, serie] = await Promise.all([
        calcularSaldoAcumuladoAte(dataMesAnteriorIso(), filtroBancos),
        listarSerieSaldoDiario(DIAS_SPARKLINE, filtroBancos),
      ]);

      if (!ativo) return;
      setSaldoMesAnterior(saldoAnterior);
      setHistoricoSaldo(serie.map((p) => p.saldoAcumulado));
    }

    carregarSerieETendencia().catch((e) => console.warn("[Resumo] Falha ao carregar dados:", e));

    return () => {
      ativo = false;
    };
    // filtroBancos é derivado de bancosSelecionados a cada render; usar
    // o array diretamente como dependência causaria re-fetch infinito
    // (nova referência a cada render), então dependemos do conteúdo via
    // join — comparação estável o bastante para uma lista de poucos ids.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bancosSelecionados.join(","), versaoDados]);

  const handleToggleVisible = useCallback(() => {
    setVisible((prev) => !prev);
  }, []);

  const handleAlternarBanco = useCallback((bancoId: string) => {
    setBancosSelecionados((prev) =>
      prev.includes(bancoId) ? prev.filter((id) => id !== bancoId) : [...prev, bancoId]
    );
  }, []);

  // Contas que aparecem no card: não arquivadas e com algum movimento
  // ou saldo (conta do catálogo nunca usada não polui os chips).
  const contasVisiveis = useMemo(
    () => contas.filter((c) => !c.arquivada && (c.quantidadeTransacoes > 0 || Math.abs(c.saldo) >= 0.01)),
    [contas]
  );

  // Nenhuma selecionada = considera todas (regra explícita: sem filtro
  // ativo, o resumo mostra a soma de todas as contas). O saldo é
  // recalculado a partir das contas selecionadas — não é filtro visual.
  const saldoAtual = useMemo(
    () =>
      contasVisiveis
        .filter((c) => bancosSelecionados.length === 0 || bancosSelecionados.includes(c.id))
        .reduce((acc, c) => acc + c.saldo, 0),
    [contasVisiveis, bancosSelecionados]
  );

  // Variação: saldo acumulado até hoje vs saldo acumulado até o mesmo
  // dia do mês anterior. Se o saldo do mês anterior for 0 (ex: conta
  // nova, sem histórico naquela data), não há base para % — omite a
  // variação em vez de dividir por zero.
  const variacaoPercentual =
    saldoMesAnterior !== null && saldoMesAnterior !== 0
      ? Math.round(((saldoAtual - saldoMesAnterior) / Math.abs(saldoMesAnterior)) * 100)
      : null;

  const bancosParaChips: BancoComSaldo[] = contasVisiveis.map((c) => ({
    id: c.id,
    nome: c.nome,
    sigla: c.sigla,
    cor: c.cor,
  }));

  // Máscara com o mesmo "formato" do valor real (R$ •.•••,••).
  const saldoMascarado = maskCurrency(FormatToCurrency(saldoAtual));

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl">
      {/* Header */}
      <View className="px-4 pt-3.5 flex-row items-center gap-2">
        <Text style={{ fontSize: subtilte }} className="text-second-text font-Inter-Medium">
          Saldo total consolidado
        </Text>
        {/* Olho: ícone maior e área de toque própria (antes 10px). O
            "importar extrato" saiu daqui — já está no menu do "+". */}
        <Pressable
          onPress={handleToggleVisible}
          hitSlop={10}
          className="w-[26px] h-[26px] rounded-full bg-input-background items-center justify-center active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel={visible ? "Ocultar saldo" : "Mostrar saldo"}
        >
          <Ionicons name={visible ? "eye-outline" : "eye-off-outline"} color={colors["second-text"]} size={15} />
        </Pressable>
      </View>

      {/* Body */}
      <View className="px-4 pb-4 pt-1.5">
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-2">
            {carregando ? (
              <Text style={{ fontSize: title, letterSpacing: title * -0.04 }} className="text-main-text font-Inter-Bold">
                ···
              </Text>
            ) : (
              // Conta de 0 até o saldo ao aparecer, e do valor anterior até o
              // novo quando o saldo muda. Oculto: só a máscara, sem animar.
              <ValorAnimado
                valor={saldoAtual}
                formatar={FormatToCurrency}
                mascarado={!visible}
                textoMascarado={saldoMascarado}
                style={{ fontSize: title, letterSpacing: title * -0.04 }}
                className="text-main-text font-Inter-Bold"
                numberOfLines={1}
              />
            )}

            {variacaoPercentual !== null && (
              // Variação como etiqueta: fundo da cor (verde/vermelho) bem
              // suave + ícone de tendência.
              <View
                style={{ backgroundColor: `${variacaoPercentual >= 0 ? colors["sucess-color"] : colors["error-color"]}26` }}
                className="flex-row items-center gap-1 self-start mt-2 px-2 py-0.5 rounded-full"
              >
                <Ionicons
                  name={variacaoPercentual >= 0 ? "trending-up" : "trending-down"}
                  size={13}
                  color={variacaoPercentual >= 0 ? colors["sucess-color"] : colors["error-color"]}
                />
                <Text
                  style={{ fontSize: moderateScale(11), color: variacaoPercentual >= 0 ? colors["sucess-color"] : colors["error-color"] }}
                  className="font-Inter-SemiBold"
                >
                  {visible ? `${variacaoPercentual >= 0 ? "+" : ""}${variacaoPercentual}%` : "••%"} vs mês anterior
                </Text>
              </View>
            )}
          </View>

          {historicoSaldo.length > 1 && (
            <Sparkline data={historicoSaldo} width={110} height={50} />
          )}
        </View>

        <View className="mt-3">
          <BancosConectados
            bancos={bancosParaChips}
            bancosSelecionados={bancosSelecionados}
            onAlternarBanco={handleAlternarBanco}
          />
        </View>
      </View>
    </View>
  );
}

export const Resumo = memo(ResumoBase);