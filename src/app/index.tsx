import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, View } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Footer } from "../components/Footer";
import { PassosIniciais, EscolhaInicio } from "../components/Onboarding/PassosIniciais";
import { criarDadosExemplo } from "@/database/dadosExemplo";
import { useResetApp } from "@/context/ResetAppContext";
import { AberturaAnimada } from "../components/common/AberturaAnimada";
import { onboardingConcluido, marcarOnboardingConcluido } from "@/utils/onboardingFlag";

import { Home } from "../pages/home";
import { Transferencias } from "../pages/Transferencias";
import { Planejamento } from "../pages/Planejamento";
import { Perfil } from "../pages/Perfil";
import { ImportarExtrato } from "../pages/ImportarExtrato";
import { Agenda } from "../pages/Agenda";
import { MetasConcluidas } from "../pages/MetasConcluidas";
import { Recorrencias } from "../pages/Recorrencias";
import { Notificacoes } from "../pages/Notificacoes";
import { Categorias } from "../pages/Categorias";
import { Relatorio } from "../pages/Relatorio";
import { ouvirToqueEmNotificacao } from "@/database/notificacoes";
import { agendarAvisoRelatorioMensal } from "@/database/alertasAutomaticos";
import { usePerfil } from "@/context/PerfilContext";
import { TelaBloqueio } from "@/components/Bloqueio/TelaBloqueio";

import { useNavigation } from "@/context/NavigationContext";
import { MenuAcaoRapida, Acao } from "@/components/common/MenuAcaoRapida";
import { useNovaTransacao } from "@/context/NovaTransacaoContext";

// Depois de quanto tempo em segundo plano o app volta a pedir desbloqueio.
const TEMPO_PARA_REBLOQUEAR_MS = 60_000;

const Screens = {
  home: Home,
  transations: Transferencias,
  planejamento: Planejamento,
  user: Perfil,
  importarExtrato: ImportarExtrato,
  agenda: Agenda,
  metasConcluidas: MetasConcluidas,
  recorrencias: Recorrencias,
  notificacoes: Notificacoes,
  categorias: Categorias,
  relatorio: Relatorio,
};

// Abas do footer que ficam MONTADAS depois da primeira visita. Antes,
// toda troca de aba desmontava a tela anterior e montava a nova do zero
// (300–400ms de render no dev + uma cascata de queries/re-renders na
// Home) — por isso voltar para a Início "travava". Agora a aba visitada
// continua viva, só escondida (display: none). Ela continua recebendo as
// mudanças (tema, `versaoDados` após salvar uma transação, saldo), então
// ao voltar já está atualizada.
//
// Obs.: houve uma versão que CONGELAVA a aba escondida (react-freeze)
// para ela não renderizar em segundo plano. Não funcionou: mudanças de
// contexto feitas enquanto congelada não chegavam a componentes memo
// (transação nova não aparecia em "Últimas transações", tema ficava
// pela metade). Não voltar a congelar sem resolver isso.
// As demais telas (Agenda, Relatório…) são abertas raramente e seguem
// montando/desmontando como antes.
const ABAS_PERSISTENTES = ["home", "transations", "planejamento", "user"] as const;
type AbaPersistente = (typeof ABAS_PERSISTENTES)[number];

// Pré-carga (ver AppIndex): espera entre uma aba e a próxima, e quanto
// tempo dar para cada uma terminar suas queries antes de montar a próxima.
const ATRASO_ENTRE_PRE_CARGAS_MS = 800;
const TEMPO_AQUECIMENTO_MS = 2000;

function ehAbaPersistente(tela: string): tela is AbaPersistente {
  return (ABAS_PERSISTENTES as readonly string[]).includes(tela);
}

export default function AppIndex() {
  const insets = useSafeAreaInsets();
  const { activeScreen, navigate, goBack } = useNavigation();

  const [menuAcaoAberto, setMenuAcaoAberto] = useState(false);
  const {
    abrir: abrirNovaTransacao,
    abrirNovaMeta,
    abrirNovaContaAPagar,
  } = useNovaTransacao();
  const { remontarDados } = useResetApp();
  // Escolha feita nos passos iniciais ("importar" / "lançar"), executada
  // quando o app já estiver liberado (ver efeito mais abaixo).
  const [acaoInicialPendente, setAcaoInicialPendente] = useState<
    "importar" | "lancar" | null
  >(null);

  // Gate de primeira abertura: enquanto `null`, ainda estamos checando a
  // flag (não renderiza nada); `true` mostra o onboarding; `false` segue
  // para o app normal.
  const [precisaOnboarding, setPrecisaOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    let ativo = true;
    onboardingConcluido().then((concluido) => {
      if (ativo) setPrecisaOnboarding(!concluido);
    });
    return () => {
      ativo = false;
    };
  }, []);

  // Botão/gesto "voltar" do Android. Sem isto, como a navegação é
  // própria (não usa a pilha do expo-router), o voltar do sistema
  // fechava o app em QUALQUER tela — inclusive no meio da importação de
  // extrato. Agora: fora da Home, volta uma tela no histórico; na Home
  // (ou durante o onboarding), deixa o sistema tratar (sair do app).
  // Modais abertos não chegam aqui: o `onRequestClose` deles consome o
  // evento antes.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (precisaOnboarding !== false || activeScreen === "home") return false;
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [activeScreen, goBack, precisaOnboarding]);

  // Overlay de abertura (ver AberturaAnimada): ele mesmo libera a splash
  // nativa ao montar e anima a saída quando já sabemos o que mostrar
  // (onboarding ou app). A rede de segurança (timeout) fica no _layout.
  const [aberturaVisivel, setAberturaVisivel] = useState(true);

  // Bloqueio com biometria/PIN do aparelho (Perfil > Preferências). O
  // perfil precisa ter carregado antes de liberar a abertura — senão o
  // app apareceria um instante desbloqueado.
  const { perfil, carregando: carregandoPerfil } = usePerfil();
  const [desbloqueado, setDesbloqueado] = useState(false);
  const saiuEm = useRef<number | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "background") {
        saiuEm.current = Date.now();
      } else if (estado === "active" && saiuEm.current !== null) {
        if (Date.now() - saiuEm.current > TEMPO_PARA_REBLOQUEAR_MS) setDesbloqueado(false);
        saiuEm.current = null;
      }
    });
    return () => sub.remove();
  }, []);
  const mostrarBloqueio = precisaOnboarding === false && perfil.bloqueioAtivo && !desbloqueado;
  const handleDesbloquear = useCallback(() => setDesbloqueado(true), []);
  const handleFimAbertura = useCallback(() => setAberturaVisivel(false), []);

  // Com o app liberado (fora do onboarding): agenda o aviso do resumo
  // mensal (substitui o anterior) e passa a ouvir toques em notificações
  // que levam a uma tela (relatório, orçamento, metas).
  // `navigate` muda a cada troca de tela — guardado num ref para o
  // efeito não re-agendar nem re-assinar a cada navegação.
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);
  useEffect(() => {
    if (precisaOnboarding !== false) return;
    void agendarAvisoRelatorioMensal();
    return ouvirToqueEmNotificacao((destino) => {
      if (destino.tela === "relatorio") navigateRef.current("relatorio", { mesRelatorio: destino.mesAno });
      else navigateRef.current("planejamento", { planejamentoTab: destino.aba });
    });
  }, [precisaOnboarding]);

  const handleConcluirOnboarding = useCallback(
    async (escolha: EscolhaInicio) => {
      await marcarOnboardingConcluido();
      if (escolha === "exemplo") {
        // Exemplos entram no banco e os contextos releem tudo (a
        // remontagem também relê a flag já gravada e abre a Início).
        try {
          await criarDadosExemplo();
        } catch (e) {
          console.warn("[index] Falha ao criar dados de exemplo:", e);
        }
        remontarDados();
      } else {
        setAcaoInicialPendente(escolha);
      }
      setPrecisaOnboarding(false);
    },
    [remontarDados]
  );

  // Abas já visitadas (ordem de visita). Atualizado durante o render —
  // padrão "ajustar estado a partir de props" do React — para a aba
  // nova já entrar montada no mesmo commit da navegação.
  const [abasVisitadas, setAbasVisitadas] = useState<AbaPersistente[]>([]);
  if (ehAbaPersistente(activeScreen) && !abasVisitadas.includes(activeScreen)) {
    setAbasVisitadas([...abasVisitadas, activeScreen]);
  }

  // ---- Pré-carga das abas em segundo plano -----------------------------
  // Depois que a Home já apareceu (abertura e bloqueio fora da frente),
  // as outras abas são montadas UMA POR VEZ, escondidas, quando o app
  // fica ocioso. Cada uma tem um tempo ("aquecendo") para rodar suas
  // queries e renders iniciais antes de a próxima começar — assim não
  // empilham todas de uma vez. Assim a primeira visita a cada aba já
  // encontra a tela pronta, sem pesar a abertura do app.
  const [abaAquecendo, setAbaAquecendo] = useState<AbaPersistente | null>(null);
  const appLiberado = precisaOnboarding === false && !aberturaVisivel && !mostrarBloqueio;
  // Ação escolhida nos passos iniciais: roda só depois que a Início
  // apareceu (abrir o formulário no mesmo commit que desmonta os passos
  // iniciais atrapalhava a animação do Modal no Android).
  useEffect(() => {
    if (!appLiberado || !acaoInicialPendente) return;
    const timer = setTimeout(() => {
      if (acaoInicialPendente === "importar") navigate("importarExtrato");
      else abrirNovaTransacao();
      setAcaoInicialPendente(null);
    }, 400);
    return () => clearTimeout(timer);
  }, [appLiberado, acaoInicialPendente, navigate, abrirNovaTransacao]);

  const proximaParaPreCarregar = abasVisitadas.includes("home")
    ? ABAS_PERSISTENTES.find((aba) => !abasVisitadas.includes(aba))
    : undefined;

  useEffect(() => {
    if (!appLiberado || abaAquecendo !== null || !proximaParaPreCarregar) return;
    let idleId: number | null = null;
    const timer = setTimeout(() => {
      idleId = requestIdleCallback(() => {
        setAbasVisitadas((anteriores) =>
          anteriores.includes(proximaParaPreCarregar) ? anteriores : [...anteriores, proximaParaPreCarregar]
        );
        setAbaAquecendo(proximaParaPreCarregar);
      });
    }, ATRASO_ENTRE_PRE_CARGAS_MS);
    return () => {
      clearTimeout(timer);
      if (idleId !== null) cancelIdleCallback(idleId);
    };
  }, [appLiberado, abaAquecendo, proximaParaPreCarregar]);

  useEffect(() => {
    if (abaAquecendo === null) return;
    const timer = setTimeout(() => setAbaAquecendo(null), TEMPO_AQUECIMENTO_MS);
    return () => clearTimeout(timer);
  }, [abaAquecendo]);
  // Telas fora do footer continuam montando só enquanto ativas.
  const TelaAvulsa = ehAbaPersistente(activeScreen) ? null : Screens[activeScreen];

  // Telas que representam um fluxo guiado (não fazem parte do footer)
  // escondem a barra inferior, para não sugerir que dá pra trocar de
  // aba no meio do fluxo. "transations" agora é a lista completa de
  // transações (antiga TodasTransacoes), mas continua sendo uma aba
  // normal do footer — mantém o footer visível. "agenda" e
  // "metasConcluidas" seguem o mesmo padrão de "importarExtrato": são
  // acessadas a partir de outra tela (botão/link), não são abas
  // próprias. "Orçamento" NÃO entra aqui: é uma aba interna do
  // Planejamento (renderizada inline, igual "Metas"), então mantém
  // header + abas + footer visíveis.
  const TELAS_SEM_FOOTER: (keyof typeof Screens)[] = [
    "importarExtrato",
    "agenda",
    "metasConcluidas",
    "recorrencias",
    "notificacoes",
    "categorias",
    "relatorio",
  ];
  const mostrarFooter = !TELAS_SEM_FOOTER.includes(activeScreen);

  const handlePressAdicionar = useCallback(() => {
    setMenuAcaoAberto(true);
  }, []);

  // Cada opção do menu abre o formulário direto, de qualquer tela —
  // meta e conta a pagar vêm do NovaTransacaoProvider (global).
  const handleSelecionarAcao = useCallback(
    (acao: Acao) => {
      setMenuAcaoAberto(false);

      switch (acao) {
        case "novaTransacao":
          abrirNovaTransacao();
          break;
        case "importarExtrato":
          navigate("importarExtrato");
          break;
        // Abrem o formulário direto (antes só levavam ao Planejamento).
        case "novaMeta":
          abrirNovaMeta();
          break;
        case "novoCompromisso":
          abrirNovaContaAPagar();
          break;
      }
    },
    [navigate, abrirNovaTransacao, abrirNovaMeta, abrirNovaContaAPagar]
  );

  let conteudo;
  if (precisaOnboarding === null) {
    // Ainda checando a flag: só o fundo (o overlay de abertura cobre).
    conteudo = <View style={{ flex: 1 }} className="bg-main-background" />;
  } else if (precisaOnboarding) {
    conteudo = <PassosIniciais onConcluir={(e) => void handleConcluirOnboarding(e)} />;
  } else {
    conteudo = (
      <View
        style={{ flex: 1, paddingTop: insets.top }}
        className="bg-main-background"
      >
        <View style={{ flex: 1 }} className="p-6">
          {abasVisitadas.map((aba) => {
            const Tela = Screens[aba];
            const ativa = aba === activeScreen;
            return (
              // Aba inativa: escondida (display: none), preservando estado,
              // rolagem e filtros.
              <View key={aba} style={{ flex: 1, display: ativa ? "flex" : "none" }}>
                <Tela />
              </View>
            );
          })}
          {TelaAvulsa && <TelaAvulsa />}
        </View>

        {mostrarFooter && (
          <View pointerEvents="box-none" className="absolute bottom-0 left-0 right-0">
            <Footer
              activeScreen={activeScreen}
              onChangeScreen={navigate}
              onPressAdicionar={handlePressAdicionar}
              menuAcaoAberto={menuAcaoAberto}
            />
          </View>
        )}

        <MenuAcaoRapida
          visivel={menuAcaoAberto}
          onFechar={() => setMenuAcaoAberto(false)}
          onSelecionar={handleSelecionarAcao}
        />
        {/* NovaTransacaoModal agora é renderizado pelo NovaTransacaoProvider */}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {conteudo}
      {mostrarBloqueio && <TelaBloqueio onDesbloquear={handleDesbloquear} />}
      {aberturaVisivel && (
        <AberturaAnimada pronto={precisaOnboarding !== null && !carregandoPerfil} onFim={handleFimAbertura} />
      )}
    </View>
  );
}
