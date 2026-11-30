import { useThemeColors } from "@/theme/useThemeColors";
import { Ionicons } from "@expo/vector-icons";
import { View, Pressable } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import { Compromisso, CamposCompromisso } from "@/database/compromissosQueries";
import { SeletorData } from "@/components/common/SeletorData";
import {
  FolhaFormulario,
  AvisoFolha,
  CampoTextoFolha,
  GrupoLinhas,
  ValorDestaque,
} from "@/components/common/FolhaFormulario";
import { useDialogo } from "@/context/DialogoContext";
import { SeletorCategoria } from "@/components/common/SeletorCategoria";
import { CategoriaId } from "@/database/categorias";

// Paleta fixa de "cor do ícone do compromisso" — são rótulos de cor
// escolhidos pelo usuário, não tokens do tema, então não mudam com
// claro/escuro (mesma lógica das cores das categorias).
const ICONES_DISPONIVEIS: {
  nome: keyof typeof Ionicons.glyphMap;
  cor: string;
}[] = [
  { nome: "home-outline", cor: "#7C3AED" },
  { nome: "water-outline", cor: "#378ADD" },
  { nome: "flash-outline", cor: "#F59E0B" },
  { nome: "wifi-outline", cor: "#10B981" },
  { nome: "card-outline", cor: "#E24B4A" },
  { nome: "document-text-outline", cor: "#8A94A3" },
];

type Props = {
  visivel: boolean;
  compromissoEditando: Compromisso | null;
  onFechar: () => void;
  onSalvar: (id: string | null, campos: CamposCompromisso) => Promise<void>;
  onExcluir?: (id: string) => Promise<void>;
};

function EditarCompromissoModalBase({
  visivel,
  compromissoEditando,
  onFechar,
  onSalvar,
  onExcluir,
}: Props) {
  const colors = useThemeColors();
  const { confirmar, avisar } = useDialogo();

  const [nome, setNome] = useState("");
  // Em reais (o ValorDestaque cuida da digitação em centavos).
  const [valorNumerico, setValorNumerico] = useState(0);
  const [dataVencimentoIso, setDataVencimentoIso] = useState<string | null>(
    null,
  );
  const [iconeSelecionado, setIconeSelecionado] = useState(
    ICONES_DISPONIVEIS[0],
  );
  const [categoriaId, setCategoriaId] = useState<CategoriaId | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    if (!visivel) return;

    if (compromissoEditando) {
      setNome(compromissoEditando.nome);
      setValorNumerico(Math.round(compromissoEditando.valor * 100) / 100);
      setDataVencimentoIso(compromissoEditando.dataVencimento);
      const icone =
        ICONES_DISPONIVEIS.find((i) => i.nome === compromissoEditando.icone) ??
        ICONES_DISPONIVEIS[0];
      setIconeSelecionado(icone);
      setCategoriaId(
        (compromissoEditando.categoriaId as CategoriaId | null) ?? null,
      );
    } else {
      setNome("");
      setValorNumerico(0);
      setDataVencimentoIso(null);
      setIconeSelecionado(ICONES_DISPONIVEIS[0]);
      setCategoriaId(null);
    }
  }, [visivel, compromissoEditando]);

  const formularioValido =
    nome.trim().length > 0 && valorNumerico > 0 && dataVencimentoIso !== null;
  const ocupado = salvando || excluindo;

  const handleSalvar = useCallback(async () => {
    if (!formularioValido || !dataVencimentoIso || salvando) return;

    setSalvando(true);
    try {
      await onSalvar(compromissoEditando?.id ?? null, {
        nome: nome.trim(),
        valor: valorNumerico,
        dataVencimento: dataVencimentoIso,
        icone: iconeSelecionado.nome,
        cor: iconeSelecionado.cor,
        categoriaId,
      });
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao salvar a conta a pagar. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [
    formularioValido,
    dataVencimentoIso,
    salvando,
    nome,
    valorNumerico,
    iconeSelecionado,
    categoriaId,
    compromissoEditando,
    onSalvar,
    onFechar,
    avisar,
  ]);

  const handleExcluir = useCallback(async () => {
    if (!compromissoEditando || !onExcluir) return;

    const ok = await confirmar({
      titulo: "Excluir conta a pagar",
      mensagem: `Tem certeza que deseja excluir "${compromissoEditando.nome}"?`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;

    setExcluindo(true);
    try {
      await onExcluir(compromissoEditando.id);
      onFechar();
    } catch {
      await avisar({
        titulo: "Não foi possível excluir",
        mensagem: "Ocorreu um erro ao excluir a conta a pagar. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
    }
  }, [compromissoEditando, onExcluir, onFechar, confirmar, avisar]);

  return (
    <FolhaFormulario
      visivel={visivel}
      onFechar={onFechar}
      titulo={compromissoEditando ? "Editar conta a pagar" : "Nova conta a pagar"}
      ocupado={ocupado}
      onExcluir={compromissoEditando && onExcluir ? handleExcluir : undefined}
      rotuloExcluir="Excluir conta a pagar"
      textoSalvar={
        excluindo
          ? "Excluindo..."
          : salvando
            ? "Salvando..."
            : "Salvar conta"
      }
      onSalvar={handleSalvar}
      salvarDesabilitado={!formularioValido}
    >
      <CampoTextoFolha
        value={nome}
        onChangeText={setNome}
        placeholder="Nome (ex.: Aluguel)"
        editable={!ocupado}
        autoFocus={!compromissoEditando}
        accessibilityLabel="Nome da conta a pagar"
      />

      <ValorDestaque
        rotulo="Valor"
        valor={valorNumerico}
        onChange={setValorNumerico}
        cor={colors["error-color"]}
        desabilitado={ocupado}
      />

      <GrupoLinhas>
        <SeletorData
          marcarDias="compromissos"
          variante="linha"
          label="Vencimento"
          valorIso={dataVencimentoIso}
          onChange={setDataVencimentoIso}
        />
        <SeletorCategoria
          variante="linha"
          label="Categoria"
          categoriaSelecionada={categoriaId}
          onSelecionar={setCategoriaId}
          desabilitado={ocupado}
          ultima
        />
      </GrupoLinhas>

      {/* ÍCONE — paleta curta, cabe numa linha */}
      <View className="flex-row justify-between mt-3">
        {ICONES_DISPONIVEIS.map((icone) => {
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

      <View className="mt-3">
        <AvisoFolha icone="notifications-outline">
          Você receberá uma notificação no dia do vencimento, às 9h.
        </AvisoFolha>
      </View>
    </FolhaFormulario>
  );
}

export const EditarCompromissoModal = memo(EditarCompromissoModalBase);
