import { useThemeColors } from "@/theme/useThemeColors";
import { View } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import { useTransacoes } from "@/context/TransacoesContext";
import { SeletorData } from "@/components/common/SeletorData";
import { SeletorCategoria } from "@/components/common/SeletorCategoria";
import { CategoriaId, obterCategoriaPorId } from "@/database/categorias";
import { SeletorConta } from "@/components/ContasComp/SeletorConta";
import { ContaComSaldo } from "@/database/contasQueries";
import { dataHojeIso } from "@/utils/dateUtils";
import {
  AvisoFolha,
  FolhaFormulario,
  CampoTextoFolha,
  GrupoLinhas,
  Segmentado,
  ValorDestaque,
} from "@/components/common/FolhaFormulario";
import { useDialogo } from "@/context/DialogoContext";

type Props = {
  visivel: boolean;
  onFechar: () => void;
};

/**
 * Criação manual de transação. Formulário único (sem passos), com os
 * campos essenciais: banco, nome, valor, data — mais o tipo
 * (entrada/saída) e a categoria. O detalhe/subtítulo antigo foi
 * removido; quando vazio, cai no nome da categoria.
 *
 * A conta é escolhida entre as contas ativas (bancos do catálogo e as
 * criadas na versão de teste, se existirem), ver SeletorConta.
 */
function NovaTransacaoModalBase({ visivel, onFechar }: Props) {
  const colors = useThemeColors();
  const { avisar } = useDialogo();

  const { adicionarTransacao } = useTransacoes();

  const [conta, setConta] = useState<ContaComSaldo | null>(null);
  const [nome, setNome] = useState("");
  // Em reais (o ValorDestaque cuida da digitação em centavos).
  const [valorNumerico, setValorNumerico] = useState(0);
  const [tipo, setTipo] = useState<"entrada" | "saida">("saida");
  const [dataIso, setDataIso] = useState<string | null>(dataHojeIso());
  const [categoriaId, setCategoriaId] = useState<CategoriaId | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!visivel) return;
    setConta(null);
    setNome("");
    setValorNumerico(0);
    setTipo("saida");
    setDataIso(dataHojeIso());
    setCategoriaId(null);
    setSalvando(false);
  }, [visivel]);

  const formularioValido =
    !!conta && nome.trim().length > 0 && valorNumerico > 0 && !!dataIso;

  const handleSalvar = useCallback(async () => {
    if (!formularioValido || !conta || !dataIso || salvando) return;

    setSalvando(true);
    try {
      const categoria = obterCategoriaPorId(categoriaId);
      await adicionarTransacao({
        nome: nome.trim(),
        subtitulo: categoria?.nome || "Outros",
        valor: valorNumerico,
        tipo,
        data: dataIso,
        banco: { sigla: conta.sigla, cor: conta.cor },
        bancoId: conta.id,
        status: "concluida",
        categoriaIcone: categoria?.icone,
        categoriaId,
      });
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao criar a transação. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    formularioValido,
    conta,
    dataIso,
    salvando,
    nome,
    valorNumerico,
    tipo,
    categoriaId,
    adicionarTransacao,
    onFechar,
    avisar,
  ]);

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo="Nova transação"
      ocupado={salvando}
      textoSalvar={salvando ? "Salvando..." : "Salvar transação"}
      onSalvar={handleSalvar}
      salvarDesabilitado={!formularioValido}
    >
      {/* TIPO primeiro: define a cor do valor */}
      <Segmentado
        opcoes={[
          {
            valor: "saida",
            rotulo: "Saída",
            cor: colors["error-color"],
            icone: "arrow-down",
          },
          {
            valor: "entrada",
            rotulo: "Entrada",
            cor: colors["sucess-color"],
            icone: "arrow-up",
          },
        ]}
        valor={tipo}
        onChange={setTipo}
        desabilitado={salvando}
      />

      {/* VALOR em destaque */}
      <ValorDestaque
        rotulo="Valor"
        valor={valorNumerico}
        onChange={setValorNumerico}
        cor={tipo === "saida" ? colors["error-color"] : colors["sucess-color"]}
        desabilitado={salvando}
      />

      {/* NOME */}
      <CampoTextoFolha
        value={nome}
        onChangeText={setNome}
        placeholder="Nome (ex.: Mercado, Salário...)"
        editable={!salvando}
        accessibilityLabel="Nome da transação"
      />

      {/* CATEGORIA · CONTA · DATA */}
      <View className="mt-3">
        <GrupoLinhas>
          <SeletorCategoria
            variante="linha"
            categoriaSelecionada={categoriaId}
            onSelecionar={setCategoriaId}
            desabilitado={salvando}
          />
          <SeletorConta
            variante="linha"
            label="Conta"
            contaId={conta?.id ?? null}
            onSelecionar={setConta}
            desabilitado={salvando}
          />
          <SeletorData
            marcarDias="transacoes"
            variante="linha"
            atalhos
            label="Data"
            valorIso={dataIso}
            onChange={setDataIso}
            ultima
          />
        </GrupoLinhas>
      </View>

      {/* Data depois de hoje: provável erro de toque — avisa, não bloqueia. */}
      {dataIso !== null && dataIso > dataHojeIso() && (
        <View className="mt-2">
          <AvisoFolha icone="alert-circle-outline">
            Data no futuro — confira antes de salvar.
          </AvisoFolha>
        </View>
      )}
    </FolhaFormulario>
  );
}

export const NovaTransacaoModal = memo(NovaTransacaoModalBase);
