import { memo, useCallback, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { useThemeColors } from "@/theme/useThemeColors";
import { useCompromissos } from "@/context/CompromissosContext";
import { useLembretes } from "@/context/LembretesContext";
import { Compromisso, CamposCompromisso } from "@/database/compromissosQueries";
import { Lembrete, CamposLembrete } from "@/database/lembretesQueries";
import { EditarCompromissoModal } from "@/components/PlanejamentoComp/EditarCompromissoModal";
import { VincularTransacaoCompromissoModal } from "@/components/PlanejamentoComp/VincularTransacaoCompromissoModal";
import { EditarLembreteModal } from "@/components/PlanejamentoComp/EditarLembreteModal";
import { DropdownMenu } from "@/components/common/DropdownMenu";
import { CompromissosSkeleton } from "@/components/common/CompromissosSkeleton";
import { useDialogo } from "@/context/DialogoContext";
import { diasEntre, somarDias, textoPrazo } from "./datasResumo";

type Props = {
  hojeIso: string;
  onAbrirAgenda: () => void;
};

// Horizonte da lista e quantos itens cabem no card (o resto fica na Agenda).
const HORIZONTE_DIAS = 30;
const MAX_ITENS = 6;

type Item =
  | { tipo: "compromisso"; id: string; data: string; compromisso: Compromisso }
  | { tipo: "lembrete"; id: string; data: string; lembrete: Lembrete };

type Grupo = { titulo: string; itens: Item[] };

/**
 * Bloco 3 do Resumo: compromissos pendentes (inclusive vencidos) e
 * lembretes dos próximos 30 dias numa lista só, agrupada por prazo.
 * Substitui os antigos cards separados de compromissos e lembretes e
 * mantém as mesmas ações:
 *  - compromisso: tocar no círculo = registrar pagamento (vincular a uma
 *    transação existente); segurar = editar;
 *  - lembrete: segurar = editar;
 *  - "+" pergunta se é compromisso ou lembrete.
 * Os pagos do mês corrente ficam num grupo "Pagos" no fim (riscados):
 * tocar no círculo deles pede confirmação e desfaz o pagamento — é o
 * único lugar do app que oferece isso (a Agenda não oferece).
 */
function ProximosDiasBase({ hojeIso, onAbrirAgenda }: Props) {
  const colors = useThemeColors();
  const {
    compromissos,
    carregando: carregandoCompromissos,
    adicionarCompromisso,
    editarCompromisso,
    removerCompromisso,
    pagarCompromissoComTransacao,
    desmarcarPagoCompromisso,
  } = useCompromissos();
  const { confirmar } = useDialogo();
  const {
    lembretes,
    carregando: carregandoLembretes,
    adicionarLembrete,
    editarLembrete,
    removerLembrete,
  } = useLembretes();

  const limite = somarDias(hojeIso, HORIZONTE_DIAS);

  const { grupos, restantes } = useMemo(() => {
    const itens: Item[] = [
      ...compromissos
        .filter((c) => !c.pago && c.dataVencimento <= limite)
        .map((c): Item => ({
          tipo: "compromisso",
          id: `c-${c.id}`,
          data: c.dataVencimento,
          compromisso: c,
        })),
      ...lembretes
        .filter((l) => l.data >= hojeIso && l.data <= limite)
        .map((l): Item => ({
          tipo: "lembrete",
          id: `l-${l.id}`,
          data: l.data,
          lembrete: l,
        })),
    ].sort((a, b) => a.data.localeCompare(b.data));

    // Pagos do mês corrente: depois dos pendentes, só se sobrar espaço.
    const inicioMes = `${hojeIso.slice(0, 7)}-01`;
    const pagos: Item[] = compromissos
      .filter(
        (c) =>
          c.pago && c.dataVencimento >= inicioMes && c.dataVencimento <= limite,
      )
      .sort((a, b) => b.dataVencimento.localeCompare(a.dataVencimento))
      .map((c) => ({
        tipo: "compromisso",
        id: `c-${c.id}`,
        data: c.dataVencimento,
        compromisso: c,
      }));

    const visiveis = itens.slice(0, MAX_ITENS);
    const pagosVisiveis = pagos.slice(
      0,
      Math.max(0, MAX_ITENS - visiveis.length),
    );
    const fimSemana = somarDias(hojeIso, 7);
    const atrasados = visiveis.filter((i) => i.data < hojeIso);
    const semana = visiveis.filter(
      (i) => i.data >= hojeIso && i.data <= fimSemana,
    );
    const depois = visiveis.filter((i) => i.data > fimSemana);

    const lista: Grupo[] = [];
    if (atrasados.length) lista.push({ titulo: "Atrasados", itens: atrasados });
    if (semana.length) lista.push({ titulo: "Esta semana", itens: semana });
    if (depois.length) lista.push({ titulo: "Depois", itens: depois });
    if (pagosVisiveis.length)
      lista.push({ titulo: "Pagos", itens: pagosVisiveis });
    return { grupos: lista, restantes: itens.length - visiveis.length };
  }, [compromissos, lembretes, hojeIso, limite]);

  // ---- Modais (mesmo fluxo dos antigos cards) -------------------------
  const [compromissoModal, setCompromissoModal] = useState<{
    aberto: boolean;
    editando: Compromisso | null;
  }>({
    aberto: false,
    editando: null,
  });
  const [lembreteModal, setLembreteModal] = useState<{
    aberto: boolean;
    editando: Lembrete | null;
  }>({
    aberto: false,
    editando: null,
  });
  const [compromissoVinculando, setCompromissoVinculando] =
    useState<Compromisso | null>(null);

  const handleSalvarCompromisso = useCallback(
    async (id: string | null, campos: CamposCompromisso) => {
      if (id) await editarCompromisso(id, campos);
      else await adicionarCompromisso(campos);
    },
    [adicionarCompromisso, editarCompromisso],
  );

  const handleSalvarLembrete = useCallback(
    async (id: string | null, campos: CamposLembrete) => {
      if (id) await editarLembrete(id, campos);
      else await adicionarLembrete(campos);
    },
    [adicionarLembrete, editarLembrete],
  );

  // Círculo: pendente → escolher a transação que pagou; pago → confirmar
  // e remover o vínculo (a transação em si não muda).
  const handleCirculo = useCallback(
    async (c: Compromisso) => {
      if (!c.pago) {
        setCompromissoVinculando(c);
        return;
      }
      const ok = await confirmar({
        titulo: "Remover pagamento?",
        mensagem:
          "Isso remove apenas o vínculo com a transação e a conta volta a ficar pendente. A transação em si não é alterada nem excluída.",
        textoConfirmar: "Remover",
        destrutivo: true,
      });
      if (ok) void desmarcarPagoCompromisso(c.id);
    },
    [confirmar, desmarcarPagoCompromisso],
  );

  const handleVincular = useCallback(
    async (transacaoId: string) => {
      if (compromissoVinculando)
        await pagarCompromissoComTransacao(
          compromissoVinculando.id,
          transacaoId,
        );
    },
    [compromissoVinculando, pagarCompromissoComTransacao],
  );

  if (carregandoCompromissos || carregandoLembretes)
    return <CompromissosSkeleton />;

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <View className="flex-row justify-between items-center mb-1">
        <Text
          style={{ fontSize: moderateScale(15) }}
          className="text-main-text font-Inter-Medium"
        >
          Próximos {HORIZONTE_DIAS} dias
        </Text>
        <View className="flex-row items-center gap-4">
          <Pressable
            onPress={onAbrirAgenda}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Abrir agenda"
          >
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-active-icon font-Inter-Medium"
            >
              Agenda
            </Text>
          </Pressable>
          <DropdownMenu
            largura={190}
            alinhamento="direita"
            trigger={({ abrir }) => (
              <Pressable
                onPress={abrir}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Adicionar conta a pagar ou lembrete"
              >
                <Ionicons
                  name="add-circle-outline"
                  color={colors["active-icon"]}
                  size={20}
                />
              </Pressable>
            )}
          >
            {({ fechar }) => (
              <View className="py-1">
                <OpcaoMenu
                  icone="receipt-outline"
                  texto="Conta a pagar"
                  onPress={() => {
                    fechar();
                    setCompromissoModal({ aberto: true, editando: null });
                  }}
                />
                <OpcaoMenu
                  icone="alarm-outline"
                  texto="Lembrete"
                  onPress={() => {
                    fechar();
                    setLembreteModal({ aberto: true, editando: null });
                  }}
                />
              </View>
            )}
          </DropdownMenu>
        </View>
      </View>

      {grupos.length === 0 ? (
        <View className="items-center py-6">
          <Ionicons
            name="checkmark-done-outline"
            color={colors["desactived-text"]}
            size={26}
          />
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-desactived-text text-center mt-2"
          >
            Nada vencendo nos próximos {HORIZONTE_DIAS} dias.
          </Text>
        </View>
      ) : (
        grupos.map((grupo) => (
          <View key={grupo.titulo} className="mt-2">
            <Text
              style={{ fontSize: moderateScale(10.5) }}
              className={`${grupo.titulo === "Atrasados" ? "text-error-color" : "text-desactived-text"} font-Inter-Medium mb-0.5`}
            >
              {grupo.titulo}
            </Text>
            {grupo.itens.map((item) =>
              item.tipo === "compromisso" ? (
                <LinhaCompromisso
                  key={item.id}
                  compromisso={item.compromisso}
                  hojeIso={hojeIso}
                  onCirculo={handleCirculo}
                  onEditar={(c) =>
                    setCompromissoModal({ aberto: true, editando: c })
                  }
                />
              ) : (
                <LinhaLembrete
                  key={item.id}
                  lembrete={item.lembrete}
                  hojeIso={hojeIso}
                  onEditar={(l) =>
                    setLembreteModal({ aberto: true, editando: l })
                  }
                />
              ),
            )}
          </View>
        ))
      )}

      {restantes > 0 && (
        <Pressable
          onPress={onAbrirAgenda}
          hitSlop={8}
          className="pt-3 items-center"
          accessibilityRole="button"
        >
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-active-icon font-Inter-Medium"
          >
            +{restantes} na agenda
          </Text>
        </Pressable>
      )}

      <EditarCompromissoModal
        visivel={compromissoModal.aberto}
        compromissoEditando={compromissoModal.editando}
        onFechar={() => setCompromissoModal({ aberto: false, editando: null })}
        onSalvar={handleSalvarCompromisso}
        onExcluir={removerCompromisso}
      />
      <VincularTransacaoCompromissoModal
        visivel={compromissoVinculando !== null}
        compromisso={compromissoVinculando}
        onFechar={() => setCompromissoVinculando(null)}
        onVincular={handleVincular}
      />
      <EditarLembreteModal
        visivel={lembreteModal.aberto}
        lembreteEditando={lembreteModal.editando}
        onFechar={() => setLembreteModal({ aberto: false, editando: null })}
        onSalvar={handleSalvarLembrete}
        onExcluir={removerLembrete}
      />
    </View>
  );
}

function OpcaoMenu({
  icone,
  texto,
  onPress,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  texto: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 px-4 py-3 active:opacity-70"
      accessibilityRole="button"
    >
      <Ionicons name={icone} color={colors["active-icon"]} size={16} />
      <Text style={{ fontSize: moderateScale(13) }} className="text-main-text">
        {texto}
      </Text>
    </Pressable>
  );
}

const LinhaCompromisso = memo(function LinhaCompromisso({
  compromisso,
  hojeIso,
  onCirculo,
  onEditar,
}: {
  compromisso: Compromisso;
  hojeIso: string;
  onCirculo: (c: Compromisso) => void;
  onEditar: (c: Compromisso) => void;
}) {
  // Trava toque duplo rápido no círculo (abriria o modal duas vezes).
  const processando = useRef(false);
  const pago = compromisso.pago;
  const vencido = !pago && diasEntre(hojeIso, compromisso.dataVencimento) < 0;
  const prazo = pago
    ? "Pago"
    : vencido
      ? `Venceu ${textoPrazo(hojeIso, compromisso.dataVencimento).toLowerCase()}`
      : textoPrazo(hojeIso, compromisso.dataVencimento);

  return (
    <Pressable
      onLongPress={() => onEditar(compromisso)}
      delayLongPress={350}
      className="flex-row items-center py-2.5 border-b border-lines-divisions-30 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${compromisso.nome}, ${FormatToCurrency(compromisso.valor)}, ${prazo}. Toque e segure para editar.`}
    >
      <Pressable
        onPress={() => {
          if (processando.current) return;
          processando.current = true;
          onCirculo(compromisso);
          setTimeout(() => (processando.current = false), 400);
        }}
        hitSlop={8}
        className="mr-2.5"
        accessibilityRole="checkbox"
        accessibilityState={{ checked: pago }}
        accessibilityLabel={pago ? "Remover pagamento" : "Registrar pagamento"}
      >
        <View
          className={`w-5 h-5 rounded-full border items-center justify-center ${pago ? "bg-sucess-color border-sucess-color" : "border-input-border"}`}
        >
          {pago && <Ionicons name="checkmark" color="#fff" size={12} />}
        </View>
      </Pressable>
      <View
        style={{ backgroundColor: `${compromisso.cor}22` }}
        className="w-8 h-8 rounded-full items-center justify-center mr-2.5"
      >
        <Ionicons
          name={compromisso.icone as keyof typeof Ionicons.glyphMap}
          color={compromisso.cor}
          size={14}
        />
      </View>
      <View className="flex-1">
        <Text
          style={{ fontSize: moderateScale(13) }}
          className={
            pago
              ? "text-desactived-text font-Inter-Medium line-through"
              : "text-main-text font-Inter-Medium"
          }
          numberOfLines={1}
        >
          {compromisso.nome}
        </Text>
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className={
            vencido
              ? "text-error-color"
              : pago
                ? "text-sucess-color"
                : "text-desactived-text"
          }
          numberOfLines={1}
        >
          {prazo}
        </Text>
      </View>
      <Text
        style={{ fontSize: moderateScale(13) }}
        className={
          pago
            ? "text-desactived-text font-Inter-Medium"
            : "text-main-text font-Inter-Medium"
        }
        numberOfLines={1}
      >
        {FormatToCurrency(compromisso.valor)}
      </Text>
    </Pressable>
  );
});

const LinhaLembrete = memo(function LinhaLembrete({
  lembrete,
  hojeIso,
  onEditar,
}: {
  lembrete: Lembrete;
  hojeIso: string;
  onEditar: (l: Lembrete) => void;
}) {
  const colors = useThemeColors();
  const prazo = `${textoPrazo(hojeIso, lembrete.data)} às ${lembrete.hora}`;
  return (
    <Pressable
      onLongPress={() => onEditar(lembrete)}
      delayLongPress={350}
      className="flex-row items-center py-2.5 border-b border-lines-divisions-30 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`Lembrete: ${lembrete.titulo}, ${prazo}. Toque e segure para editar.`}
    >
      {/* Espaço do círculo de pagamento, para os textos alinharem com os compromissos. */}
      <View className="w-5 mr-2.5" />
      <View
        style={{ backgroundColor: `${colors["active-icon"]}22` }}
        className="w-8 h-8 rounded-full items-center justify-center mr-2.5"
      >
        <Ionicons
          name="alarm-outline"
          color={colors["active-icon"]}
          size={14}
        />
      </View>
      <View className="flex-1">
        <Text
          style={{ fontSize: moderateScale(13) }}
          className="text-main-text font-Inter-Medium"
          numberOfLines={1}
        >
          {lembrete.titulo}
        </Text>
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className="text-desactived-text"
          numberOfLines={1}
        >
          {prazo}
        </Text>
      </View>
      <Text
        style={{ fontSize: moderateScale(11) }}
        className="text-desactived-text"
      >
        Lembrete
      </Text>
    </Pressable>
  );
});

export const ProximosDias = memo(ProximosDiasBase);
