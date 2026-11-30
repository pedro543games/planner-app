import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { View, Text, Pressable } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import {
  Transacao,
  CamposEditaveis,
  useTransacoes,
} from "@/context/TransacoesContext";
import { useMetas } from "@/context/MetasContext";
import { useCompromissos } from "@/context/CompromissosContext";
import { dataBRParaIso, dataHojeIso } from "@/utils/dateUtils";
import { FormatToCurrency } from "@/utils/formatNumber";
import { SeletorData } from "@/components/common/SeletorData";
import { SeletorCategoria } from "@/components/common/SeletorCategoria";
import { CategoriaId, obterCategoriaPorId } from "@/database/categorias";
import {
  AvisoFolha,
  FolhaFormulario,
  CampoTextoFolha,
  GrupoLinhas,
  LinhaCampo,
  Segmentado,
  ValorDestaque,
} from "@/components/common/FolhaFormulario";
import { VincularMetaModal } from "@/components/TransacoesComp/VincularMetaModal";
import {
  obterVinculoDaTransacao,
  desvincularTransacao,
  desvincularTodosDaTransacao,
  VinculoDaTransacao,
} from "@/database/metaTransacoesQueries";
import { obterIconeMeta } from "@/database/iconesMeta";
import { useDialogo } from "@/context/DialogoContext";
import { useContas } from "@/context/ContasContext";
import { InfoTransferencia } from "@/components/TransacoesComp/SecaoTransferencia";

type Props = {
  transacao: Transacao | null;
  onFechar: () => void;
  onSalvar: (id: string, campos: CamposEditaveis) => Promise<void>;
  onExcluir: (id: string) => Promise<void>;
};

function EditarTransacaoModalBase({
  transacao,
  onFechar,
  onSalvar,
  onExcluir,
}: Props) {
  const colors = useThemeColors();
  const labelSize = moderateScale(11);

  const { verificarImpactoNoVinculo } = useTransacoes();
  const { recarregar: recarregarMetas } = useMetas();
  const { recarregar: recarregarCompromissos } = useCompromissos();
  const { confirmar, avisar } = useDialogo();
  const { editarTransferencia, excluirTransferencia } = useContas();
  // Perna de transferência entre contas: edita valor/data/nome das duas
  // pontas juntas; tipo, categoria e meta não se aplicam.
  const transferenciaId = transacao?.transferenciaId ?? null;

  const [nome, setNome] = useState("");
  const [subtitulo, setSubtitulo] = useState("");
  // Em reais (o ValorDestaque cuida da digitação em centavos).
  const [valorNumerico, setValorNumerico] = useState(0);
  const [tipo, setTipo] = useState<"entrada" | "saida">("saida");
  const [dataIso, setDataIso] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState<CategoriaId | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  // Vínculo com meta — carregado à parte do resto do formulário,
  // porque vem de uma tabela diferente (meta_transacoes) e pode mudar
  // sem que o usuário toque em nenhum outro campo (vincular/desvincular).
  const [vinculo, setVinculo] = useState<VinculoDaTransacao | null>(null);
  const [carregandoVinculo, setCarregandoVinculo] = useState(false);
  const [modalVincularAberto, setModalVincularAberto] = useState(false);
  const [processandoVinculo, setProcessandoVinculo] = useState(false);

  const carregarVinculo = useCallback(async (transacaoId: string) => {
    setCarregandoVinculo(true);
    try {
      const dados = await obterVinculoDaTransacao(transacaoId);
      setVinculo(dados);
    } finally {
      setCarregandoVinculo(false);
    }
  }, []);

  useEffect(() => {
    if (!transacao) return;
    setNome(transacao.nome);
    setSubtitulo(transacao.subtitulo);
    setValorNumerico(Math.round(transacao.valor * 100) / 100);
    setTipo(transacao.tipo);
    setDataIso(dataBRParaIso(transacao.data));
    setCategoriaId(transacao.categoriaId);
    carregarVinculo(transacao.id);
  }, [transacao, carregarVinculo]);

  const formularioValido =
    nome.trim().length > 0 && valorNumerico > 0 && dataIso !== null;
  const ocupado = salvando || excluindo || processandoVinculo;
  const visivel = transacao !== null;

  /**
   * Executa de fato o salvamento — chamado direto quando não há risco
   * de conflito com o vínculo, ou depois que o usuário já decidiu o
   * que fazer com o vínculo em caso de mudança de sinal.
   */
  const salvarDeFato = useCallback(async () => {
    if (!transacao || !dataIso) return;

    setSalvando(true);
    try {
      if (transferenciaId) {
        await editarTransferencia(transferenciaId, {
          valor: valorNumerico,
          data: dataIso,
          nome: nome.trim(),
        });
        onFechar();
        return;
      }
      const categoria = obterCategoriaPorId(categoriaId);
      await onSalvar(transacao.id, {
        nome: nome.trim(),
        subtitulo: subtitulo.trim() || "Outros",
        valor: valorNumerico,
        tipo,
        data: dataIso,
        categoriaIcone: categoria?.icone,
        categoriaId,
      });
      // Cobre o caso do clamp automático de valor_vinculado (ver
      // ajustarVinculoAposEdicaoDeValor em metaTransacoesQueries.ts,
      // acionado dentro de onSalvar/editarTransacao quando o valor da
      // transação encolhe abaixo do valor vinculado) — o progresso da
      // meta pode ter mudado mesmo sem o usuário mexer no vínculo
      // diretamente, então recarrega sempre que salva com sucesso.
      recarregarMetas();
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao atualizar a transação. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    transacao,
    dataIso,
    transferenciaId,
    editarTransferencia,
    categoriaId,
    nome,
    subtitulo,
    valorNumerico,
    tipo,
    onSalvar,
    onFechar,
    recarregarMetas,
    avisar,
  ]);

  const handleSalvar = useCallback(async () => {
    if (!transacao || !formularioValido || !dataIso || ocupado) return;

    // Regra de edição de transação vinculada: se a mudança de tipo
    // (entrada↔saída) muda o SINAL do valor vinculado, isso nunca é
    // resolvido automaticamente — precisa de confirmação explícita
    // do usuário antes de persistir qualquer coisa (ver
    // TransacoesContext.verificarImpactoNoVinculo). O clamp de valor
    // menor com MESMO sinal é aplicado depois, dentro de
    // editarTransacao, sem precisar de confirmação.
    if (vinculo) {
      const impacto = await verificarImpactoNoVinculo(transacao.id, tipo);
      if (impacto.mudaSinal) {
        const ok = await confirmar({
          titulo: "Isso afeta uma meta vinculada",
          mensagem: `Essa transação está vinculada à meta "${impacto.metaNome}". Mudar o tipo (entrada/saída) muda a natureza dessa movimentação para a meta — não é possível ajustar isso automaticamente.\n\nO que deseja fazer?`,
          textoCancelar: "Cancelar edição",
          textoConfirmar: "Remover vínculo e salvar",
          destrutivo: true,
        });
        if (!ok) return;

        setProcessandoVinculo(true);
        try {
          await desvincularTodosDaTransacao(transacao.id);
          setVinculo(null);
          recarregarMetas();
        } finally {
          setProcessandoVinculo(false);
        }
        await salvarDeFato();
        return;
      }
    }

    await salvarDeFato();
  }, [
    transacao,
    formularioValido,
    dataIso,
    ocupado,
    vinculo,
    tipo,
    verificarImpactoNoVinculo,
    salvarDeFato,
    recarregarMetas,
    confirmar,
  ]);

  const handleExcluir = useCallback(async () => {
    if (!transacao) return;

    const ok = await confirmar({
      titulo: transferenciaId ? "Excluir transferência" : "Excluir transação",
      mensagem: transferenciaId
        ? "As duas pontas da transferência (saída e entrada) serão excluídas. Esta ação não pode ser desfeita."
        : `Tem certeza que deseja excluir "${transacao.nome}"? Esta ação não pode ser desfeita.`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;

    setExcluindo(true);
    try {
      if (transferenciaId) {
        await excluirTransferencia(transferenciaId);
        void recarregarCompromissos();
        onFechar();
        return;
      }
      // Não precisa desvincular explicitamente antes — ON DELETE CASCADE
      // em meta_transacoes cuida disso quando a transação é removida
      // (ver migrations.ts + database.ts).
      await onExcluir(transacao.id);
      // Se a transação excluída tinha vínculo, o progresso da meta muda —
      // MetasContext precisa recarregar para refletir isso sem esperar
      // reabrir o app.
      recarregarMetas();
      // Compromisso pago com esta transação volta a "pendente" no banco
      // (ON DELETE SET NULL) — o contexto precisa reler para refletir.
      void recarregarCompromissos();
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível excluir",
        mensagem: "Ocorreu um erro ao excluir a transação. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
    }
  }, [
    transacao,
    transferenciaId,
    excluirTransferencia,
    onExcluir,
    onFechar,
    recarregarMetas,
    recarregarCompromissos,
    confirmar,
    avisar,
  ]);

  const handleAbrirVincular = useCallback(() => {
    setModalVincularAberto(true);
  }, []);

  const handleFecharVincular = useCallback(() => {
    setModalVincularAberto(false);
  }, []);

  const handleVinculado = useCallback(() => {
    if (transacao) carregarVinculo(transacao.id);
    // O progresso das metas (MinhasMetas, MetasFinanceiras, cards de
    // resumo) vive no MetasContext, que só carrega uma vez no mount —
    // sem isso, a mudança só apareceria depois de reabrir o app.
    recarregarMetas();
  }, [transacao, carregarVinculo, recarregarMetas]);

  const handleDesvincular = useCallback(async () => {
    if (!transacao || !vinculo) return;

    const ok = await confirmar({
      titulo: "Desvincular meta",
      mensagem: `Remover o vínculo desta transação com a meta "${vinculo.metaNome}"? O progresso da meta será recalculado.`,
      textoConfirmar: "Desvincular",
      destrutivo: true,
    });
    if (!ok) return;

    setProcessandoVinculo(true);
    try {
      await desvincularTransacao(vinculo.metaId, transacao.id);
      setVinculo(null);
      recarregarMetas();
    } catch {
      await avisar({
        titulo: "Não foi possível desvincular",
        mensagem: "Ocorreu um erro. Tente novamente.",
      });
    } finally {
      setProcessandoVinculo(false);
    }
  }, [transacao, vinculo, recarregarMetas, confirmar, avisar]);

  const iconeMeta = vinculo ? obterIconeMeta(vinculo.metaIcone) : null;

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo={transferenciaId ? "Editar transferência" : "Editar transação"}
      ocupado={ocupado}
      onExcluir={handleExcluir}
      rotuloExcluir={
        transferenciaId ? "Excluir transferência" : "Excluir transação"
      }
      textoSalvar={
        excluindo
          ? "Excluindo..."
          : salvando
            ? "Salvando..."
            : "Salvar alterações"
      }
      onSalvar={handleSalvar}
      salvarDesabilitado={!formularioValido}
    >
      {transferenciaId && (
        <View className="mb-3">
          <InfoTransferencia
            transferenciaId={transferenciaId}
            desabilitado={ocupado}
            onDesfeita={onFechar}
          />
        </View>
      )}

      {/* TIPO — não se aplica a transferência (cada ponta tem o seu) */}
      {!transferenciaId && (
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
          desabilitado={ocupado}
        />
      )}

      <ValorDestaque
        rotulo="Valor"
        valor={valorNumerico}
        onChange={setValorNumerico}
        cor={
          transferenciaId
            ? undefined
            : tipo === "saida"
              ? colors["error-color"]
              : colors["sucess-color"]
        }
        desabilitado={ocupado}
      />

      <CampoTextoFolha
        value={nome}
        onChangeText={setNome}
        placeholder="Nome"
        editable={!ocupado}
        accessibilityLabel="Nome da transação"
      />
      {!transferenciaId && (
        <View className="mt-2">
          <CampoTextoFolha
            value={subtitulo}
            onChangeText={setSubtitulo}
            placeholder="Detalhe (opcional)"
            editable={!ocupado}
            accessibilityLabel="Detalhe adicional da transação"
          />
        </View>
      )}

      <View className="mt-3">
        <GrupoLinhas>
          {!transferenciaId && (
            <SeletorCategoria
              variante="linha"
              categoriaSelecionada={categoriaId}
              onSelecionar={setCategoriaId}
              desabilitado={ocupado}
            />
          )}
          <SeletorData
            marcarDias="transacoes"
            variante="linha"
            atalhos
            label="Data"
            valorIso={dataIso}
            onChange={setDataIso}
            ultima={!!transferenciaId}
          />
          {/* VÍNCULO COM META — sempre manual, nunca sugerido automaticamente. */}
          {!transferenciaId && (
            <LinhaCampo
              icone={iconeMeta?.nome ?? "flag-outline"}
              cor={iconeMeta?.cor ?? colors["active-icon"]}
              rotulo="Meta"
              valor={
                carregandoVinculo
                  ? "Carregando..."
                  : (vinculo?.metaNome ?? null)
              }
              valorVazio="Vincular"
              onPress={carregandoVinculo ? undefined : handleAbrirVincular}
              desabilitado={ocupado}
              ultima
            />
          )}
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

      {/* Detalhe do vínculo + desvincular (só quando há vínculo) */}
      {!transferenciaId && vinculo && !carregandoVinculo && (
        <View className="flex-row items-center justify-between mt-2 px-1">
          <Text
            style={{ fontSize: labelSize }}
            className="text-desactived-text"
          >
            {vinculo.valorVinculado >= 0 ? "+ " : "- "}
            {FormatToCurrency(Math.abs(vinculo.valorVinculado))} vinculado à
            meta
          </Text>
          <Pressable
            onPress={handleDesvincular}
            disabled={ocupado}
            hitSlop={8}
            className="active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel="Desvincular meta"
          >
            <Text
              style={{ fontSize: labelSize }}
              className="text-error-color font-Inter-Medium"
            >
              Desvincular
            </Text>
          </Pressable>
        </View>
      )}

      {transacao && (
        <VincularMetaModal
          visivel={modalVincularAberto}
          transacaoId={transacao.id}
          transacaoValor={valorNumerico}
          transacaoTipo={tipo}
          metaIdAtual={vinculo?.metaId ?? null}
          onFechar={handleFecharVincular}
          onVinculado={handleVinculado}
        />
      )}
    </FolhaFormulario>
  );
}

export const EditarTransacaoModal = memo(EditarTransacaoModalBase);
