import { createContext, useCallback, useContext, useMemo, useState, ReactNode } from "react";
import { NovaTransacaoModal } from "@/components/TransacoesComp/NovaTransacaoModal";
import { EditarMetaModal } from "@/components/PlanejamentoComp/EditarMetaModal";
import { EditarCompromissoModal } from "@/components/PlanejamentoComp/EditarCompromissoModal";
import { useMetas } from "@/context/MetasContext";
import { useCompromissos } from "@/context/CompromissosContext";
import { CamposMeta } from "@/database/metasQueries";
import { CamposCompromisso } from "@/database/compromissosQueries";

/**
 * Controla o modal global de criação manual de transação. Antes o
 * estado ficava em app/index.tsx e só o MenuAcaoRapida conseguia
 * abri-lo; agora qualquer componente (ex: o botão "Adicionar
 * transação" das Últimas transações) chama abrir() via este hook.
 *
 * O próprio provider renderiza o <NovaTransacaoModal>, então ele fica
 * disponível em toda a árvore sem cada tela precisar montar o modal.
 */
type NovaTransacaoContextValue = {
  visivel: boolean;
  abrir: () => void;
  fechar: () => void;
  /** Formulário de nova meta, de qualquer tela (menu +, Primeiros passos). */
  abrirNovaMeta: () => void;
  /** Formulário de nova conta a pagar, de qualquer tela. */
  abrirNovaContaAPagar: () => void;
};

const NovaTransacaoContext = createContext<NovaTransacaoContextValue | null>(null);

export function NovaTransacaoProvider({ children }: { children: ReactNode }) {
  const [visivel, setVisivel] = useState(false);

  const abrir = useCallback(() => setVisivel(true), []);
  const fechar = useCallback(() => setVisivel(false), []);


  // Nova meta / nova conta a pagar direto daqui: antes o menu + só
  // levava ao Planejamento e a pessoa tinha que achar o botão lá.
  const [metaVisivel, setMetaVisivel] = useState(false);
  const [contaVisivel, setContaVisivel] = useState(false);
  const abrirNovaMeta = useCallback(() => setMetaVisivel(true), []);
  const abrirNovaContaAPagar = useCallback(() => setContaVisivel(true), []);
  const { adicionarMeta } = useMetas();
  const { adicionarCompromisso } = useCompromissos();
  const salvarMeta = useCallback(
    async (_id: string | null, campos: CamposMeta) => {
      await adicionarMeta(campos);
    },
    [adicionarMeta]
  );
  const salvarConta = useCallback(
    async (_id: string | null, campos: CamposCompromisso) => {
      await adicionarCompromisso(campos);
    },
    [adicionarCompromisso]
  );

  const value = useMemo(
    () => ({ visivel, abrir, fechar, abrirNovaMeta, abrirNovaContaAPagar }),
    [visivel, abrir, fechar, abrirNovaMeta, abrirNovaContaAPagar]
  );

  return (
    <NovaTransacaoContext.Provider value={value}>
      {children}
      <NovaTransacaoModal visivel={visivel} onFechar={fechar} />
      <EditarMetaModal
        visivel={metaVisivel}
        metaEditando={null}
        onFechar={() => setMetaVisivel(false)}
        onSalvar={salvarMeta}
      />
      <EditarCompromissoModal
        visivel={contaVisivel}
        compromissoEditando={null}
        onFechar={() => setContaVisivel(false)}
        onSalvar={salvarConta}
      />
    </NovaTransacaoContext.Provider>
  );
}

export function useNovaTransacao() {
  const context = useContext(NovaTransacaoContext);
  if (!context) {
    throw new Error("useNovaTransacao precisa ser usado dentro de um NovaTransacaoProvider");
  }
  return context;
}
