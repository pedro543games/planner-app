import { useCallback, useState } from "react";
import { CabecalhoAba, BotaoCabecalho } from "@/components/common/CabecalhoAba";
import { ScrollView, View } from "react-native";
import { Resumo } from "@/components/HomeComp/Resumo";
import { UltimasTransacoes } from "@/components/HomeComp/UltimasTransacoes";
import { AtalhoRelatorio } from "@/components/HomeComp/AtalhoRelatorio";
import { AnaliseGrafica } from "@/components/HomeComp/AnaliseGrafica";
import { AvisoExemplos, PrimeirosPassos } from "@/components/HomeComp/InicioGuiado";
import { BarraFiltros } from "@/components/common/BarraFiltros";
import { SeletorPeriodoPersonalizado } from "@/components/common/SeletorPeriodoPersonalizado";
import { useFiltrosTransacao } from "@/hooks/useFiltrosTransacao";
import { useContas } from "@/context/ContasContext";
import { usePerfil } from "@/context/PerfilContext";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useNotificacoes } from "@/context/NotificacoesContext";
import {
  EntradaAnimada,
  RolagemVisivelProvider,
  SecaoSobDemanda,
  useRolagemVisivel,
} from "@/components/common/animacoes";

// Espaço reservado (px) enquanto as seções abaixo da dobra não montam —
// perto da altura real para a rolagem não "pular" quando elas aparecem.
const ALTURA_ESTIMADA_TRANSACOES = 330;
const ALTURA_ESTIMADA_ANALISE = 560;

// Atraso entre a entrada de um cartão e o próximo (ms).
const PASSO_ENTRADA = 90;

/**
 * A Home monta só o que a rolagem já alcançou: "Últimas transações" e
 * "Análise gráfica" (com suas queries e animações) esperam o usuário
 * rolar até perto delas. Ver SecaoSobDemanda.
 */
export function Home() {
  return (
    <RolagemVisivelProvider>
      <HomeConteudo />
    </RolagemVisivelProvider>
  );
}

function HomeConteudo() {
  const { onScroll, onLayout } = useRolagemVisivel();

  // Vem do PerfilProvider (carregado uma vez no _layout.tsx) — sem
  // refetch nem delay a cada vez que a Home remonta.
  const { perfil } = usePerfil();
  const nomeUsuario = perfil.nome || "Usuário";

  const { navigate } = useNavegacaoAcoes();
  const { naoLidas } = useNotificacoes();

  // Estado de filtros LOCAL desta tela — independente do Planejamento
  // (ver decisão de escopo em useFiltrosTransacao.ts).
  const {
    filtros,
    alternarBanco,
    limparFiltroBanco,
    alternarCategoria,
    limparFiltroCategoria,
    definirPeriodoPreset,
    definirPeriodoPersonalizado,
    limparTodosFiltros,
    possuiFiltrosAtivos,
    filtrosParaQuery,
  } = useFiltrosTransacao({ presetInicial: "esteMes" });

  // Contas para o filtro de banco — do ContasContext, então uma conta
  // criada no import de OFX já aparece aqui sem recarregar a tela.
  const { contas: bancos } = useContas();
  const [modalPeriodoAberto, setModalPeriodoAberto] = useState(false);

  const handleConfirmarPeriodo = useCallback(
    (inicioIso: string, fimIso: string) => {
      definirPeriodoPersonalizado(inicioIso, fimIso);
      setModalPeriodoAberto(false);
    },
    [definirPeriodoPersonalizado],
  );

  return (
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 100 }}
      removeClippedSubviews
      onScroll={onScroll}
      onLayout={onLayout}
      scrollEventThrottle={16}
    >
      <View className="flex-col gap-4">
        {/* HEADER */}
        <EntradaAnimada>
          <CabecalhoAba
            titulo={`Olá, ${nomeUsuario}`}
            subtitulo="Aqui está o resumo de sua vida financeira."
            direita={
              <BotaoCabecalho
                icone="notifications-outline"
                onPress={() => navigate("notificacoes")}
                contador={naoLidas}
                rotulo={
                  naoLidas > 0
                    ? `Notificações, ${naoLidas} não lida${naoLidas > 1 ? "s" : ""}`
                    : "Notificações"
                }
              />
            }
          />
        </EntradaAnimada>

        {/* BODY — cartões entram em sequência. */}
        <View className="flex-col gap-4">
          {/* Usuário novo: aviso de exemplos e Primeiros passos (somem sozinhos). */}
          <AvisoExemplos />
          <PrimeirosPassos />
          <EntradaAnimada atraso={PASSO_ENTRADA}>
            <Resumo />
          </EntradaAnimada>
          <EntradaAnimada atraso={PASSO_ENTRADA * 2}>
            <AtalhoRelatorio />
          </EntradaAnimada>

          <SecaoSobDemanda alturaEstimada={ALTURA_ESTIMADA_TRANSACOES}>
            <EntradaAnimada atraso={PASSO_ENTRADA * 3}>
              <UltimasTransacoes />
            </EntradaAnimada>
          </SecaoSobDemanda>

          {/* Montada só quando a rolagem chega perto: entra sem atraso. */}
          <SecaoSobDemanda alturaEstimada={ALTURA_ESTIMADA_ANALISE}>
            <EntradaAnimada>
              <AnaliseGrafica
                filtrosParaQuery={filtrosParaQuery}
                possuiFiltrosAtivos={possuiFiltrosAtivos}
                periodoAtivo={filtros.periodoPreset}
                onDefinirPeriodoPreset={definirPeriodoPreset}
                barraFiltros={
                  <BarraFiltros
                    bancos={bancos}
                    filtros={filtros}
                    possuiFiltrosAtivos={possuiFiltrosAtivos}
                    onAlternarBanco={alternarBanco}
                    onLimparBanco={limparFiltroBanco}
                    onAlternarCategoria={alternarCategoria}
                    onLimparCategoria={limparFiltroCategoria}
                    onDefinirPeriodoPreset={definirPeriodoPreset}
                    onAbrirPeriodoPersonalizado={() => setModalPeriodoAberto(true)}
                    onLimparTodos={limparTodosFiltros}
                  />
                }
              />
            </EntradaAnimada>
          </SecaoSobDemanda>
        </View>
      </View>

      <SeletorPeriodoPersonalizado
        visivel={modalPeriodoAberto}
        inicioIso={filtros.periodoInicioPersonalizado}
        fimIso={filtros.periodoFimPersonalizado}
        onConfirmar={handleConfirmarPeriodo}
        onFechar={() => setModalPeriodoAberto(false)}
      />
    </ScrollView>
  );
}