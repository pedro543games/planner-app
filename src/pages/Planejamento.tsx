import {
  ComponentRef,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { CabecalhoAba, BotaoCabecalho } from "@/components/common/CabecalhoAba";
import { Animated, Easing, ScrollView, View } from "react-native";

import {
  PlanejamentoTabs,
  PlanejamentoTab,
  TABS_PLANEJAMENTO,
} from "@/components/PlanejamentoComp/PlanejamentoTabs";
import { ResumoPlanejamento } from "@/components/PlanejamentoComp/resumo/ResumoPlanejamento";
import { MinhasMetas } from "@/components/PlanejamentoComp/MinhasMetas";
import { OrcamentoResumo } from "@/components/OrcamentoComp/OrcamentoResumo";
import { SimulacoesResumo } from "@/components/SimulacoesComp/SimulacoesResumo";
import {
  useNavegacaoAcoes,
  useNavegacaoParams,
  useTelaAtiva,
} from "@/context/NavigationContext";

// Espera depois que o Planejamento aparece (e entre uma aba e outra)
// antes de pré-carregar a próxima aba interna escondida.
const ATRASO_PRE_CARGA_ABA_MS = 1200;

/**
 * Camada de uma aba interna. Escondida = display: none (continua
 * montada e recebendo contexto). Ao virar a ativa, o conteúdo entra
 * com um fade curto subindo 8px — sem remontar nada.
 */
function PainelAba({
  ativa,
  children,
}: {
  ativa: boolean;
  children: ReactNode;
}) {
  const progresso = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (!ativa) return;
    progresso.setValue(0);
    const animacao = Animated.timing(progresso, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animacao.start();
    return () => animacao.stop();
  }, [ativa, progresso]);

  const translateY = progresso.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View
      style={{
        display: ativa ? "flex" : "none",
        opacity: progresso,
        transform: [{ translateY }],
      }}
    >
      {children}
    </Animated.View>
  );
}

export function Planejamento() {
  const { navigate } = useNavegacaoAcoes();
  const params = useNavegacaoParams();

  // Aba inicial: normalmente "Resumo", mas quem navega até aqui pode
  // pedir outra (ex: "Ver relatórios" na Home abre em "Orçamento").
  const [activeTab, setActiveTab] = useState<PlanejamentoTab>(
    params.planejamentoTab ?? "Resumo",
  );

  // Esta aba fica montada entre navegações (ver ABAS_PERSISTENTES em
  // app/index.tsx): o valor inicial acima só vale na primeira visita.
  // Numa navegação posterior que peça uma aba específica, troca para
  // ela. `params` é um objeto novo a cada navegação.
  const [paramsAplicados, setParamsAplicados] = useState(params);
  if (params !== paramsAplicados) {
    setParamsAplicados(params);
    if (params.planejamentoTab) setActiveTab(params.planejamentoTab);
  }


  // Todas as abas (inclusive "Orçamento") são renderizadas INLINE aqui,
  // sem sair do Planejamento — assim o header e a barra de abas
  // continuam visíveis, igual acontece com "Metas". "Orçamento" tem
  // pasta de componentes própria (OrcamentoComp/), mas o painel em si
  // (<OrcamentoResumo />) entra na árvore como qualquer outra aba.
  const handleChangeTab = useCallback((tab: PlanejamentoTab) => {
    setActiveTab(tab);
  }, []);

  // ---- Abas internas mantidas vivas ------------------------------------
  // Antes só a aba ativa ficava montada: cada troca desmontava a atual e
  // montava a nova do zero (queries + render inicial) — o mesmo "delay"
  // que existia entre as telas do footer. Agora, igual ao app/index.tsx,
  // a aba visitada fica montada e só é ESCONDIDA (display: none), sem
  // congelar: ela continua recebendo contexto (tema claro/escuro,
  // transação nova, meta editada), então nada fica desatualizado.
  // Bônus: o que foi digitado numa simulação sobrevive à troca de aba.
  const [abasVisitadas, setAbasVisitadas] = useState<PlanejamentoTab[]>([
    activeTab,
  ]);
  if (!abasVisitadas.includes(activeTab)) {
    setAbasVisitadas([...abasVisitadas, activeTab]);
  }

  // Pré-carga: com o Planejamento NA FRENTE (não enquanto ele mesmo está
  // sendo pré-carregado escondido pelo app/index.tsx), as abas que
  // faltam são montadas uma por vez, escondidas, quando o app fica
  // ocioso — a primeira visita a cada uma já encontra tudo pronto.
  const telaVisivel = useTelaAtiva() === "planejamento";
  const proximaParaPreCarregar = TABS_PLANEJAMENTO.find(
    (aba) => !abasVisitadas.includes(aba),
  );
  useEffect(() => {
    if (!telaVisivel || !proximaParaPreCarregar) return;
    let idleId: number | null = null;
    const timer = setTimeout(() => {
      idleId = requestIdleCallback(() => {
        setAbasVisitadas((ant) =>
          ant.includes(proximaParaPreCarregar)
            ? ant
            : [...ant, proximaParaPreCarregar],
        );
      });
    }, ATRASO_PRE_CARGA_ABA_MS);
    return () => {
      clearTimeout(timer);
      if (idleId !== null) cancelIdleCallback(idleId);
    };
  }, [telaVisivel, proximaParaPreCarregar]);

  // A barra de abas fica FIXA no topo ao rolar (stickyHeaderIndices).
  // Trocar de aba com a página rolada para baixo deixaria a aba nova
  // aberta "no meio": aí rolamos de volta até o ponto em que a barra
  // encosta no topo — o conteúdo novo começa logo abaixo dela, e o
  // cabeçalho do Planejamento continua escondido (sem pulo grande).
  const rolagemRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const rolagemY = useRef(0);
  const alturaCabecalho = useRef(0);
  useEffect(() => {
    if (rolagemY.current > alturaCabecalho.current) {
      rolagemRef.current?.scrollTo({
        y: alturaCabecalho.current,
        animated: false,
      });
    }
  }, [activeTab]);

  // Navega para a Agenda — página separada do Planejamento, com
  // calendário mensal de compromissos/metas. Não é uma aba do
  // PlanejamentoTabs de propósito: é uma tela própria, acessada pelo
  // botão do header e pelos links do Resumo.
  const handleAbrirAgenda = useCallback(() => {
    navigate("agenda");
  }, [navigate]);

  return (
    <ScrollView
      ref={rolagemRef}
      className="flex-1"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 100, gap: 16 }}
      scrollEventThrottle={32}
      onScroll={(e) => {
        rolagemY.current = e.nativeEvent.contentOffset.y;
      }}
      // Filho 1 = barra de abas: gruda no topo ao rolar. Por isso os
      // três blocos (cabeçalho, abas, conteúdo) são filhos DIRETOS do
      // ScrollView, e o espaçamento vem do `gap` do contentContainer.
      stickyHeaderIndices={[1]}
      // Sem removeClippedSubviews: no Android ele pode recortar o
      // cabeçalho fixo (some ao rolar), e aqui não é uma lista longa.
    >
      <CabecalhoAba
        titulo="Planejamento"
        subtitulo="Organize suas metas e tenha controle do seu futuro financeiro."
        direita={
          <BotaoCabecalho
            icone="calendar-outline"
            onPress={handleAbrirAgenda}
            rotulo="Abrir agenda"
          />
        }
      />

      {/* Fundo sólido: ao grudar no topo, o conteúdo passa POR BAIXO
            da barra em vez de aparecer através dela. */}
      <View
        className="bg-main-background pt-1"
        onLayout={(e) => {
          alturaCabecalho.current = e.nativeEvent.layout.y;
        }}
      >
        <PlanejamentoTabs activeTab={activeTab} onChangeTab={handleChangeTab} />
      </View>

      {/* Uma "camada" por aba visitada (ou pré-carregada), na ordem fixa
          das abas. Só a ativa aparece; as outras ficam montadas e
          escondidas — ver abasVisitadas acima. */}
      <View>
        {abasVisitadas.includes("Resumo") && (
          <PainelAba ativa={activeTab === "Resumo"}>
            <ResumoPlanejamento
              onIrParaAba={handleChangeTab}
              onAbrirAgenda={handleAbrirAgenda}
            />
          </PainelAba>
        )}
        {abasVisitadas.includes("Metas") && (
          <PainelAba ativa={activeTab === "Metas"}>
            <MinhasMetas />
          </PainelAba>
        )}
        {abasVisitadas.includes("Orçamento") && (
          <PainelAba ativa={activeTab === "Orçamento"}>
            <OrcamentoResumo />
          </PainelAba>
        )}
        {abasVisitadas.includes("Simulações") && (
          <PainelAba ativa={activeTab === "Simulações"}>
            <SimulacoesResumo />
          </PainelAba>
        )}
      </View>
    </ScrollView>
  );
}
