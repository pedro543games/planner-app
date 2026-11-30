import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Ionicons } from "@expo/vector-icons";
import { Animated, View, Text, Pressable } from "react-native";
import { Carregando } from "@/components/common/Carregando";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { obterCategoriaPorId } from "@/database/categorias";
import { listarResumoPorCategoria } from "@/database/queries";
import { somarCompromissosNaoPagosPorCategoria } from "@/database/compromissosQueries";
import {
  LimiteCategoria,
  calcularPercentualLimite,
  obterMesAnteriorComLimites,
} from "@/database/limitesCategoriaQueries";
import { useLimitesOrcamento } from "@/context/LimitesOrcamentoContext";
import { useTransacoes } from "@/context/TransacoesContext";
import { useProgressoEntrada } from "@/components/common/animacoes";

const NOMES_MES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "aaaa-mm" -> "setembro" (ou "setembro de 2025" se for de outro ano). */
function rotuloMes(mesAno: string, anoReferencia: number): string {
  const [a, m] = mesAno.split("-").map(Number);
  return a === anoReferencia ? NOMES_MES[m - 1] : `${NOMES_MES[m - 1]} de ${a}`;
}

type Props = {
  anoExibido: number;
  mesExibido: number; // 0-11
  // O modal de definir/editar limite vive no OrcamentoResumo (pai),
  // porque a Visão geral também o abre. Este card só dispara.
  onAbrirNovoLimite: () => void;
  onEditarLimite: (limite: LimiteCategoria) => void;
  /** Nomes das categorias acima do limite — para a dica do momento. */
  onCategoriasEstouradas?: (nomes: string[]) => void;
};

function paraIso(ano: number, mes0a11: number, dia: number): string {
  return `${ano}-${String(mes0a11 + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

// A partir daqui a barra fica em "atenção" (amarelo); acima de 100%, vermelha.
const LIMIAR_ATENCAO = 80;

const ItemLimite = memo(function ItemLimite({
  limite,
  gasto,
  aVencer,
  isLast,
  progresso,
  onPress,
}: {
  limite: LimiteCategoria;
  gasto: number;
  // Compromissos não pagos desta categoria no mês (ainda vão sair).
  aVencer: number;
  isLast: boolean;
  progresso: Animated.Value;
  onPress: (limite: LimiteCategoria) => void;
}) {
  const colors = useThemeColors();
  const categoria = obterCategoriaPorId(limite.categoriaId);
  const corCategoria = categoria?.cor ?? colors["desactived-text"];
  const icone = categoria?.icone ?? "help-circle-outline";
  const nome = categoria?.nome ?? limite.categoriaId;

  // % real (pode passar de 100) para o estado; a barra usa a escala do
  // limite e corta em 100%.
  const percentualReal =
    limite.valorLimite > 0 ? Math.round((gasto / limite.valorLimite) * 100) : 0;
  const estourou = gasto > limite.valorLimite;
  const corEstado = estourou
    ? colors["error-color"]
    : percentualReal >= LIMIAR_ATENCAO
      ? colors["warn-color"]
      : colors["active-icon"];
  const pctGasto = Math.min(
    100,
    calcularPercentualLimite(gasto, limite.valorLimite),
  );
  const pctAVencer = Math.max(
    0,
    Math.min(100 - pctGasto, (aVencer / limite.valorLimite) * 100),
  );
  const largura = (pct: number) =>
    progresso.interpolate({
      inputRange: [0, 1],
      outputRange: ["0%", `${pct}%`],
    });

  return (
    <Pressable
      onPress={() => onPress(limite)}
      className={`flex-row items-center gap-3 py-3 active:opacity-70 ${isLast ? "" : "border-b border-lines-divisions-30"}`}
      accessibilityRole="button"
      accessibilityLabel={`${nome}, ${FormatToCurrency(gasto)} de ${FormatToCurrency(limite.valorLimite)}, ${percentualReal}% usado. Toque para editar.`}
    >
      <View
        style={{ backgroundColor: `${corCategoria}22` }}
        className="w-9 h-9 rounded-full items-center justify-center flex-shrink-0"
      >
        <Ionicons name={icone} color={corCategoria} size={17} />
      </View>

      <View className="flex-1">
        <View className="flex-row justify-between items-baseline mb-1.5">
          <Text
            style={{ fontSize: moderateScale(13.5) }}
            className="text-main-text font-Inter-Medium flex-1 pr-2"
            numberOfLines={1}
          >
            {nome}
          </Text>
          <Text
            style={{ fontSize: moderateScale(11.5) }}
            className={
              estourou
                ? "text-error-color font-Inter-Medium"
                : "text-second-text"
            }
            numberOfLines={1}
          >
            {FormatToCurrency(gasto)} / {FormatToCurrency(limite.valorLimite)} ·{" "}
            {percentualReal}%
          </Text>
        </View>
        <View className="h-1.5 bg-lines-divisions rounded-full overflow-hidden flex-row">
          <Animated.View
            style={{ width: largura(pctGasto), backgroundColor: corEstado }}
            className="h-full"
          />
          {/* A vencer: parte clara (hex + alfa por style). */}
          <Animated.View
            style={{
              width: largura(pctAVencer),
              backgroundColor: `${corEstado}59`,
            }}
            className="h-full"
          />
        </View>
        {aVencer > 0 && (
          <Text
            style={{ fontSize: moderateScale(10.5) }}
            className="text-desactived-text mt-1"
            numberOfLines={1}
          >
            + {FormatToCurrency(aVencer)} a vencer
          </Text>
        )}
      </View>
    </Pressable>
  );
});

function CategoriasOrcamentoBase({
  anoExibido,
  mesExibido,
  onAbrirNovoLimite,
  onEditarLimite,
  onCategoriasEstouradas,
}: Props) {
  const colors = useThemeColors();
  // Recarrega quando uma transação é criada/editada/excluída sem
  // trocar de tela (ex: pelo "+" do footer).
  const { versaoDados } = useTransacoes();
  const cardTitleSize = moderateScale(15);
  const actionTextSize = moderateScale(12);
  const emptySize = moderateScale(12);

  const { limites, carregando, definirMesExibido, copiarLimitesDe } =
    useLimitesOrcamento();
  // Mês anterior com limites — oferecido para copiar quando este mês está vazio.
  const [mesParaCopiar, setMesParaCopiar] = useState<string | null>(null);
  const [copiando, setCopiando] = useState(false);

  // Mantém o contexto de limites apontando para o mês exibido no card.
  const mesAnoExibido = useMemo(
    () => `${anoExibido}-${String(mesExibido + 1).padStart(2, "0")}`,
    [anoExibido, mesExibido],
  );
  useEffect(() => {
    definirMesExibido(mesAnoExibido);
  }, [mesAnoExibido, definirMesExibido]);

  // Realizado por categoria no mês — reaproveita listarResumoPorCategoria
  // (GROUP BY no banco), sem query duplicada.
  const [gastoPorCategoria, setGastoPorCategoria] = useState<
    Map<string, number>
  >(new Map());
  const [aVencerPorCategoria, setAVencerPorCategoria] = useState<
    Map<string, number>
  >(new Map());
  const [carregandoGasto, setCarregandoGasto] = useState(true);

  useEffect(() => {
    let ativo = true;
    setCarregandoGasto(true);

    const inicio = paraIso(anoExibido, mesExibido, 1);
    const fimObj = new Date(anoExibido, mesExibido + 1, 0);
    const fim = paraIso(
      fimObj.getFullYear(),
      fimObj.getMonth(),
      fimObj.getDate(),
    );

    Promise.all([
      listarResumoPorCategoria({ dataInicio: inicio, dataFim: fim }),
      somarCompromissosNaoPagosPorCategoria(inicio, fim),
    ])
      .then(([linhas, aVencer]) => {
        if (!ativo) return;
        const mapa = new Map<string, number>();
        for (const linha of linhas) {
          if (linha.categoriaId) mapa.set(linha.categoriaId, linha.totalSaidas);
        }
        setGastoPorCategoria(mapa);
        setAVencerPorCategoria(aVencer);
      })
      .catch((e) =>
        console.warn("[CategoriasOrcamento] Falha ao carregar dados:", e),
      )
      .finally(() => {
        if (ativo) setCarregandoGasto(false);
      });

    return () => {
      ativo = false;
    };
  }, [anoExibido, mesExibido, versaoDados]);

  useEffect(() => {
    let ativo = true;
    if (carregando || limites.length > 0) return;
    obterMesAnteriorComLimites(mesAnoExibido)
      .then((mes) => {
        if (ativo) setMesParaCopiar(mes);
      })
      .catch((e) =>
        console.warn("[CategoriasOrcamento] Falha ao buscar mês anterior:", e),
      );
    return () => {
      ativo = false;
    };
  }, [carregando, limites.length, mesAnoExibido]);

  const handleCopiar = useCallback(async () => {
    if (!mesParaCopiar || copiando) return;
    setCopiando(true);
    try {
      await copiarLimitesDe(mesParaCopiar);
    } catch (e) {
      console.warn("[CategoriasOrcamento] Falha ao copiar limites:", e);
    } finally {
      setCopiando(false);
    }
  }, [mesParaCopiar, copiando, copiarLimitesDe]);

  const ocupado = carregando || carregandoGasto;

  // Mais apertadas primeiro (% do limite, contando o que já foi gasto).
  const ordenados = useMemo(
    () =>
      [...limites].sort(
        (a, b) =>
          (gastoPorCategoria.get(b.categoriaId) ?? 0) / b.valorLimite -
          (gastoPorCategoria.get(a.categoriaId) ?? 0) / a.valorLimite,
      ),
    [limites, gastoPorCategoria],
  );
  const totalLimites = limites.reduce((acc, l) => acc + l.valorLimite, 0);
  const totalGasto = limites.reduce(
    (acc, l) => acc + (gastoPorCategoria.get(l.categoriaId) ?? 0),
    0,
  );

  // Barras crescem juntas quando os dados chegam/mudam.
  const progresso = useProgressoEntrada(
    `${mesAnoExibido}:${totalGasto}:${totalLimites}`,
    800,
  );

  const nomesEstourados = ordenados
    .filter((l) => (gastoPorCategoria.get(l.categoriaId) ?? 0) > l.valorLimite)
    .map((l) => obterCategoriaPorId(l.categoriaId)?.nome ?? l.categoriaId)
    .join("|");
  useEffect(() => {
    if (!carregandoGasto)
      onCategoriasEstouradas?.(
        nomesEstourados ? nomesEstourados.split("|") : [],
      );
  }, [nomesEstourados, carregandoGasto, onCategoriasEstouradas]);

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <View className="flex-row justify-between items-center mb-1">
        <Text
          style={{ fontSize: cardTitleSize }}
          className="text-main-text font-Inter-Medium"
        >
          Limites por categoria
        </Text>
        <Pressable
          onPress={onAbrirNovoLimite}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Adicionar limite de categoria"
          className="flex-row items-center gap-1"
        >
          <Ionicons name="add" color={colors["active-icon"]} size={15} />
          <Text
            style={{ fontSize: actionTextSize }}
            className="text-active-icon font-Inter-Medium"
          >
            Limite
          </Text>
        </Pressable>
      </View>
      {limites.length > 0 && (
        <Text
          style={{ fontSize: moderateScale(11.5) }}
          className="text-second-text mb-1"
        >
          {FormatToCurrency(totalGasto)} de {FormatToCurrency(totalLimites)} em
          limites
        </Text>
      )}

      {ocupado && limites.length === 0 ? (
        <View className="items-center py-8">
          <Carregando />
        </View>
      ) : limites.length === 0 ? (
        <View className="items-center py-8">
          <Ionicons
            name="pricetag-outline"
            color={colors["desactived-text"]}
            size={26}
          />
          <Text
            style={{ fontSize: emptySize }}
            className="text-desactived-text text-center mt-2 px-6"
          >
            Nenhum limite definido. Toque em “+ Limite” para escolher uma
            categoria.
          </Text>
          {mesParaCopiar && (
            <Pressable
              onPress={handleCopiar}
              disabled={copiando}
              style={{ borderColor: colors["active-icon"] }}
              className="mt-4 flex-row items-center gap-1.5 border rounded-lg px-3 py-2 active:opacity-70"
              accessibilityRole="button"
            >
              <Ionicons
                name="copy-outline"
                size={14}
                color={colors["active-icon"]}
              />
              <Text
                style={{ fontSize: emptySize, color: colors["active-icon"] }}
                className="font-Inter-Medium"
              >
                {copiando
                  ? "Copiando..."
                  : `Copiar limites de ${rotuloMes(mesParaCopiar, anoExibido)}`}
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        ordenados.map((limite, index) => (
          <ItemLimite
            key={limite.categoriaId}
            limite={limite}
            gasto={gastoPorCategoria.get(limite.categoriaId) ?? 0}
            aVencer={aVencerPorCategoria.get(limite.categoriaId) ?? 0}
            isLast={index === ordenados.length - 1}
            progresso={progresso}
            onPress={onEditarLimite}
          />
        ))
      )}
    </View>
  );
}

export const CategoriasOrcamento = memo(CategoriasOrcamentoBase);
