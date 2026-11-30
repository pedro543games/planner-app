import { createContext, useContext, useMemo, useReducer, ReactNode } from "react";

// Lista central das telas navegáveis do app. Adicionar uma tela nova
// (fora do footer) é só acrescentar aqui — nenhum componente que já
// usa useNavigation() precisa mudar.
export type ScreenType =
  | "home"
  | "transations"
  | "planejamento"
  | "user"
  | "importarExtrato"
  | "agenda"
  | "metasConcluidas"
  | "recorrencias"
  | "notificacoes"
  | "categorias"
  | "relatorio";

// Parâmetros opcionais que uma tela pode receber ao ser aberta. Cada
// tela decide se lê algum deles no seu próprio mount. Mantido enxuto de
// propósito — só o que já é usado.
export type NavigationParams = {
  // Aba inicial do Planejamento (ex: botão "Ver relatórios" da Home
  // abre direto na aba de análise de Orçamento).
  planejamentoTab?: "Resumo" | "Metas" | "Orçamento" | "Simulações";
  // Transações abre já filtrada em "sem categoria" (todo o período) —
  // atalho "Revisar agora" do fim da importação.
  transacoesSemCategoria?: boolean;
  // Mês ("aaaa-mm") que o Relatório abre — ex: toque no aviso do dia 1.
  mesRelatorio?: string;
};

// A navegação é dividida em TRÊS contextos para evitar re-renders à toa.
// Antes era um único objeto { activeScreen, params, navigate, goBack }:
// a cada troca de aba, TODO componente que usava useNavigation() — mesmo
// os que só chamam `navigate` num botão — re-renderizava, porque o
// objeto (e o próprio `navigate`, que dependia de activeScreen) mudava.
// Agora:
//  - ações (navigate/goBack): estáveis para sempre (dispatch do reducer);
//  - tela ativa: só quem precisa saber qual tela está aberta;
//  - params: só as telas que leem parâmetros de navegação.
type NavegacaoAcoes = {
  navigate: (screen: ScreenType, params?: NavigationParams) => void;
  goBack: () => void;
};

type EstadoNavegacao = {
  activeScreen: ScreenType;
  // params: lidos pela tela de destino. São trocados por um objeto novo
  // a cada navegação (vazio quando não há parâmetros).
  params: NavigationParams;
  // Histórico simples só para permitir "voltar" — suficiente para o
  // padrão de navegação atual do app (sem pilhas profundas).
  historico: ScreenType[];
};

type AcaoNavegacao =
  | { tipo: "navegar"; tela: ScreenType; params: NavigationParams }
  | { tipo: "voltar" };

const TELA_INICIAL: ScreenType = "home";

function reducerNavegacao(estado: EstadoNavegacao, acao: AcaoNavegacao): EstadoNavegacao {
  if (acao.tipo === "navegar") {
    return {
      activeScreen: acao.tela,
      params: acao.params,
      historico: [...estado.historico, estado.activeScreen],
    };
  }
  if (estado.historico.length === 0) {
    return { activeScreen: TELA_INICIAL, params: {}, historico: [] };
  }
  const historico = estado.historico.slice(0, -1);
  return { activeScreen: estado.historico[estado.historico.length - 1], params: {}, historico };
}

const AcoesContext = createContext<NavegacaoAcoes | null>(null);
const TelaAtivaContext = createContext<ScreenType | null>(null);
const ParamsContext = createContext<NavigationParams | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [estado, dispatch] = useReducer(reducerNavegacao, {
    activeScreen: TELA_INICIAL,
    params: {},
    historico: [],
  });

  // `dispatch` é estável, então este objeto é criado uma única vez.
  const acoes = useMemo<NavegacaoAcoes>(
    () => ({
      navigate: (tela, params = {}) => dispatch({ tipo: "navegar", tela, params }),
      goBack: () => dispatch({ tipo: "voltar" }),
    }),
    []
  );

  return (
    <AcoesContext.Provider value={acoes}>
      <TelaAtivaContext.Provider value={estado.activeScreen}>
        <ParamsContext.Provider value={estado.params}>{children}</ParamsContext.Provider>
      </TelaAtivaContext.Provider>
    </AcoesContext.Provider>
  );
}

function exigir<T>(valor: T | null, nome: string): T {
  if (valor === null) {
    throw new Error(`${nome} precisa ser usado dentro de um NavigationProvider`);
  }
  return valor;
}

/** Só navigate/goBack — NÃO re-renderiza quando a tela muda. Prefira este. */
export function useNavegacaoAcoes(): NavegacaoAcoes {
  return exigir(useContext(AcoesContext), "useNavegacaoAcoes");
}

/** Params da navegação atual (objeto novo a cada navegação). */
export function useNavegacaoParams(): NavigationParams {
  return exigir(useContext(ParamsContext), "useNavegacaoParams");
}

/** Só a tela ativa — para telas que mantêm estado escondidas e precisam saber se estão visíveis. */
export function useTelaAtiva(): ScreenType {
  return exigir(useContext(TelaAtivaContext), "useTelaAtiva");
}

/**
 * Tudo junto (tela ativa + params + ações). Re-renderiza a cada
 * navegação — use só onde precisa da tela ativa (ex.: app/index.tsx).
 */
export function useNavigation() {
  const acoes = useNavegacaoAcoes();
  const activeScreen = exigir(useContext(TelaAtivaContext), "useNavigation");
  const params = useNavegacaoParams();
  return { activeScreen, params, ...acoes };
}
