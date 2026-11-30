import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import {
  Meta,
  CamposMeta,
  calcularRitmoNecessario,
} from "@/database/metasQueries";
import { SeletorData } from "@/components/common/SeletorData";
import { FormatToCurrency } from "@/utils/formatNumber";
import { ICONES_META_DISPONIVEIS, obterIconeMeta } from "@/database/iconesMeta";
import {
  FolhaFormulario,
  CampoTextoFolha,
  GrupoLinhas,
  LinhaCampo,
  ValorDestaque,
} from "@/components/common/FolhaFormulario";
import { useDialogo } from "@/context/DialogoContext";

type Props = {
  visivel: boolean;
  metaEditando: Meta | null;
  onFechar: () => void;
  onSalvar: (id: string | null, campos: CamposMeta) => Promise<void>;
  onExcluir?: (id: string) => Promise<void>;
};

function EditarMetaModalBase({
  visivel,
  metaEditando,
  onFechar,
  onSalvar,
  onExcluir,
}: Props) {
  const colors = useThemeColors();
  const { confirmar, avisar } = useDialogo();
  const labelSize = moderateScale(11);
  const inputTextSize = moderateScale(14);

  // Antes eram 2 passos (dados -> ícone); agora tudo numa folha só, com
  // a grade de ícones abrindo por baixo da linha "Ícone".
  const [mostrarIcones, setMostrarIcones] = useState(false);
  const [nome, setNome] = useState("");
  // Em reais (o ValorDestaque cuida da digitação em centavos).
  const [valorNumerico, setValorNumerico] = useState(0);
  const [dataAlvo, setDataAlvo] = useState<string | null>(null);
  const [iconeSelecionado, setIconeSelecionado] = useState(
    ICONES_META_DISPONIVEIS[0],
  );
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    if (!visivel) return;

    setMostrarIcones(false);

    if (metaEditando) {
      setNome(metaEditando.nome);
      setValorNumerico(Math.round(metaEditando.valorMeta * 100) / 100);
      setDataAlvo(metaEditando.dataAlvo);
      setIconeSelecionado(obterIconeMeta(metaEditando.icone));
    } else {
      setNome("");
      setValorNumerico(0);
      setDataAlvo(null);
      setIconeSelecionado(ICONES_META_DISPONIVEIS[0]);
    }
  }, [visivel, metaEditando]);

  const passo1Valido = nome.trim().length > 0 && valorNumerico > 0;
  const ocupado = salvando || excluindo;

  // Preview de ritmo necessário — usa o progresso JÁ
  // EXISTENTE da meta (derivado de transações vinculadas), nunca um
  // valor digitado no formulário. Ao criar uma meta nova, progresso
  // ainda não existe (nasce em 0), então o preview reflete isso.
  const ritmoPreview =
    dataAlvo && valorNumerico > 0
      ? calcularRitmoNecessario({
          id: "",
          nome,
          valorMeta: valorNumerico,
          progressoAtual: metaEditando?.progressoAtual ?? 0,
          icone: iconeSelecionado.nome,
          cor: iconeSelecionado.cor,
          dataAlvo,
          criadoEm: "",
        })
      : null;

  const handleSalvar = useCallback(async () => {
    if (!passo1Valido || salvando) return;

    setSalvando(true);
    try {
      await onSalvar(metaEditando?.id ?? null, {
        nome: nome.trim(),
        valorMeta: valorNumerico,
        icone: iconeSelecionado.nome,
        cor: iconeSelecionado.cor,
        dataAlvo,
      });
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao salvar a meta. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    passo1Valido,
    salvando,
    nome,
    valorNumerico,
    iconeSelecionado,
    dataAlvo,
    metaEditando,
    onSalvar,
    onFechar,
    avisar,
  ]);

  const handleExcluir = useCallback(async () => {
    if (!metaEditando || !onExcluir) return;

    const ok = await confirmar({
      titulo: "Excluir meta",
      mensagem: `Tem certeza que deseja excluir "${metaEditando.nome}"?`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;

    setExcluindo(true);
    try {
      await onExcluir(metaEditando.id);
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível excluir",
        mensagem: "Ocorreu um erro ao excluir a meta. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
    }
  }, [metaEditando, onExcluir, onFechar, confirmar, avisar]);

  // "já guardado R$ X · N%" sob o objetivo (só na edição).
  const ajudaProgresso =
    metaEditando && valorNumerico > 0
      ? `já guardado ${FormatToCurrency(metaEditando.progressoAtual)} · ${Math.min(
          999,
          Math.round((metaEditando.progressoAtual / valorNumerico) * 100),
        )}%`
      : metaEditando
        ? `já guardado ${FormatToCurrency(metaEditando.progressoAtual)}`
        : undefined;

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo={metaEditando ? "Editar meta" : "Nova meta"}
      ocupado={ocupado}
      onExcluir={metaEditando && onExcluir ? handleExcluir : undefined}
      rotuloExcluir="Excluir meta"
      textoSalvar={
        excluindo
          ? "Excluindo..."
          : salvando
            ? "Salvando..."
            : metaEditando
              ? "Salvar alterações"
              : "Criar meta"
      }
      onSalvar={handleSalvar}
      salvarDesabilitado={!passo1Valido}
    >
      {/* ÍCONE (toque abre a grade) + NOME */}
      <View className="flex-row items-center gap-2.5">
        <Pressable
          onPress={() => setMostrarIcones((v) => !v)}
          disabled={ocupado}
          style={{ backgroundColor: `${iconeSelecionado.cor}26` }}
          className="w-12 h-12 rounded-xl items-center justify-center active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel="Escolher ícone da meta"
        >
          <Ionicons
            name={iconeSelecionado.nome}
            color={iconeSelecionado.cor}
            size={22}
          />
        </Pressable>
        <View className="flex-1">
          <CampoTextoFolha
            value={nome}
            onChangeText={setNome}
            placeholder="Nome (ex.: Viagem de férias)"
            editable={!ocupado}
            autoFocus={!metaEditando}
            accessibilityLabel="Nome da meta"
          />
        </View>
      </View>

      {/* OBJETIVO em destaque (+ quanto já foi guardado, na edição) */}
      <ValorDestaque
        rotulo="Objetivo"
        valor={valorNumerico}
        onChange={setValorNumerico}
        ajuda={ajudaProgresso}
        desabilitado={ocupado}
      />

      <GrupoLinhas>
        <SeletorData
          variante="linha"
          icone="flag-outline"
          label="Prazo"
          valorIso={dataAlvo}
          onChange={setDataAlvo}
          minimoHoje
        />
        <LinhaCampo
          icone={iconeSelecionado.nome}
          cor={iconeSelecionado.cor}
          rotulo="Ícone"
          valor={mostrarIcones ? "Fechar" : "Trocar"}
          onPress={() => setMostrarIcones((v) => !v)}
          desabilitado={ocupado}
          ultima
        />
      </GrupoLinhas>

      {mostrarIcones && (
        <View className="flex-row flex-wrap gap-2 mt-3">
          {ICONES_META_DISPONIVEIS.map((icone) => {
            const selecionado = icone.nome === iconeSelecionado.nome;
            return (
              <Pressable
                key={icone.nome}
                onPress={() => setIconeSelecionado(icone)}
                disabled={ocupado}
                style={{
                  backgroundColor: selecionado
                    ? `${icone.cor}30`
                    : colors["input-background"],
                  borderColor: selecionado ? icone.cor : colors["input-border"],
                }}
                className={`w-12 h-12 rounded-2xl items-center justify-center ${selecionado ? "border-2" : "border"}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: selecionado }}
              >
                <Ionicons name={icone.nome} color={icone.cor} size={20} />
              </Pressable>
            );
          })}
        </View>
      )}

      {/* RITMO — quanto guardar para chegar no prazo */}
      {ritmoPreview ? (
        <View
          // Tinta por STYLE: "/NN" do NativeWind fica preto com cor do tema.
          style={{ backgroundColor: `${colors["active-icon"]}1A` }}
          className="rounded-xl p-3 mt-3"
        >
          <Text
            style={{ fontSize: inputTextSize }}
            className="text-main-text font-Inter-SemiBold"
          >
            Guarde ~{FormatToCurrency(ritmoPreview.porMes)} por mês
          </Text>
          <Text
            style={{ fontSize: labelSize }}
            className="text-second-text mt-0.5"
          >
            ou ~{FormatToCurrency(ritmoPreview.porDia)} por dia para bater a
            meta no prazo
          </Text>
        </View>
      ) : (
        <Text
          style={{ fontSize: labelSize }}
          className="text-desactived-text mt-2 ml-0.5"
        >
          Defina um prazo para ver quanto guardar por mês e acompanhar na
          Agenda.
        </Text>
      )}
      {metaEditando && (
        <Text
          style={{ fontSize: labelSize }}
          className="text-desactived-text mt-2 ml-0.5"
        >
          O valor guardado vem das transações vinculadas à meta.
        </Text>
      )}
    </FolhaFormulario>
  );
}

export const EditarMetaModal = memo(EditarMetaModalBase);
