import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { useTransacoes } from "@/context/TransacoesContext";
import {
  listarContasComSaldo,
  criarContaSimples,
  atualizarTransferencia,
  excluirTransferencia,
  desfazerTransferencia,
  ContaComSaldo,
} from "@/database/contasQueries";

/**
 * Contas (tabela `bancos`) com saldo — alimenta os filtros por banco, o
 * card de saldo da Início e os seletores de conta.
 *
 * A tela "Minhas contas" (contas personalizadas, cartões, ajuste de
 * saldo e transferências) foi removida antes da publicação. Sobrou:
 * - `criarConta`: só nome, usada no import de OFX de banco fora do
 *   catálogo;
 * - editar/excluir/desfazer transferência: para quem já tem
 *   transferências salvas da versão de teste (ver SecaoTransferencia).
 *
 * Fica DENTRO do TransacoesProvider: recarrega os saldos sempre que
 * `versaoDados` sobe (qualquer transação criada/editada/excluída), e
 * toda escrita daqui que mexe em transações chama `recarregar()` do
 * TransacoesContext — assim Home, listas e gráficos reconsultam sozinhos.
 */
type ContasContextValue = {
  contas: ContaComSaldo[]; // todas, inclusive arquivadas
  contasAtivas: ContaComSaldo[]; // para seletores (sem arquivadas)
  carregando: boolean;
  obterConta: (id: string) => ContaComSaldo | undefined;
  recarregarContas: () => Promise<void>;
  criarConta: (nome: string) => Promise<string>;
  editarTransferencia: (transferenciaId: string, campos: { valor: number; data: string; nome?: string }) => Promise<void>;
  excluirTransferencia: (transferenciaId: string) => Promise<void>;
  desfazerTransferencia: (transferenciaId: string) => Promise<void>;
};

const ContasContext = createContext<ContasContextValue | null>(null);

export function ContasProvider({ children }: { children: ReactNode }) {
  const { versaoDados, recarregar, carregando: carregandoBancos } = useTransacoes();
  const [contas, setContas] = useState<ContaComSaldo[]>([]);
  const [carregando, setCarregando] = useState(true);
  // Versão própria para escritas que não passam por transações (criar
  // conta) — evita sinalizar mudança de transação à toa.
  const [versaoContas, setVersaoContas] = useState(0);

  useEffect(() => {
    // Os bancos do catálogo só existem depois que o TransacoesProvider
    // termina garantirBancosSuportados.
    if (carregandoBancos) return;
    let ativo = true;
    listarContasComSaldo()
      .then((lista) => {
        if (ativo) setContas(lista);
      })
      .catch((e) => console.warn("[ContasContext] Falha ao carregar contas:", e))
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [versaoDados, versaoContas, carregandoBancos]);

  const recarregarContas = useCallback(async () => {
    setVersaoContas((v) => v + 1);
  }, []);

  const contasAtivas = useMemo(() => contas.filter((c) => !c.arquivada), [contas]);
  const obterConta = useCallback((id: string) => contas.find((c) => c.id === id), [contas]);

  const value = useMemo<ContasContextValue>(
    () => ({
      contas,
      contasAtivas,
      carregando,
      obterConta,
      recarregarContas,
      criarConta: async (nome) => {
        const id = await criarContaSimples(nome);
        await recarregarContas();
        return id;
      },
      editarTransferencia: async (transferenciaId, campos) => {
        await atualizarTransferencia(transferenciaId, campos);
        await recarregar();
      },
      excluirTransferencia: async (transferenciaId) => {
        await excluirTransferencia(transferenciaId);
        await recarregar();
      },
      desfazerTransferencia: async (transferenciaId) => {
        await desfazerTransferencia(transferenciaId);
        await recarregar();
      },
    }),
    [contas, contasAtivas, carregando, obterConta, recarregarContas, recarregar]
  );

  return <ContasContext.Provider value={value}>{children}</ContasContext.Provider>;
}

export function useContas() {
  const context = useContext(ContasContext);
  if (!context) throw new Error("useContas precisa ser usado dentro de um ContasProvider");
  return context;
}
