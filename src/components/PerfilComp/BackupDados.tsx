import { memo, useCallback, useMemo, useState } from "react";
import { MenuItem } from "./MenuItem";
import { SecaoPerfil, haQuanto } from "./SecaoPerfil";
import { usePerfil } from "@/context/PerfilContext";
import { useCotacoes } from "@/context/CotacoesContext";
import { useTaxas } from "@/context/TaxasContext";
import { useResetApp } from "@/context/ResetAppContext";
import { apagarDadosExemplo, existemDadosExemplo } from "@/database/dadosExemplo";
import { useDialogo } from "@/context/DialogoContext";
import {
  exportarBackupParaArquivo,
  escolherEValidarBackup,
  aplicarBackup,
} from "@/utils/backupArquivo";

function formatarDataArquivo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "data desconhecida";
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

/**
 * Grupo "Seus dados": backup (exportar/restaurar, com a data do último
 * export como lembrete) e a atualização de cotações e taxas.
 */
function BackupDadosBase() {
  const { perfil, atualizarPerfil } = usePerfil();

  const { remontarDados } = useResetApp();
  const { confirmar, avisar } = useDialogo();

  const [exportando, setExportando] = useState(false);
  const [importando, setImportando] = useState(false);
  const ocupado = exportando || importando;

  const handleExportar = useCallback(async () => {
    if (ocupado) return;
    // Exemplos ("Só olhar primeiro") não podem ir para o backup como se
    // fossem dados reais — pede para apagar antes.
    if (await existemDadosExemplo()) {
      const apagar = await confirmar({
        titulo: "Há dados de exemplo no app",
        mensagem:
          "Apague os exemplos antes de fazer o backup, para ele ter só os seus dados. O que você lançou ou importou não é afetado.",
        textoConfirmar: "Apagar exemplos",
        destrutivo: true,
      });
      if (apagar) {
        await apagarDadosExemplo();
        remontarDados();
      }
      return;
    }
    setExportando(true);
    try {
      const r = await exportarBackupParaArquivo();
      if (r.status === "ok") {
        // Registra para o "Último backup: há X dias". Falha aqui não
        // invalida o backup que já foi gerado — só loga.
        await atualizarPerfil({
          ultimoBackupEm: new Date().toISOString(),
        }).catch((e) =>
          console.warn("[BackupDados] Falha ao registrar data do backup:", e),
        );
      } else if (r.status === "indisponivel") {
        await avisar({
          titulo: "Indisponível",
          mensagem:
            "O compartilhamento de arquivos não está disponível neste aparelho.",
        });
      } else if (r.status === "erro") {
        await avisar({
          titulo: "Não foi possível exportar",
          mensagem: r.mensagem,
        });
      }
      // "ok" e "cancelado" não precisam de aviso — a própria folha de
      // compartilhamento já deu o retorno visual.
    } finally {
      setExportando(false);
    }
  }, [ocupado, avisar, atualizarPerfil, confirmar, remontarDados]);

  const handleImportar = useCallback(async () => {
    if (ocupado) return;
    setImportando(true);
    try {
      const escolha = await escolherEValidarBackup();

      if (escolha.status === "cancelado") return;
      if (escolha.status === "arquivo_invalido") {
        await avisar({
          titulo: "Arquivo inválido",
          mensagem: escolha.mensagem,
        });
        return;
      }
      if (escolha.status === "erro") {
        await avisar({
          titulo: "Não foi possível ler o arquivo",
          mensagem: escolha.mensagem,
        });
        return;
      }

      const { arquivo, totalLinhas } = escolha;

      const ok = await confirmar({
        titulo: "Restaurar backup",
        mensagem:
          `Este backup foi gerado em ${formatarDataArquivo(arquivo.geradoEm)} e contém ${totalLinhas} registro(s).\n\n` +
          "Restaurar vai APAGAR todos os dados atuais deste aparelho e substituí-los pelos do backup. Não é possível desfazer.",
        textoConfirmar: "Restaurar",
        destrutivo: true,
      });
      if (!ok) return;

      const r = await aplicarBackup(arquivo);
      if (r.status === "ok") {
        remontarDados();
        await avisar({
          titulo: "Backup restaurado",
          mensagem: `${r.totalLinhas} registro(s) restaurados.`,
        });
      } else {
        await avisar({
          titulo: "Não foi possível restaurar",
          mensagem: r.mensagem,
        });
      }
    } finally {
      setImportando(false);
    }
  }, [ocupado, remontarDados, confirmar, avisar]);

  // --- Cotações e taxas (antes ficava em "Suporte e informações") ---
  const {
    atualizando: atualizandoCotacoes,
    ultimaAtualizacao: ultimaCotacoes,
    atualizarAgora: atualizarCotacoes,
  } = useCotacoes();
  const {
    atualizando: atualizandoTaxas,
    ultimaAtualizacao: ultimaTaxas,
    atualizarAgora: atualizarTaxas,
  } = useTaxas();
  const sincronizando = atualizandoCotacoes || atualizandoTaxas;

  // Usa o dado MAIS ANTIGO entre câmbio e juros — "atualizado há X" só
  // é verdade se os dois foram atualizados nesse intervalo.
  const subtituloSync = useMemo(() => {
    if (sincronizando) return "Sincronizando...";
    const candidatos = [ultimaCotacoes, ultimaTaxas].filter(
      Boolean,
    ) as string[];
    if (candidatos.length === 0) return "Toque para sincronizar";
    const maisAntigo = candidatos.sort()[0];
    return `Câmbio e juros · atualizado ${haQuanto(maisAntigo)}`;
  }, [sincronizando, ultimaCotacoes, ultimaTaxas]);

  const handleSincronizar = useCallback(() => {
    if (sincronizando) return;
    void Promise.allSettled([atualizarCotacoes(), atualizarTaxas()]);
  }, [sincronizando, atualizarCotacoes, atualizarTaxas]);

  // O Unify guarda tudo só no aparelho: o subtítulo do export lembra
  // há quanto tempo foi o último (ou que nunca foi feito).
  const subtituloExportar = exportando
    ? "Gerando arquivo..."
    : perfil.ultimoBackupEm
      ? `Último backup: ${haQuanto(perfil.ultimoBackupEm)}`
      : "Nenhum backup ainda — seus dados ficam só aqui";

  return (
    <SecaoPerfil titulo="Seus dados">
      <MenuItem
        icone="download-outline"
        titulo="Exportar backup"
        subtitulo={subtituloExportar}
        onPress={handleExportar}
      />
      <MenuItem
        icone="cloud-upload-outline"
        titulo="Restaurar de um arquivo"
        subtitulo={importando ? "Restaurando..." : "Substitui os dados atuais"}
        onPress={handleImportar}
      />
      <MenuItem
        icone="sync-outline"
        titulo="Cotações e taxas"
        subtitulo={subtituloSync}
        onPress={handleSincronizar}
        isLast
      />
    </SecaoPerfil>
  );
}

export const BackupDados = memo(BackupDadosBase);
