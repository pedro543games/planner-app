import { useEffect, useState } from "react";
import { useTransacoes } from "@/context/TransacoesContext";
import { useLimitesOrcamento } from "@/context/LimitesOrcamentoContext";
import { EstadoInicial, obterEstadoInicial } from "@/database/dadosExemplo";

/**
 * Estado de "usuário novo": quantas transações REAIS existem (sem os
 * exemplos), se há exemplos no banco e se algum limite foi definido.
 * Lido do próprio banco (não de uma flag) — assim continua certo depois
 * de apagar dados, restaurar backup ou apagar os exemplos. Recarrega
 * quando as transações ou os limites mudam.
 *
 * `null` enquanto carrega: quem usa não mostra nada até saber.
 */
export function useEstadoInicial(): EstadoInicial | null {
  const { versaoDados } = useTransacoes();
  const limites = useLimitesOrcamento();
  const [estado, setEstado] = useState<EstadoInicial | null>(null);

  useEffect(() => {
    let ativo = true;
    obterEstadoInicial()
      .then((e) => {
        if (ativo) setEstado(e);
      })
      .catch((e) => console.warn("[useEstadoInicial] Falha ao ler:", e));
    return () => {
      ativo = false;
    };
  }, [versaoDados, limites]);

  return estado;
}
