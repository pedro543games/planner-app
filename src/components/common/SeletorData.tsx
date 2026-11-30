import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Animated,
  PanResponder,
  Easing,
} from "react-native";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { FolhaSelecao } from "@/components/common/FolhaSelecao";
import {
  listarDiasMarcados,
  TipoDiasMarcados,
} from "@/database/diasMarcadosQueries";
import { dataHojeIso } from "@/utils/dateUtils";
import {
  DIAS_SEMANA,
  NOMES_MESES,
  dividirEmSemanas,
  montarGrade,
} from "@/utils/gradeCalendario";
import { LinhaCampo } from "@/components/common/FolhaFormulario";

// Azul fixo da linha de data (mesma ideia das cores de categoria).
const COR_DATA = "#378ADD";

const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Seg, 30 de novembro" — a data escolhida em destaque no topo da folha. */
function dataPorExtenso(dataIso: string | null): string {
  if (!dataIso) return "Escolha uma data";
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  const semana = new Date(ano, mes - 1, dia).getDay();
  return `${DIAS_CURTOS[semana]}, ${dia} de ${NOMES_MESES[mes - 1].toLowerCase()}`;
}

/** Quanto arrastar na horizontal para trocar de mês. */
const LIMIAR_DESLIZE = 50;

/** Ontem em "YYYY-MM-DD", no fuso local. */
function dataOntemIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

type Props = {
  label: string;
  valorIso: string | null;
  onChange: (dataIso: string) => void;
  minimoHoje?: boolean;
  /** "linha": gatilho no formato LinhaCampo (folhas de formulário). */
  variante?: "campo" | "linha";
  /** Só no modo linha: chips "Hoje / Ontem / Outra data" em vez do valor. */
  atalhos?: boolean;
  /** Sem divisor embaixo (última linha do GrupoLinhas). */
  ultima?: boolean;
  /** Ícone da linha (padrão: calendário). */
  icone?: keyof typeof Ionicons.glyphMap;
  /** Bolinha nos dias do mês que já têm lançamento desse tipo. */
  marcarDias?: TipoDiasMarcados;
};

// Visões do calendário: grade de dias (padrão), grade de meses do ano
// exibido e grade de anos — as duas últimas existem para pular rápido
// para datas distantes (prazo de meta, fim de recorrência) sem tocar
// na seta de mês dezenas de vezes.
type Visao = "dias" | "meses" | "anos";

// Quantos anos cabem numa página da visão de anos (grade 3 x 4).
const ANOS_POR_PAGINA = 12;

function formatarExibicao(dataIso: string | null): string {
  if (!dataIso) return "Selecionar data";
  const [ano, mes, dia] = dataIso.split("-");
  return `${dia}/${mes}/${ano}`;
}

/** "YYYY-MM-DD" -> { ano, mes (0-11) }. Sem `new Date(iso)` para não cair no fuso UTC. */
function anoMesDoIso(dataIso: string): { ano: number; mes: number } {
  const [ano, mes] = dataIso.split("-").map(Number);
  return { ano, mes: mes - 1 };
}

/**
 * Campo de data com calendário próprio do app (substitui o diálogo
 * nativo do Android). Abre numa FolhaSelecao por cima do formulário que
 * contém o campo — por isso o overlay é mais leve e o card elevado,
 * para não escurecer demais a tela com dois overlays somados.
 */
/**
 * Um dia da grade. Memorizado e SEM className: são 42 por mês e o
 * NativeWind processa cada className em tempo de execução — trocar de
 * mês re-renderizava ~130 componentes estilizados. Pior: o dia escolhido
 * trocava "text-main-text" (variável de tema) por "text-white" (sem
 * variável), e o react-native-css REMONTA o componente nesse caso (o
 * aviso "added or removed a variable" no log). Com estilos fixos e
 * memo, só as células que mudam de estado re-renderizam.
 */
const CelulaDia = memo(function CelulaDia({
  dataIso,
  numero,
  selecionado,
  ehHoje,
  desabilitado,
  foraDoMes,
  tamanhoFonte,
  corDestaque,
  corTexto,
  corApagada,
  marcado,
  onSelecionar,
}: {
  dataIso: string;
  numero: number;
  selecionado: boolean;
  ehHoje: boolean;
  desabilitado: boolean;
  foraDoMes: boolean;
  tamanhoFonte: number;
  corDestaque: string;
  corTexto: string;
  corApagada: string;
  /** Dia com lançamento (bolinha embaixo do número). */
  marcado: boolean;
  onSelecionar: (dataIso: string) => void;
}) {
  const [, mesCel, diaCel] = dataIso.split("-").map(Number);
  const cor = selecionado
    ? "#FFFFFF"
    : desabilitado
      ? `${corApagada}66`
      : foraDoMes
        ? `${corApagada}99`
        : ehHoje
          ? corDestaque
          : corTexto;
  return (
    <Pressable
      onPress={() => onSelecionar(dataIso)}
      disabled={desabilitado}
      style={estilosCelula.toque}
      accessibilityRole="button"
      accessibilityState={{ selected: selecionado, disabled: desabilitado }}
      accessibilityLabel={`${diaCel} de ${NOMES_MESES[mesCel - 1].toLowerCase()}`}
    >
      <View
        style={[
          estilosCelula.circulo,
          selecionado
            ? { backgroundColor: corDestaque }
            : ehHoje
              ? { borderWidth: 1, borderColor: corDestaque }
              : null,
        ]}
      >
        <Text
          style={{
            fontSize: tamanhoFonte,
            color: cor,
            fontFamily: selecionado
              ? "Inter-SemiBold"
              : ehHoje
                ? "Inter-Medium"
                : "Inter-Regular",
          }}
        >
          {numero}
        </Text>
      </View>
      {marcado && (
        <View
          style={[
            estilosCelula.bolinha,
            { backgroundColor: selecionado ? corDestaque : "#F87171" },
          ]}
        />
      )}
    </Pressable>
  );
});

const estilosCelula = StyleSheet.create({
  toque: { flex: 1, alignItems: "center", paddingVertical: 4 },
  bolinha: {
    position: "absolute",
    bottom: 1,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  circulo: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});

function SeletorDataBase({
  label,
  valorIso,
  onChange,
  minimoHoje,
  variante = "campo",
  atalhos,
  ultima,
  icone = "calendar-outline",
  marcarDias,
}: Props) {
  const colors = useThemeColors();
  const labelSize = moderateScale(11);
  const valueSize = moderateScale(14);
  const tituloSize = moderateScale(15);
  const diaSemanaSize = moderateScale(10);
  const diaNumeroSize = moderateScale(14);
  const botaoSize = moderateScale(13);

  const [aberto, setAberto] = useState(false);
  const [visao, setVisao] = useState<Visao>("dias");
  const [anoExibido, setAnoExibido] = useState(0);
  const [mesExibido, setMesExibido] = useState(0);
  const [inicioPaginaAnos, setInicioPaginaAnos] = useState(0);

  // "Hoje" é recalculado a cada abertura — o modal pode ser aberto
  // depois da meia-noite com o app ainda aberto.
  const [hojeIso, setHojeIso] = useState(dataHojeIso);
  const hoje = anoMesDoIso(hojeIso);

  const handleAbrir = useCallback(() => {
    const agora = dataHojeIso();
    const base = anoMesDoIso(valorIso ?? agora);
    setHojeIso(agora);
    setAnoExibido(base.ano);
    setMesExibido(base.mes);
    setInicioPaginaAnos(base.ano - (ANOS_POR_PAGINA / 2 - 1));
    setVisao("dias");
    setAberto(true);
  }, [valorIso]);

  const handleFechar = useCallback(() => setAberto(false), []);

  const handleSelecionarDia = useCallback(
    (dataIso: string) => {
      onChange(dataIso);
      setAberto(false);
    },
    [onChange],
  );

  // Com `minimoHoje`, meses/anos inteiramente no passado ficam
  // desabilitados e a navegação não volta para antes do mês atual.
  const mesBloqueado = useCallback(
    (ano: number, mes: number) =>
      !!minimoHoje && (ano < hoje.ano || (ano === hoje.ano && mes < hoje.mes)),
    [minimoHoje, hoje.ano, hoje.mes],
  );
  const anoBloqueado = useCallback(
    (ano: number) => !!minimoHoje && ano < hoje.ano,
    [minimoHoje, hoje.ano],
  );

  const mudarMes = useCallback(
    (delta: number) => {
      const total = anoExibido * 12 + mesExibido + delta;
      const novoAno = Math.floor(total / 12);
      const novoMes = total - novoAno * 12;
      if (mesBloqueado(novoAno, novoMes)) return;
      setAnoExibido(novoAno);
      setMesExibido(novoMes);
    },
    [anoExibido, mesExibido, mesBloqueado],
  );

  const semanas = useMemo(
    () => dividirEmSemanas(montarGrade(anoExibido, mesExibido)),
    [anoExibido, mesExibido],
  );

  const voltarBloqueado =
    visao === "dias"
      ? mesBloqueado(
          mesExibido === 0 ? anoExibido - 1 : anoExibido,
          mesExibido === 0 ? 11 : mesExibido - 1,
        )
      : visao === "meses"
        ? anoBloqueado(anoExibido - 1)
        : anoBloqueado(inicioPaginaAnos - 1);

  const handleVoltar = useCallback(() => {
    if (visao === "dias") mudarMes(-1);
    else if (visao === "meses") setAnoExibido((a) => a - 1);
    else setInicioPaginaAnos((a) => a - ANOS_POR_PAGINA);
  }, [visao, mudarMes]);

  const handleAvancar = useCallback(() => {
    if (visao === "dias") mudarMes(1);
    else if (visao === "meses") setAnoExibido((a) => a + 1);
    else setInicioPaginaAnos((a) => a + ANOS_POR_PAGINA);
  }, [visao, mudarMes]);

  // Toque no título sobe um nível: dias -> meses -> anos.
  const handleTitulo = useCallback(() => {
    if (visao === "dias") setVisao("meses");
    else if (visao === "meses") {
      setInicioPaginaAnos(anoExibido - (ANOS_POR_PAGINA / 2 - 1));
      setVisao("anos");
    }
  }, [visao, anoExibido]);

  // ---- Bolinhas: dias do mês exibido que já têm lançamento ----------
  const [diasMarcados, setDiasMarcados] = useState<Set<string>>(
    () => new Set(),
  );
  useEffect(() => {
    if (!aberto || !marcarDias || visao !== "dias") return;
    let ativo = true;
    listarDiasMarcados(marcarDias, anoExibido, mesExibido)
      .then((dias) => {
        if (ativo) setDiasMarcados(dias);
      })
      .catch((e) =>
        console.warn("[SeletorData] Falha ao ler dias marcados:", e),
      );
    return () => {
      ativo = false;
    };
  }, [aberto, marcarDias, visao, anoExibido, mesExibido]);

  // ---- Fora do mês de hoje: botão "Hoje" no cabeçalho volta para ele --
  const foraDoMesAtual =
    visao !== "dias" || anoExibido !== hoje.ano || mesExibido !== hoje.mes;
  const handleIrParaHoje = useCallback(() => {
    setAnoExibido(hoje.ano);
    setMesExibido(hoje.mes);
    setVisao("dias");
  }, [hoje.ano, hoje.mes]);

  // ---- Arrastar para o lado troca de mês (a grade desliza junto) ------
  const deslize = useState(() => new Animated.Value(0))[0];
  const trocarMesAnimado = useCallback(
    (direcao: 1 | -1) => {
      if (direcao === -1 && voltarBloqueado) {
        Animated.spring(deslize, { toValue: 0, useNativeDriver: true }).start();
        return;
      }
      Animated.timing(deslize, {
        toValue: -direcao * 60,
        duration: 110,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(() => {
        mudarMes(direcao);
        deslize.setValue(direcao * 60);
        Animated.timing(deslize, {
          toValue: 0,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    },
    [deslize, mudarMes, voltarBloqueado],
  );
  // Recriado quando o mês muda (trocarMesAnimado depende dele) — barato,
  // e evita ler refs dentro do gesto.
  const gestoMes = useMemo(
    () =>
      PanResponder.create({
        // Só gesto HORIZONTAL claro; vertical continua sendo da rolagem.
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_e, g) => deslize.setValue(g.dx * 0.5),
        onPanResponderRelease: (_e, g) => {
          if (g.dx < -LIMIAR_DESLIZE) trocarMesAnimado(1);
          else if (g.dx > LIMIAR_DESLIZE) trocarMesAnimado(-1);
          else
            Animated.spring(deslize, {
              toValue: 0,
              useNativeDriver: true,
            }).start();
        },
        onPanResponderTerminate: () =>
          Animated.spring(deslize, {
            toValue: 0,
            useNativeDriver: true,
          }).start(),
      }),
    [deslize, trocarMesAnimado],
  );
  const opacidadeGrade = deslize.interpolate({
    inputRange: [-60, 0, 60],
    outputRange: [0.2, 1, 0.2],
    extrapolate: "clamp",
  });

  // Setas: na grade de dias também deslizam; nas outras visões, direto.
  const handleSetaVoltar = useCallback(() => {
    if (visao === "dias") trocarMesAnimado(-1);
    else handleVoltar();
  }, [visao, trocarMesAnimado, handleVoltar]);
  const handleSetaAvancar = useCallback(() => {
    if (visao === "dias") trocarMesAnimado(1);
    else handleAvancar();
  }, [visao, trocarMesAnimado, handleAvancar]);

  // Atalhos DENTRO da folha (além dos chips da linha do formulário).
  const inicioDoMesIso = `${hojeIso.slice(0, 8)}01`;
  const atalhosFolha: { rotulo: string; dataIso: string }[] = [
    { rotulo: "Hoje", dataIso: hojeIso },
    ...(minimoHoje
      ? []
      : [
          { rotulo: "Ontem", dataIso: dataOntemIso() },
          { rotulo: "Início do mês", dataIso: inicioDoMesIso },
        ]),
  ];

  const tituloCabecalho =
    visao === "dias"
      ? `${NOMES_MESES[mesExibido]} ${anoExibido}`
      : visao === "meses"
        ? String(anoExibido)
        : `${inicioPaginaAnos} – ${inicioPaginaAnos + ANOS_POR_PAGINA - 1}`;

  // Atalhos (modo linha): a maioria das transações é de hoje ou ontem.
  const hojeAtalho = dataHojeIso();
  const ontemAtalho = dataOntemIso();
  const ehOutraData =
    !!valorIso && valorIso !== hojeAtalho && valorIso !== ontemAtalho;
  const chip = (rotulo: string, ativo: boolean, onPress: () => void) => (
    <Pressable
      key={rotulo}
      onPress={onPress}
      hitSlop={4}
      style={
        ativo
          ? {
              borderColor: colors["active-icon"],
              backgroundColor: `${colors["active-icon"]}26`,
            }
          : { borderColor: colors["lines-divisions"] }
      }
      className="border rounded-full px-2.5 py-1 active:opacity-70"
      accessibilityRole="radio"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={rotulo}
    >
      <Text
        style={{ fontSize: moderateScale(11.5) }}
        className={
          ativo ? "text-active-icon font-Inter-Medium" : "text-second-text"
        }
      >
        {rotulo}
      </Text>
    </Pressable>
  );

  return (
    <View>
      {variante === "linha" ? (
        <LinhaCampo
          icone={icone}
          cor={COR_DATA}
          rotulo={label}
          valor={valorIso ? formatarExibicao(valorIso) : null}
          valorVazio="Escolher"
          onPress={atalhos ? undefined : handleAbrir}
          ultima={ultima}
          direita={
            atalhos ? (
              <View className="flex-1 flex-row justify-end gap-1.5">
                {chip("Hoje", valorIso === hojeAtalho, () =>
                  onChange(hojeAtalho),
                )}
                {!minimoHoje &&
                  chip("Ontem", valorIso === ontemAtalho, () =>
                    onChange(ontemAtalho),
                  )}
                {chip(
                  ehOutraData
                    ? formatarExibicao(valorIso).slice(0, 5)
                    : "Outra",
                  ehOutraData,
                  handleAbrir,
                )}
              </View>
            ) : undefined
          }
        />
      ) : (
        <>
          <Text
            style={{ fontSize: labelSize }}
            className="text-second-text mb-1.5"
          >
            {label}
          </Text>

          <Pressable
            onPress={handleAbrir}
            className="bg-input-background border border-input-border rounded-xl px-3 py-3 flex-row items-center justify-between active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${formatarExibicao(valorIso)}`}
          >
            <Text
              style={{ fontSize: valueSize }}
              className={valorIso ? "text-main-text" : "text-desactived-text"}
            >
              {formatarExibicao(valorIso)}
            </Text>
            <Ionicons
              name="calendar-outline"
              color={colors["active-icon"]}
              size={18}
            />
          </Pressable>
        </>
      )}

      <FolhaSelecao
        visivel={aberto}
        onFechar={handleFechar}
        rotulo={label}
        titulo={dataPorExtenso(valorIso)}
      >
        <View className="px-2">
          {/* ATALHOS */}
          <View className="flex-row gap-1.5 mb-3">
            {atalhosFolha.map((a) => {
              const ativo = a.dataIso === valorIso;
              return (
                <Pressable
                  key={a.rotulo}
                  onPress={() => handleSelecionarDia(a.dataIso)}
                  style={
                    ativo
                      ? {
                          borderColor: colors["active-icon"],
                          backgroundColor: `${colors["active-icon"]}26`,
                        }
                      : { borderColor: colors["lines-divisions"] }
                  }
                  className="border rounded-full px-3 py-1.5 active:opacity-70"
                  accessibilityRole="button"
                  accessibilityLabel={a.rotulo}
                >
                  <Text
                    style={{ fontSize: moderateScale(12) }}
                    className={
                      ativo
                        ? "text-active-icon font-Inter-Medium"
                        : "text-second-text"
                    }
                  >
                    {a.rotulo}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Cabeçalho: título (toque sobe de nível) + setas */}
          <View className="flex-row items-center justify-between mb-3">
            <Pressable
              onPress={handleTitulo}
              disabled={visao === "anos"}
              className="flex-row items-center gap-1 py-1 active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel={
                visao === "dias"
                  ? `${tituloCabecalho}, escolher mês`
                  : visao === "meses"
                    ? `${tituloCabecalho}, escolher ano`
                    : tituloCabecalho
              }
            >
              <Text
                style={{ fontSize: tituloSize }}
                className="text-main-text font-Inter-SemiBold"
              >
                {tituloCabecalho}
              </Text>
              {visao !== "anos" && (
                <Ionicons
                  name="chevron-down"
                  color={colors["second-text"]}
                  size={16}
                />
              )}
            </Pressable>

            <View className="flex-row items-center gap-4">
              {foraDoMesAtual && (
                <Pressable
                  onPress={handleIrParaHoje}
                  hitSlop={6}
                  style={{ borderColor: colors["active-icon"] }}
                  className="border rounded-full px-2.5 py-1 active:opacity-70"
                  accessibilityRole="button"
                  accessibilityLabel="Voltar para o mês atual"
                >
                  <Text
                    style={{ fontSize: moderateScale(11.5) }}
                    className="text-active-icon font-Inter-Medium"
                  >
                    Hoje
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={handleSetaVoltar}
                disabled={voltarBloqueado}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Anterior"
                accessibilityState={{ disabled: voltarBloqueado }}
              >
                <Ionicons
                  name="chevron-back"
                  color={
                    voltarBloqueado
                      ? colors["desactived-text"]
                      : colors["active-icon"]
                  }
                  size={20}
                />
              </Pressable>
              <Pressable
                onPress={handleSetaAvancar}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Próximo"
              >
                <Ionicons
                  name="chevron-forward"
                  color={colors["active-icon"]}
                  size={20}
                />
              </Pressable>
            </View>
          </View>

          {visao === "dias" && (
            <>
              <View className="flex-row mb-1.5">
                {DIAS_SEMANA.map((dia) => (
                  <View key={dia} className="flex-1 items-center">
                    <Text
                      style={{ fontSize: diaSemanaSize }}
                      className="text-desactived-text font-Inter-Medium"
                    >
                      {dia}
                    </Text>
                  </View>
                ))}
              </View>

              <Animated.View
                {...gestoMes.panHandlers}
                style={{
                  transform: [{ translateX: deslize }],
                  opacity: opacidadeGrade,
                }}
                className="gap-0.5"
              >
                {semanas.map((semana, indiceSemana) => (
                  <View key={indiceSemana} className="flex-row">
                    {semana.map((celula) => (
                      <CelulaDia
                        key={celula.dataIso}
                        dataIso={celula.dataIso}
                        numero={celula.numero}
                        selecionado={celula.dataIso === valorIso}
                        ehHoje={celula.dataIso === hojeIso}
                        desabilitado={!!minimoHoje && celula.dataIso < hojeIso}
                        foraDoMes={!celula.dentroDoMes}
                        tamanhoFonte={diaNumeroSize}
                        corDestaque={colors["active-icon"]}
                        corTexto={colors["main-text"]}
                        corApagada={colors["desactived-text"]}
                        marcado={
                          !!marcarDias && diasMarcados.has(celula.dataIso)
                        }
                        onSelecionar={handleSelecionarDia}
                      />
                    ))}
                  </View>
                ))}
              </Animated.View>
              {marcarDias && (
                <View className="flex-row items-center justify-center gap-1.5 mt-2">
                  <View
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: "#F87171",
                    }}
                  />
                  <Text
                    style={{ fontSize: moderateScale(10.5) }}
                    className="text-desactived-text"
                  >
                    {marcarDias === "transacoes"
                      ? "dias com transações"
                      : "dias com contas a pagar"}
                  </Text>
                </View>
              )}
              <Text
                style={{ fontSize: moderateScale(10.5) }}
                className="text-desactived-text text-center mt-1.5"
              >
                Arraste para o lado para trocar de mês
              </Text>
            </>
          )}

          {visao === "meses" && (
            <View className="flex-row flex-wrap">
              {NOMES_MESES.map((nome, indice) => {
                const bloqueado = mesBloqueado(anoExibido, indice);
                const atual =
                  valorIso !== null &&
                  anoMesDoIso(valorIso).ano === anoExibido &&
                  anoMesDoIso(valorIso).mes === indice;
                return (
                  <View key={nome} style={{ width: "33.333%" }} className="p-1">
                    <Pressable
                      onPress={() => {
                        setMesExibido(indice);
                        setVisao("dias");
                      }}
                      disabled={bloqueado}
                      style={
                        atual
                          ? { backgroundColor: colors["active-icon"] }
                          : undefined
                      }
                      className={`py-3 rounded-xl items-center ${atual ? "" : "border border-input-border"} active:opacity-70`}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: atual,
                        disabled: bloqueado,
                      }}
                      accessibilityLabel={`${nome} de ${anoExibido}`}
                    >
                      <Text
                        style={{
                          fontSize: botaoSize,
                          ...(!atual && bloqueado
                            ? { color: `${colors["desactived-text"]}66` }
                            : null),
                        }}
                        className={
                          atual
                            ? "text-white font-Inter-SemiBold"
                            : bloqueado
                              ? ""
                              : "text-main-text"
                        }
                      >
                        {nome.slice(0, 3)}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}

          {visao === "anos" && (
            <View className="flex-row flex-wrap">
              {Array.from(
                { length: ANOS_POR_PAGINA },
                (_, i) => inicioPaginaAnos + i,
              ).map((ano) => {
                const bloqueado = anoBloqueado(ano);
                const atual = ano === anoExibido;
                return (
                  <View key={ano} style={{ width: "33.333%" }} className="p-1">
                    <Pressable
                      onPress={() => {
                        setAnoExibido(ano);
                        setVisao("meses");
                      }}
                      disabled={bloqueado}
                      style={
                        atual
                          ? { backgroundColor: colors["active-icon"] }
                          : undefined
                      }
                      className={`py-3 rounded-xl items-center ${atual ? "" : "border border-input-border"} active:opacity-70`}
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: atual,
                        disabled: bloqueado,
                      }}
                      accessibilityLabel={String(ano)}
                    >
                      <Text
                        style={{
                          fontSize: botaoSize,
                          ...(!atual && bloqueado
                            ? { color: `${colors["desactived-text"]}66` }
                            : null),
                        }}
                        className={
                          atual
                            ? "text-white font-Inter-SemiBold"
                            : bloqueado
                              ? ""
                              : "text-main-text"
                        }
                      >
                        {ano}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </FolhaSelecao>
    </View>
  );
}

export const SeletorData = memo(SeletorDataBase);
