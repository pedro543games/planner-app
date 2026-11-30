import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { View, Text } from "react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  Recorrencia,
  CamposRecorrencia,
  TipoRecorrencia,
  TipoVencimento,
} from "@/database/recorrenciasQueries";
import { CategoriaId } from "@/database/categorias";
import {
  formatarRegraVencimento,
  proximaDataVencimento,
} from "@/database/datasRecorrencia";
import { dataHojeIso, dataIsoParaBR } from "@/utils/dateUtils";
import { SeletorData } from "@/components/common/SeletorData";
import { SeletorCategoria } from "@/components/common/SeletorCategoria";
import { SeletorRegraVencimento } from "@/components/RecorrenciasComp/SeletorRegraVencimento";
import {
  FolhaFormulario,
  AvisoFolha,
  CampoTextoFolha,
  GrupoLinhas,
  LinhaCampo,
  Segmentado,
  ValorDestaque,
} from "@/components/common/FolhaFormulario";
import { Interruptor } from "@/components/common/Interruptor";
import { useDialogo } from "@/context/DialogoContext";

type Props = {
  visivel: boolean;
  recorrenciaEditando: Recorrencia | null;
  onFechar: () => void;
  onSalvar: (id: string | null, campos: CamposRecorrencia) => Promise<void>;
  onExcluir?: (id: string) => Promise<void>;
};

function EditarRecorrenciaModalBase({
  visivel,
  recorrenciaEditando,
  onFechar,
  onSalvar,
  onExcluir,
}: Props) {
  const colors = useThemeColors();
  const { confirmar, avisar } = useDialogo();
  const labelSize = moderateScale(11);

  const [nome, setNome] = useState("");
  // Em reais (o ValorDestaque cuida da digitação em centavos).
  const [valorNumerico, setValorNumerico] = useState(0);
  const [tipo, setTipo] = useState<TipoRecorrencia>("saida");
  const [categoriaId, setCategoriaId] = useState<CategoriaId | null>(null);
  const [tipoVencimento, setTipoVencimento] =
    useState<TipoVencimento>("dia_fixo");
  const [diaVencimento, setDiaVencimento] = useState<number | null>(10);
  const [dataInicioIso, setDataInicioIso] = useState<string | null>(null);
  const [temDataFim, setTemDataFim] = useState(false);
  const [dataFimIso, setDataFimIso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    if (!visivel) return;

    if (recorrenciaEditando) {
      setNome(recorrenciaEditando.nome);
      setValorNumerico(Math.round(recorrenciaEditando.valor * 100) / 100);
      setTipo(recorrenciaEditando.tipo);
      setCategoriaId(recorrenciaEditando.categoriaId);
      setTipoVencimento(recorrenciaEditando.tipoVencimento);
      setDiaVencimento(recorrenciaEditando.diaVencimento);
      setDataInicioIso(recorrenciaEditando.dataInicio);
      setTemDataFim(recorrenciaEditando.dataFim !== null);
      setDataFimIso(recorrenciaEditando.dataFim);
    } else {
      setNome("");
      setValorNumerico(0);
      setTipo("saida");
      setCategoriaId(null);
      setTipoVencimento("dia_fixo");
      setDiaVencimento(10);
      setDataInicioIso(dataHojeIso());
      setTemDataFim(false);
      setDataFimIso(null);
    }
  }, [visivel, recorrenciaEditando]);

  const handleRegraChange = useCallback(
    (novoTipo: TipoVencimento, novoDia: number | null) => {
      setTipoVencimento(novoTipo);
      setDiaVencimento(novoDia);
    },
    [],
  );

  const handleToggleDataFim = useCallback(() => {
    setTemDataFim((prev) => {
      if (prev) setDataFimIso(null);
      return !prev;
    });
  }, []);

  // "ultimo_dia_util" não usa dia; os outros dois exigem 1..31.
  const diaValido =
    tipoVencimento === "ultimo_dia_util" ||
    (diaVencimento != null && diaVencimento >= 1 && diaVencimento <= 31);

  const dataFimValida =
    !temDataFim ||
    (dataFimIso != null &&
      dataInicioIso != null &&
      dataFimIso >= dataInicioIso);

  const formularioValido =
    nome.trim().length > 0 &&
    valorNumerico > 0 &&
    dataInicioIso !== null &&
    diaValido &&
    dataFimValida;

  const ocupado = salvando || excluindo;

  // Preview do próximo vencimento a partir de hoje (ou do início, se for
  // no futuro), só ilustrativo — não é gravado.
  const proximoVencimento = useMemo(() => {
    if (!dataInicioIso || !diaValido) return null;
    const ref = dataInicioIso > dataHojeIso() ? dataInicioIso : dataHojeIso();
    return proximaDataVencimento(
      {
        tipoVencimento,
        diaVencimento,
        dataInicio: dataInicioIso,
        dataFim: temDataFim ? dataFimIso : null,
        ativa: true,
      },
      ref,
    );
  }, [
    dataInicioIso,
    diaValido,
    tipoVencimento,
    diaVencimento,
    temDataFim,
    dataFimIso,
  ]);

  const handleSalvar = useCallback(async () => {
    if (!formularioValido || !dataInicioIso || salvando) return;

    setSalvando(true);
    try {
      await onSalvar(recorrenciaEditando?.id ?? null, {
        nome: nome.trim(),
        valor: valorNumerico,
        tipo,
        categoriaId,
        tipoVencimento,
        diaVencimento:
          tipoVencimento === "ultimo_dia_util" ? null : diaVencimento,
        dataInicio: dataInicioIso,
        dataFim: temDataFim ? dataFimIso : null,
        ativa: recorrenciaEditando?.ativa ?? true,
      });
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao salvar a recorrência. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    formularioValido,
    dataInicioIso,
    salvando,
    nome,
    valorNumerico,
    tipo,
    categoriaId,
    tipoVencimento,
    diaVencimento,
    temDataFim,
    dataFimIso,
    recorrenciaEditando,
    onSalvar,
    onFechar,
    avisar,
  ]);

  const handleExcluir = useCallback(async () => {
    if (!recorrenciaEditando || !onExcluir) return;

    const ok = await confirmar({
      titulo: "Excluir recorrência",
      mensagem: `Tem certeza que deseja excluir "${recorrenciaEditando.nome}"? Meses já encerrados não são afetados.`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;

    setExcluindo(true);
    try {
      await onExcluir(recorrenciaEditando.id);
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível excluir",
        mensagem: "Ocorreu um erro ao excluir a recorrência. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
    }
  }, [recorrenciaEditando, onExcluir, onFechar, confirmar, avisar]);

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo={recorrenciaEditando ? "Editar recorrência" : "Nova recorrência"}
      ocupado={ocupado}
      onExcluir={recorrenciaEditando && onExcluir ? handleExcluir : undefined}
      rotuloExcluir="Excluir recorrência"
      textoSalvar={
        excluindo
          ? "Excluindo..."
          : salvando
            ? "Salvando..."
            : "Salvar recorrência"
      }
      onSalvar={handleSalvar}
      salvarDesabilitado={!formularioValido}
    >
      {/* TIPO primeiro: define a cor do valor */}
      <Segmentado<TipoRecorrencia>
        opcoes={[
          {
            valor: "saida",
            rotulo: "Despesa",
            cor: colors["error-color"],
            icone: "arrow-down",
          },
          {
            valor: "entrada",
            rotulo: "Receita",
            cor: colors["sucess-color"],
            icone: "arrow-up",
          },
        ]}
        valor={tipo}
        onChange={setTipo}
        desabilitado={ocupado}
      />

      <ValorDestaque
        rotulo="Valor"
        valor={valorNumerico}
        onChange={setValorNumerico}
        cor={tipo === "saida" ? colors["error-color"] : colors["sucess-color"]}
        ajuda={
          valorNumerico > 0
            ? formatarRegraVencimentoCurta(tipoVencimento, diaVencimento)
            : undefined
        }
        desabilitado={ocupado}
      />

      <CampoTextoFolha
        value={nome}
        onChangeText={setNome}
        placeholder={
          tipo === "entrada" ? "Nome (ex.: Salário)" : "Nome (ex.: Aluguel)"
        }
        editable={!ocupado}
        accessibilityLabel="Nome da recorrência"
      />

      <View className="mt-3">
        <GrupoLinhas>
          <SeletorCategoria
            variante="linha"
            categoriaSelecionada={categoriaId}
            onSelecionar={setCategoriaId}
            desabilitado={ocupado}
          />
          <SeletorData
            variante="linha"
            label="A partir de"
            valorIso={dataInicioIso}
            onChange={setDataInicioIso}
          />
          <LinhaCampo
            icone="stop-circle-outline"
            cor="#8A94A3"
            rotulo="Tem data de término"
            ultima={!temDataFim}
            direita={
              <View className="flex-1 items-end">
                <Interruptor
                  valor={temDataFim}
                  onAlternar={handleToggleDataFim}
                  desabilitado={ocupado}
                  accessibilityLabel="Definir data de término"
                />
              </View>
            }
          />
          {temDataFim && (
            <SeletorData
              variante="linha"
              icone="flag-outline"
              label="Até"
              valorIso={dataFimIso}
              onChange={setDataFimIso}
              ultima
            />
          )}
        </GrupoLinhas>
        {temDataFim && !dataFimValida && (
          <Text
            style={{ fontSize: labelSize }}
            className="text-error-color mt-1.5 ml-0.5"
          >
            A data de término deve ser igual ou depois do início.
          </Text>
        )}
      </View>

      {/* REGRA DE VENCIMENTO */}
      <View className="mt-3">
        <SeletorRegraVencimento
          tipoVencimento={tipoVencimento}
          diaVencimento={diaVencimento}
          onChange={handleRegraChange}
        />
      </View>

      <View className="mt-3">
        <AvisoFolha icone="repeat-outline">
          {proximoVencimento
            ? `Próximo lançamento previsto: ${dataIsoParaBR(proximoVencimento)}. Recorrência é só planejamento — não cria transação.`
            : "Recorrência é só planejamento — não cria transação. Ela alimenta a previsão do Orçamento."}
        </AvisoFolha>
      </View>
    </FolhaFormulario>
  );
}

/** "todo dia 10" / "último dia útil" — linha sob o valor. */
function formatarRegraVencimentoCurta(
  tipo: TipoVencimento,
  dia: number | null,
): string {
  return formatarRegraVencimento({ tipoVencimento: tipo, diaVencimento: dia });
}

export const EditarRecorrenciaModal = memo(EditarRecorrenciaModalBase);
