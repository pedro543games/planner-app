import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/theme/useThemeColors";
import { View, Text, Pressable, Share } from "react-native";
import { memo, useMemo, useState } from "react";
import { SimulacaoSalva } from "@/database/simulacoesQueries";
import {
  FolhaSelecao,
  ItemSelecao,
  IconeSelecao,
} from "@/components/common/FolhaSelecao";
import { CampoTextoFolha } from "@/components/common/FolhaFormulario";
import { TIPOS_SIMULACAO } from "@/components/SimulacoesComp/SeletorTipoSimulacao";
import { compartilharSimulacaoPdf } from "@/utils/exportarSimulacaoPdf";
import { useDialogo } from "@/context/DialogoContext";
import { useSimulacoes } from "@/context/SimulacoesContext";
import {
  Metrica,
  chaveComparacao,
  formatarDiferenca,
  formatarMetrica,
  metricasDaSimulacao,
  resumoDaSimulacao,
  textoCompartilharSimulacao,
} from "@/utils/metricasSimulacao";
import { lerDataBanco } from "@/utils/tempoRelativo";

type Props = {
  // Quando não-null, a folha está aberta para essa simulação.
  simulacao: SimulacaoSalva | null;
  onFechar: () => void;
  // Reabre o simulador com os parâmetros salvos (volta ao ponto em que
  // a simulação foi feita). Não altera nem apaga nada.
  onRestaurar: (s: SimulacaoSalva) => void;
  onExcluir: (id: string) => void;
};

type Modo = "detalhe" | "renomear" | "escolherComparacao" | "comparacao";

function dataCurta(iso: string): string {
  const d = lerDataBanco(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Botão quadrado das ações secundárias (Comparar, Enviar, Renomear, Excluir). */
function BotaoAcao({
  icone,
  rotulo,
  cor,
  ativo,
  desabilitado,
  onPress,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  rotulo: string;
  cor: string;
  ativo?: boolean;
  desabilitado?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={desabilitado}
      style={{
        borderColor: ativo ? cor : colors["lines-divisions"],
        backgroundColor: ativo ? `${cor}1A` : "transparent",
        opacity: desabilitado ? 0.45 : 1,
      }}
      className="flex-1 items-center py-2.5 rounded-xl border active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: !!desabilitado }}
    >
      <Ionicons name={icone} color={cor} size={18} />
      <Text
        style={{ fontSize: moderateScale(11) }}
        className="text-second-text mt-1"
      >
        {rotulo}
      </Text>
    </Pressable>
  );
}

/** Uma métrica da grade do resumo. */
function CelulaMetrica({ m }: { m: Metrica }) {
  const colors = useThemeColors();
  const vermelho = m.chave === "juros";
  return (
    <View
      style={{ width: "31.8%", backgroundColor: colors["main-background"] }}
      className="rounded-lg px-2 py-1.5"
    >
      <Text
        style={{ fontSize: moderateScale(10) }}
        className="text-second-text"
        numberOfLines={1}
      >
        {m.rotulo}
      </Text>
      <Text
        style={{
          fontSize: moderateScale(12),
          ...(vermelho ? { color: colors["error-color"] } : null),
        }}
        className={
          vermelho
            ? "font-Inter-SemiBold"
            : "text-main-text font-Inter-SemiBold"
        }
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {formatarMetrica(m)}
      </Text>
    </View>
  );
}

/**
 * Detalhe de uma simulação salva, numa folha de baixo: resumo completo
 * (dá para entender sem abrir o simulador), "Abrir no simulador" e as
 * ações Comparar, Enviar (texto/PDF), Renomear e Excluir. A comparação
 * escolhe outra simulação do MESMO tipo (e modo/moeda) e mostra as duas
 * lado a lado, com a diferença e o lado melhor em verde.
 */
function MenuAcoesSimulacaoBase({
  simulacao,
  onFechar,
  onRestaurar,
  onExcluir,
}: Props) {
  const colors = useThemeColors();
  const { avisar, confirmar } = useDialogo();
  const { simulacoes, renomearSimulacao } = useSimulacoes();

  // A folha anima a saída depois que `simulacao` vira null — guarda a
  // última exibida para o conteúdo não sumir no meio da animação.
  // (Ajuste de estado durante o render: padrão do React para derivar de
  // uma prop que mudou.)
  const [exibida, setExibida] = useState<SimulacaoSalva | null>(simulacao);
  const [anterior, setAnterior] = useState<SimulacaoSalva | null>(simulacao);
  const [modo, setModo] = useState<Modo>("detalhe");
  const [enviarAberto, setEnviarAberto] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState("");
  const [outraId, setOutraId] = useState<string | null>(null);
  if (simulacao !== anterior) {
    setAnterior(simulacao);
    if (simulacao) {
      setExibida(simulacao);
      setModo("detalhe");
      setEnviarAberto(false);
      setGerandoPdf(false);
      setOutraId(null);
    }
  }

  // Título sempre do contexto (atualiza na hora depois de renomear).
  const s = exibida
    ? (simulacoes.find((x) => x.id === exibida.id) ?? exibida)
    : null;
  const meta = s ? TIPOS_SIMULACAO.find((t) => t.tipo === s.tipo) : undefined;
  const cor = meta?.cor ?? colors["active-icon"];

  const metricas = useMemo(() => (s ? metricasDaSimulacao(s) : []), [s]);
  const comparaveis = useMemo(
    () =>
      s
        ? simulacoes.filter(
            (x) => x.id !== s.id && chaveComparacao(x) === chaveComparacao(s),
          )
        : [],
    [s, simulacoes],
  );
  const outra = outraId
    ? (simulacoes.find((x) => x.id === outraId) ?? null)
    : null;

  if (!s || !meta) {
    return (
      <FolhaSelecao visivel={false} onFechar={onFechar} titulo="">
        {null}
      </FolhaSelecao>
    );
  }

  const handleEnviarTexto = () => {
    setEnviarAberto(false);
    void Share.share({ message: textoCompartilharSimulacao(s) });
  };

  const handleEnviarPdf = async () => {
    if (gerandoPdf) return;
    setGerandoPdf(true);
    try {
      const ok = await compartilharSimulacaoPdf(s);
      if (!ok) {
        await avisar({
          titulo: "Indisponível",
          mensagem:
            "O compartilhamento de arquivos não está disponível neste dispositivo.",
        });
      }
      setEnviarAberto(false);
    } catch {
      await avisar({
        titulo: "Não foi possível gerar o PDF",
        mensagem: "Tente novamente em instantes.",
      });
    } finally {
      setGerandoPdf(false);
    }
  };

  const handleExcluir = async () => {
    const ok = await confirmar({
      titulo: "Excluir simulação",
      mensagem: `Excluir "${s.titulo}"? Esta ação não pode ser desfeita.`,
      textoConfirmar: "Excluir",
      destrutivo: true,
    });
    if (!ok) return;
    onExcluir(s.id);
    onFechar();
  };

  const handleSalvarNome = async () => {
    const nome = novoTitulo.trim();
    if (!nome) return;
    try {
      await renomearSimulacao(s.id, nome);
      setModo("detalhe");
    } catch {
      await avisar({
        titulo: "Não foi possível renomear",
        mensagem: "Tente novamente.",
      });
    }
  };

  const principal = metricas[0];
  const resto = metricas.slice(1);
  const resumo = resumoDaSimulacao(s);

  // ---------------------------------------------------------------- render
  let conteudo: React.ReactNode;

  if (modo === "renomear") {
    conteudo = (
      <View className="px-2">
        <CampoTextoFolha
          value={novoTitulo}
          onChangeText={setNovoTitulo}
          placeholder="Nome da simulação"
          autoFocus
          maxLength={60}
          accessibilityLabel="Novo nome da simulação"
          onSubmitEditing={() => void handleSalvarNome()}
        />
        <View className="flex-row gap-2 mt-3">
          <Pressable
            onPress={() => setModo("detalhe")}
            style={{ borderColor: colors["input-border"] }}
            className="flex-1 py-3 rounded-xl items-center border active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Cancelar"
          >
            <Text
              style={{ fontSize: moderateScale(14) }}
              className="text-second-text font-Inter-Medium"
            >
              Cancelar
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleSalvarNome()}
            disabled={!novoTitulo.trim()}
            style={{
              backgroundColor: novoTitulo.trim()
                ? colors["active-icon"]
                : `${colors["active-icon"]}55`,
            }}
            className="flex-1 py-3 rounded-xl items-center active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel="Salvar nome"
          >
            <Text
              style={{ fontSize: moderateScale(14) }}
              className="text-white font-Inter-SemiBold"
            >
              Salvar nome
            </Text>
          </Pressable>
        </View>
      </View>
    );
  } else if (modo === "escolherComparacao") {
    conteudo = (
      <View>
        <Text
          style={{ fontSize: moderateScale(12) }}
          className="text-second-text px-3 mb-1"
        >
          Comparar com qual?
        </Text>
        {comparaveis.map((x) => {
          const r = resumoDaSimulacao(x);
          return (
            <ItemSelecao
              key={x.id}
              esquerda={<IconeSelecao nome={meta.icone} cor={cor} />}
              titulo={x.titulo}
              detalhe={`${r.destaque} · ${r.subtitulo}`}
              onPress={() => {
                setOutraId(x.id);
                setModo("comparacao");
              }}
            />
          );
        })}
        <Pressable
          onPress={() => setModo("detalhe")}
          className="items-center py-3 active:opacity-60"
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Text
            style={{ fontSize: moderateScale(12.5) }}
            className="text-active-icon font-Inter-Medium"
          >
            Voltar
          </Text>
        </Pressable>
      </View>
    );
  } else if (modo === "comparacao" && outra) {
    const metricasB = metricasDaSimulacao(outra);
    conteudo = (
      <View className="px-2">
        {/* Cabeçalho das colunas */}
        <View className="flex-row items-end mb-1.5">
          <View style={{ width: "34%" }} />
          <Text
            style={{ fontSize: moderateScale(11), width: "33%" }}
            className="text-main-text font-Inter-Medium text-right"
            numberOfLines={2}
          >
            {s.titulo}
          </Text>
          <Text
            style={{ fontSize: moderateScale(11), width: "33%" }}
            className="text-main-text font-Inter-Medium text-right"
            numberOfLines={2}
          >
            {outra.titulo}
          </Text>
        </View>
        <View
          style={{
            backgroundColor: colors["input-background"],
            borderColor: colors["lines-divisions"],
          }}
          className="rounded-xl border px-3"
        >
          {metricas.map((m, i) => {
            const b = metricasB.find((x) => x.chave === m.chave);
            const va = m.valor;
            const vb = b?.valor ?? null;
            const comparavel = va !== null && vb !== null && va !== vb;
            const bMelhor =
              comparavel && m.melhor
                ? m.melhor === "menor"
                  ? vb! < va!
                  : vb! > va!
                : null;
            const corB =
              bMelhor === null
                ? colors["main-text"]
                : bMelhor
                  ? colors["sucess-color"]
                  : colors["error-color"];
            const corA =
              bMelhor === null
                ? colors["main-text"]
                : bMelhor
                  ? colors["error-color"]
                  : colors["sucess-color"];
            return (
              <View
                key={m.chave}
                style={
                  i < metricas.length - 1
                    ? {
                        borderBottomWidth: 1,
                        borderColor: colors["lines-divisions"],
                      }
                    : undefined
                }
                className="flex-row items-center py-2"
              >
                <Text
                  style={{ fontSize: moderateScale(11), width: "34%" }}
                  className="text-second-text"
                  numberOfLines={2}
                >
                  {m.rotulo}
                </Text>
                <Text
                  style={{
                    fontSize: moderateScale(12),
                    width: "33%",
                    color: corA,
                    textAlign: "right",
                  }}
                  className="font-Inter-Medium"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                >
                  {formatarMetrica(m)}
                </Text>
                <View style={{ width: "33%" }} className="items-end">
                  <Text
                    style={{ fontSize: moderateScale(12), color: corB }}
                    className="font-Inter-Medium"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {b ? formatarMetrica(b) : "—"}
                  </Text>
                  {comparavel && (
                    <Text
                      style={{ fontSize: moderateScale(9.5) }}
                      className="text-desactived-text"
                      numberOfLines={1}
                    >
                      {formatarDiferenca(m, va!, vb!)}
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className="text-desactived-text mt-2 ml-0.5"
        >
          Verde = melhor naquele item. A diferença é da segunda em relação à
          primeira.
        </Text>
        <View className="flex-row gap-2 mt-3">
          <Pressable
            onPress={() =>
              setModo(comparaveis.length > 1 ? "escolherComparacao" : "detalhe")
            }
            style={{ borderColor: colors["input-border"] }}
            className="flex-1 py-3 rounded-xl items-center border active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Voltar"
          >
            <Text
              style={{ fontSize: moderateScale(13.5) }}
              className="text-second-text font-Inter-Medium"
            >
              {comparaveis.length > 1 ? "Trocar" : "Voltar"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onRestaurar(outra);
              onFechar();
            }}
            style={{ backgroundColor: colors["active-icon"] }}
            className="flex-1 py-3 rounded-xl items-center active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${outra.titulo}`}
          >
            <Text
              style={{ fontSize: moderateScale(13.5) }}
              className="text-white font-Inter-SemiBold"
              numberOfLines={1}
            >
              Abrir a segunda
            </Text>
          </Pressable>
        </View>
      </View>
    );
  } else {
    conteudo = (
      <View className="px-2">
        {/* RESUMO — valor principal + grade com os outros números */}
        <View
          style={{ backgroundColor: `${cor}14`, borderColor: `${cor}55` }}
          className="rounded-xl border p-3"
        >
          <Text
            style={{ fontSize: moderateScale(11) }}
            className="text-second-text"
          >
            {principal.rotulo}
          </Text>
          <Text
            style={{
              fontSize: moderateScale(25),
              letterSpacing: -0.5,
              ...(resumo.positivo ? { color: colors["sucess-color"] } : null),
            }}
            className={
              resumo.positivo
                ? "font-Inter-SemiBold"
                : "text-main-text font-Inter-SemiBold"
            }
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {formatarMetrica(principal)}
          </Text>
          <View
            className="flex-row flex-wrap justify-between mt-2.5"
            style={{ rowGap: 6 }}
          >
            {resto.map((m) => (
              <CelulaMetrica key={m.chave} m={m} />
            ))}
            {/* Completa a última linha para a grade não "puxar" para o lado. */}
            {Array.from({ length: (3 - (resto.length % 3)) % 3 }).map(
              (_, i) => (
                <View key={`vazio-${i}`} style={{ width: "31.8%" }} />
              ),
            )}
          </View>
        </View>

        <Pressable
          onPress={() => {
            onRestaurar(s);
            onFechar();
          }}
          style={{ backgroundColor: colors["active-icon"] }}
          className="w-full py-3.5 rounded-xl items-center mt-3 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Abrir no simulador"
        >
          <Text
            style={{ fontSize: moderateScale(14) }}
            className="text-white font-Inter-SemiBold"
          >
            Abrir no simulador
          </Text>
        </Pressable>

        <View className="flex-row gap-2 mt-2.5">
          <BotaoAcao
            icone="git-compare-outline"
            rotulo="Comparar"
            cor={colors["active-icon"]}
            desabilitado={comparaveis.length === 0}
            onPress={() => {
              if (comparaveis.length === 1) {
                setOutraId(comparaveis[0].id);
                setModo("comparacao");
              } else {
                setModo("escolherComparacao");
              }
            }}
          />
          <BotaoAcao
            icone="share-outline"
            rotulo="Enviar"
            cor={colors["active-icon"]}
            ativo={enviarAberto}
            onPress={() => setEnviarAberto((v) => !v)}
          />
          <BotaoAcao
            icone="pencil-outline"
            rotulo="Renomear"
            cor={colors["active-icon"]}
            onPress={() => {
              setNovoTitulo(s.titulo);
              setModo("renomear");
            }}
          />
          <BotaoAcao
            icone="trash-outline"
            rotulo="Excluir"
            cor={colors["error-color"]}
            onPress={() => void handleExcluir()}
          />
        </View>
        {comparaveis.length === 0 && (
          <Text
            style={{ fontSize: moderateScale(10.5) }}
            className="text-desactived-text mt-1.5 ml-0.5"
          >
            Para comparar, salve outra simulação do mesmo tipo.
          </Text>
        )}

        {/* ENVIAR — escolhe o formato */}
        {enviarAberto && (
          <View className="flex-row gap-2 mt-2">
            <Pressable
              onPress={handleEnviarTexto}
              style={{ borderColor: colors["input-border"] }}
              className="flex-1 flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl border active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel="Enviar como texto"
            >
              <Ionicons
                name="chatbox-ellipses-outline"
                color={colors["main-text"]}
                size={16}
              />
              <Text
                style={{ fontSize: moderateScale(12.5) }}
                className="text-main-text font-Inter-Medium"
              >
                Texto
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleEnviarPdf()}
              style={{ borderColor: colors["input-border"] }}
              className="flex-1 flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl border active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel="Enviar como PDF"
            >
              <Ionicons
                name="document-outline"
                color={colors["main-text"]}
                size={16}
              />
              <Text
                style={{ fontSize: moderateScale(12.5) }}
                className="text-main-text font-Inter-Medium"
              >
                {gerandoPdf ? "Gerando..." : "PDF"}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  const rotulo =
    modo === "renomear"
      ? "Renomear simulação"
      : modo === "comparacao"
        ? "Comparação"
        : `${meta.titulo} · salva em ${dataCurta(s.criadoEm)}`;

  return (
    <FolhaSelecao
      visivel={simulacao !== null}
      onFechar={onFechar}
      rotulo={rotulo}
      titulo={s.titulo}
    >
      {conteudo}
    </FolhaSelecao>
  );
}

export const MenuAcoesSimulacao = memo(MenuAcoesSimulacaoBase);
