import { memo, useCallback, useEffect, useState } from "react";
import { CategoriaId, obterCategoriaPorId } from "@/database/categorias";
import { LimiteCategoria } from "@/database/limitesCategoriaQueries";
import { dataIsoParaBR } from "@/utils/dateUtils";
import { SeletorCategoria } from "@/components/common/SeletorCategoria";
import {
  FolhaFormulario,
  AvisoFolha,
  GrupoLinhas,
  LinhaCampo,
  ValorDestaque,
} from "@/components/common/FolhaFormulario";
import { useDialogo } from "@/context/DialogoContext";

type Props = {
  visivel: boolean;
  mesAno: string; // "aaaa-mm" — só para rótulo
  limiteEditando: LimiteCategoria | null;
  // Categorias que já têm limite no mês — escondidas ao adicionar.
  categoriasComLimite: CategoriaId[];
  onFechar: () => void;
  onSalvar: (categoriaId: CategoriaId, valorLimite: number) => Promise<void>;
  onExcluir: (categoriaId: CategoriaId) => Promise<void>;
};

function rotuloMes(mesAno: string): string {
  // Reaproveita o formatador ISO -> BR usando o primeiro dia do mês.
  const br = dataIsoParaBR(`${mesAno}-01`); // "01/mm/aaaa"
  const [, mes, ano] = br.split("/");
  return `${mes}/${ano}`;
}

function DefinirLimiteCategoriaModalBase({
  visivel,
  mesAno,
  limiteEditando,
  categoriasComLimite,
  onFechar,
  onSalvar,
  onExcluir,
}: Props) {
  const { confirmar, avisar } = useDialogo();

  const [categoriaId, setCategoriaId] = useState<CategoriaId | null>(null);
  // Em reais (o ValorDestaque cuida da digitação em centavos).
  const [valorNumerico, setValorNumerico] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  const editando = limiteEditando !== null;

  useEffect(() => {
    if (!visivel) return;

    if (limiteEditando) {
      setCategoriaId(limiteEditando.categoriaId);
      setValorNumerico(Math.round(limiteEditando.valorLimite * 100) / 100);
    } else {
      setCategoriaId(null);
      setValorNumerico(0);
    }
  }, [visivel, limiteEditando]);

  const formularioValido = categoriaId !== null && valorNumerico > 0;
  const ocupado = salvando || excluindo;

  const handleSalvar = useCallback(async () => {
    if (!formularioValido || !categoriaId || salvando) return;

    setSalvando(true);
    try {
      await onSalvar(categoriaId, valorNumerico);
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao salvar o limite. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    formularioValido,
    categoriaId,
    salvando,
    valorNumerico,
    onSalvar,
    onFechar,
    avisar,
  ]);

  const handleExcluir = useCallback(async () => {
    if (!limiteEditando) return;
    const nome =
      obterCategoriaPorId(limiteEditando.categoriaId)?.nome ?? "esta categoria";

    const ok = await confirmar({
      titulo: "Excluir limite",
      mensagem: `Remover o limite de "${nome}" em ${rotuloMes(mesAno)}? Outros meses não são afetados.`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;

    setExcluindo(true);
    try {
      await onExcluir(limiteEditando.categoriaId);
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível excluir",
        mensagem: "Ocorreu um erro ao excluir o limite. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
    }
  }, [limiteEditando, mesAno, onExcluir, onFechar, confirmar, avisar]);

  const categoriaFixa = editando
    ? obterCategoriaPorId(limiteEditando.categoriaId)
    : null;

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo={editando ? "Editar limite" : "Novo limite"}
      ocupado={ocupado}
      onExcluir={editando ? handleExcluir : undefined}
      rotuloExcluir="Excluir limite"
      textoSalvar={
        excluindo ? "Excluindo..." : salvando ? "Salvando..." : "Salvar limite"
      }
      onSalvar={handleSalvar}
      salvarDesabilitado={!formularioValido}
    >
      {/* CATEGORIA — fixa quando editando (não dá pra trocar a categoria de um limite existente) */}
      <GrupoLinhas>
        {editando && categoriaFixa ? (
          <LinhaCampo
            icone={categoriaFixa.icone}
            cor={categoriaFixa.cor}
            rotulo="Categoria"
            valor={categoriaFixa.nome}
            ultima
          />
        ) : (
          <SeletorCategoria
            variante="linha"
            categoriaSelecionada={categoriaId}
            onSelecionar={setCategoriaId}
            permitirSemCategoria={false}
            categoriasOcultas={categoriasComLimite}
            desabilitado={ocupado}
            ultima
          />
        )}
      </GrupoLinhas>

      <ValorDestaque
        rotulo={`Limite para ${rotuloMes(mesAno)}`}
        valor={valorNumerico}
        onChange={setValorNumerico}
        desabilitado={ocupado}
      />

      <AvisoFolha icone="speedometer-outline">
        Teto de gasto do mês. Só acompanhamento — não bloqueia lançamentos.
      </AvisoFolha>
    </FolhaFormulario>
  );
}

export const DefinirLimiteCategoriaModal = memo(
  DefinirLimiteCategoriaModalBase,
);
