import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { View, Text, Pressable } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import { Lembrete, CamposLembrete } from "@/database/lembretesQueries";
import { dataHoraLocalIso, dataIsoParaBR } from "@/utils/dateUtils";
import { SeletorData } from "@/components/common/SeletorData";
import { SeletorHora } from "@/components/common/SeletorHora";
import {
  FolhaFormulario,
  AvisoFolha,
  CampoTextoFolha,
  GrupoLinhas,
  RotuloCampo,
} from "@/components/common/FolhaFormulario";
import { useDialogo } from "@/context/DialogoContext";
import { RepeticaoLembrete, ROTULO_REPETICAO } from "@/utils/repeticaoLembrete";

type Props = {
  visivel: boolean;
  lembreteEditando: Lembrete | null;
  onFechar: () => void;
  onSalvar: (id: string | null, campos: CamposLembrete) => Promise<void>;
  onExcluir?: (id: string) => Promise<void>;
};

function EditarLembreteModalBase({
  visivel,
  lembreteEditando,
  onFechar,
  onSalvar,
  onExcluir,
}: Props) {
  const colors = useThemeColors();
  const { confirmar, avisar } = useDialogo();
  const labelSize = moderateScale(11);

  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [dataIso, setDataIso] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [repeticao, setRepeticao] = useState<RepeticaoLembrete>("nenhuma");
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    if (!visivel) return;

    if (lembreteEditando) {
      setTitulo(lembreteEditando.titulo);
      setDescricao(lembreteEditando.descricao ?? "");
      setDataIso(lembreteEditando.data);
      setHora(lembreteEditando.hora);
      setRepeticao(lembreteEditando.repeticao);
    } else {
      setTitulo("");
      setDescricao("");
      setDataIso(null);
      setHora(null);
      setRepeticao("nenhuma");
    }
  }, [visivel, lembreteEditando]);

  const formularioValido =
    titulo.trim().length > 0 && dataIso !== null && hora !== null;
  const ocupado = salvando || excluindo;

  const handleSalvar = useCallback(async () => {
    if (!formularioValido || !dataIso || !hora || salvando) return;

    // Data/hora já passou: o lembrete é salvo, mas nenhuma notificação
    // vai disparar. Avisa antes, em vez de deixar o usuário achar que
    // será lembrado.
    // Repetido não precisa do aviso: começa na próxima ocorrência.
    if (
      repeticao === "nenhuma" &&
      `${dataIso}T${hora}` <= dataHoraLocalIso().slice(0, 16)
    ) {
      const ok = await confirmar({
        titulo: "Horário já passou",
        mensagem:
          "Este lembrete fica salvo, mas não vai gerar notificação porque a data e a hora já passaram.",
        textoConfirmar: "Salvar mesmo assim",
      });
      if (!ok) return;
    }

    setSalvando(true);
    try {
      await onSalvar(lembreteEditando?.id ?? null, {
        titulo: titulo.trim(),
        descricao: descricao.trim() ? descricao.trim() : null,
        data: dataIso,
        hora,
        repeticao,
      });
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao salvar o lembrete. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    formularioValido,
    dataIso,
    hora,
    repeticao,
    salvando,
    titulo,
    descricao,
    lembreteEditando,
    onSalvar,
    onFechar,
    avisar,
    confirmar,
  ]);

  const handleExcluir = useCallback(async () => {
    if (!lembreteEditando || !onExcluir) return;

    const ok = await confirmar({
      titulo: "Excluir lembrete",
      mensagem: `Tem certeza que deseja excluir "${lembreteEditando.titulo}"?`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;

    setExcluindo(true);
    try {
      await onExcluir(lembreteEditando.id);
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível excluir",
        mensagem: "Ocorreu um erro ao excluir o lembrete. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
    }
  }, [lembreteEditando, onExcluir, onFechar, confirmar, avisar]);

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo={lembreteEditando ? "Editar lembrete" : "Novo lembrete"}
      ocupado={ocupado}
      onExcluir={lembreteEditando && onExcluir ? handleExcluir : undefined}
      rotuloExcluir="Excluir lembrete"
      textoSalvar={
        excluindo
          ? "Excluindo..."
          : salvando
            ? "Salvando..."
            : "Salvar lembrete"
      }
      onSalvar={handleSalvar}
      salvarDesabilitado={!formularioValido}
    >
      <CampoTextoFolha
        value={titulo}
        onChangeText={setTitulo}
        placeholder="Título (ex.: Renovar o seguro do carro)"
        editable={!ocupado}
        autoFocus={!lembreteEditando}
        accessibilityLabel="Título do lembrete"
      />
      <View className="mt-2">
        <CampoTextoFolha
          value={descricao}
          onChangeText={setDescricao}
          placeholder="Descrição (opcional)"
          style={{ minHeight: moderateScale(64), textAlignVertical: "top" }}
          editable={!ocupado}
          multiline
          accessibilityLabel="Descrição do lembrete"
        />
      </View>

      <View className="mt-3">
        <GrupoLinhas>
          <SeletorData
            variante="linha"
            label="Data"
            valorIso={dataIso}
            onChange={setDataIso}
            minimoHoje
          />
          <SeletorHora
            variante="linha"
            label="Hora"
            valor={hora}
            onChange={setHora}
            disabled={ocupado}
            ultima
          />
        </GrupoLinhas>
      </View>

      <View className="mt-3">
        <RotuloCampo>Repetir</RotuloCampo>
        <View className="flex-row flex-wrap gap-2">
          {(Object.keys(ROTULO_REPETICAO) as RepeticaoLembrete[]).map((r) => {
            const ativo = r === repeticao;
            return (
              <Pressable
                key={r}
                onPress={() => setRepeticao(r)}
                disabled={ocupado}
                style={{
                  borderColor: ativo
                    ? colors["active-icon"]
                    : colors["input-border"],
                  backgroundColor: ativo
                    ? `${colors["active-icon"]}22`
                    : "transparent",
                }}
                className="px-3 py-2 rounded-full border"
                accessibilityRole="radio"
                accessibilityState={{ checked: ativo }}
              >
                <Text
                  style={{
                    fontSize: labelSize,
                    color: ativo
                      ? colors["active-icon"]
                      : colors["second-text"],
                  }}
                >
                  {ROTULO_REPETICAO[r]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="mt-3">
        <AvisoFolha icone="notifications-outline">
          {repeticao === "nenhuma"
            ? `Você receberá uma notificação em ${dataIso ? dataIsoParaBR(dataIso) : "--"} às ${hora ?? "--"}.`
            : `${ROTULO_REPETICAO[repeticao]} às ${hora ?? "--"}, a partir de ${dataIso ? dataIsoParaBR(dataIso) : "--"}.`}
        </AvisoFolha>
      </View>
    </FolhaFormulario>
  );
}

export const EditarLembreteModal = memo(EditarLembreteModalBase);
