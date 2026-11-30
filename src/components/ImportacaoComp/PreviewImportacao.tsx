import { useThemeColors } from "@/theme/useThemeColors";
import { SeletorConta } from "@/components/ContasComp/SeletorConta";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { memo, useMemo, useState } from "react";
import {
  TransacaoComCategoria,
  VinculoMetaPendente,
} from "@/hooks/useImportacaoCsv";
import { obterCategoriaPorId, CategoriaId } from "@/database/categorias";
import { useCategorias } from "@/context/CategoriasContext";
import { useMetas } from "@/context/MetasContext";
import {
  calcularPercentualMeta,
  metaEstaConcluida,
} from "@/database/metasQueries";
import { obterIconeMeta } from "@/database/iconesMeta";
import {
  FolhaSelecao,
  IconeSelecao,
  ItemSelecao,
} from "@/components/common/FolhaSelecao";
import { GrupoLinhas } from "@/components/common/FolhaFormulario";

type Filtro = "todas" | "repetidas" | "semCategoria" | "metas";

// Quantas linhas aparecem de cada vez (a lista é UMA só, dentro da
// rolagem da página — sem rolagem aninhada; extratos grandes vão
// abrindo em blocos com "Mostrar mais").
const LINHAS_POR_BLOCO = 60;

/** "dd/mm" a partir de "aaaa-mm-dd". */
function diaMes(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

const ItemPreview = memo(function ItemPreview({
  item,
  indiceOriginal,
  incluida,
  vinculo,
  onToggle,
  onAbrirSeletorCategoria,
  onAbrirSeletorMeta,
  onRemoverVinculo,
  isLast,
}: {
  item: TransacaoComCategoria;
  indiceOriginal: number;
  incluida: boolean;
  vinculo: VinculoMetaPendente | undefined;
  onToggle: (index: number) => void;
  onAbrirSeletorCategoria: (index: number) => void;
  onAbrirSeletorMeta: (index: number) => void;
  onRemoverVinculo: (index: number) => void;
  isLast: boolean;
}) {
  const colors = useThemeColors();
  const categoria = obterCategoriaPorId(item.categoriaId);
  const corChip = categoria?.cor ?? colors["second-text"];

  return (
    <View
      style={
        isLast
          ? undefined
          : { borderBottomWidth: 1, borderColor: colors["lines-divisions"] }
      }
      className="py-2.5"
    >
      <Pressable
        onPress={() => onToggle(indiceOriginal)}
        className="flex-row items-center gap-2.5 active:opacity-70"
        accessibilityRole="checkbox"
        accessibilityState={{ checked: incluida }}
        accessibilityLabel={`${item.descricao}, ${FormatToCurrency(item.valor)}${item.possivelDuplicata ? ", possível repetida" : ""}`}
      >
        <View
          style={
            incluida
              ? {
                  backgroundColor: colors["active-icon"],
                  borderColor: colors["active-icon"],
                }
              : { borderColor: colors["input-border"] }
          }
          className="w-5 h-5 rounded-md border items-center justify-center"
        >
          {incluida && <Ionicons name="checkmark" color="#fff" size={13} />}
        </View>
        <View className="flex-1">
          <Text
            style={{ fontSize: moderateScale(12.5) }}
            className={
              incluida
                ? "text-main-text font-Inter-Medium"
                : "text-desactived-text font-Inter-Medium"
            }
            numberOfLines={1}
          >
            {item.descricao}
          </Text>
          <Text
            style={{ fontSize: moderateScale(10.5) }}
            className="text-desactived-text"
          >
            {diaMes(item.data)}
          </Text>
        </View>
        <Text
          style={{
            fontSize: moderateScale(12.5),
            ...(incluida && item.tipo === "entrada"
              ? { color: colors["sucess-color"] }
              : null),
          }}
          className={
            !incluida
              ? "text-desactived-text font-Inter-Medium"
              : item.tipo === "entrada"
                ? "font-Inter-Medium"
                : "text-main-text font-Inter-Medium"
          }
        >
          {item.tipo === "entrada" ? "+" : "−"}
          {FormatToCurrency(item.valor)}
        </Text>
      </Pressable>

      {/* Chips: categoria (toque troca), meta e aviso de repetida */}
      <View className="flex-row flex-wrap items-center gap-1.5 mt-1.5 ml-7">
        <Pressable
          onPress={() => onAbrirSeletorCategoria(indiceOriginal)}
          style={{ backgroundColor: `${corChip}22` }}
          className="flex-row items-center gap-1 px-2 py-1 rounded-full active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel={`Categoria: ${categoria?.nome ?? "escolher"}. Toque para alterar.`}
        >
          <Ionicons
            name={categoria?.icone ?? "pricetag-outline"}
            color={corChip}
            size={11}
          />
          <Text
            style={{ fontSize: moderateScale(10), color: corChip }}
            className="font-Inter-Medium"
          >
            {categoria?.nome ?? "Escolher categoria"}
          </Text>
        </Pressable>

        {vinculo ? (
          <View
            style={{ backgroundColor: `${vinculo.metaCor}22` }}
            className="flex-row items-center gap-1 pl-2 pr-1 py-1 rounded-full"
          >
            <Ionicons name="flag" color={vinculo.metaCor} size={10} />
            <Text
              style={{ fontSize: moderateScale(10), color: vinculo.metaCor }}
              className="font-Inter-Medium"
              numberOfLines={1}
            >
              {vinculo.metaNome}
            </Text>
            <Pressable
              onPress={() => onRemoverVinculo(indiceOriginal)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remover vínculo com a meta ${vinculo.metaNome}`}
            >
              <Ionicons
                name="close-circle"
                color={colors["desactived-text"]}
                size={13}
              />
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={() => onAbrirSeletorMeta(indiceOriginal)}
            style={{
              borderColor: item.possivelMovimentacaoMeta
                ? colors["active-icon"]
                : colors["lines-divisions"],
            }}
            className="flex-row items-center gap-1 px-2 py-0.5 rounded-full border active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Vincular esta transação a uma meta"
          >
            <Ionicons
              name="flag-outline"
              color={
                item.possivelMovimentacaoMeta
                  ? colors["active-icon"]
                  : colors["desactived-text"]
              }
              size={10}
            />
            <Text
              style={{ fontSize: moderateScale(10) }}
              className={
                item.possivelMovimentacaoMeta
                  ? "text-active-icon font-Inter-Medium"
                  : "text-desactived-text"
              }
            >
              {item.possivelMovimentacaoMeta ? "Parece meta" : "Meta"}
            </Text>
          </Pressable>
        )}

        {item.possivelDuplicata && (
          <View
            style={{ backgroundColor: `${colors["warn-color"]}22` }}
            className="px-2 py-1 rounded-full"
          >
            <Text
              style={{
                fontSize: moderateScale(10),
                color: colors["warn-color"],
              }}
              className="font-Inter-Medium"
            >
              Já importada?
            </Text>
          </View>
        )}
      </View>
      {item.possivelDuplicata && item.motivoDuplicata ? (
        <Text
          style={{ fontSize: moderateScale(10) }}
          className="text-desactived-text mt-1 ml-7"
        >
          {item.motivoDuplicata}
        </Text>
      ) : null}
    </View>
  );
});

/** Chip de filtro com contador. */
function ChipFiltro({
  rotulo,
  total,
  ativo,
  onPress,
}: {
  rotulo: string;
  total: number;
  ativo: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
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
      accessibilityLabel={`${rotulo}, ${total}`}
    >
      <Text
        style={{ fontSize: moderateScale(11.5) }}
        className={
          ativo ? "text-active-icon font-Inter-Medium" : "text-second-text"
        }
      >
        {rotulo} · {total}
      </Text>
    </Pressable>
  );
}

/** Um dos três números do resumo (novas / repetidas / sem categoria). */
function Numero({
  valor,
  rotulo,
  cor,
}: {
  valor: number;
  rotulo: string;
  cor: string;
}) {
  return (
    <View
      style={{ backgroundColor: `${cor}1A` }}
      className="flex-1 rounded-xl py-2.5 items-center"
    >
      <Text
        style={{ fontSize: moderateScale(19), color: cor }}
        className="font-Inter-SemiBold"
      >
        {valor}
      </Text>
      <Text
        style={{ fontSize: moderateScale(10.5) }}
        className="text-second-text"
      >
        {rotulo}
      </Text>
    </View>
  );
}

type Props = {
  transacoes: TransacaoComCategoria[];
  transacoesExcluidas: Set<number>;
  vinculosPendentes: Map<number, VinculoMetaPendente>;
  linhasComErro: {
    numeroLinha: number;
    conteudoOriginal: string;
    motivo: string;
  }[];
  nomeBanco: string;
  nomeArquivo: string;
  contaDestinoId: string;
  onTrocarContaDestino: (contaId: string) => void;
  onToggleTransacao: (index: number) => void;
  onDefinirCategoria: (index: number, categoriaId: CategoriaId) => void;
  onDefinirVinculoMeta: (index: number, vinculo: VinculoMetaPendente) => void;
  onRemoverVinculoMeta: (index: number) => void;
};

/**
 * Etapa "Revisar" da importação: cartão do arquivo (banco, período e
 * conta de destino), três números, filtros (Todas / Repetidas / Sem
 * categoria / Parecem meta) e UMA lista. O botão Importar fica fixo no
 * rodapé da tela (BarraImportacao, renderizada pela página).
 */
function PreviewImportacaoBase({
  transacoes,
  transacoesExcluidas,
  vinculosPendentes,
  linhasComErro,
  nomeBanco,
  nomeArquivo,
  contaDestinoId,
  onTrocarContaDestino,
  onToggleTransacao,
  onDefinirCategoria,
  onDefinirVinculoMeta,
  onRemoverVinculoMeta,
}: Props) {
  const colors = useThemeColors();
  const { categorias } = useCategorias();
  const { metas, carregando: carregandoMetas } = useMetas();
  const metasDisponiveis = useMemo(
    () => metas.filter((m) => !metaEstaConcluida(m)),
    [metas],
  );

  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [limite, setLimite] = useState(LINHAS_POR_BLOCO);
  const [indiceEditandoCategoria, setIndiceEditandoCategoria] = useState<
    number | null
  >(null);
  const [indiceEditandoMeta, setIndiceEditandoMeta] = useState<number | null>(
    null,
  );

  // Cada linha carrega seu índice ORIGINAL — é a chave usada por
  // transacoesExcluidas e vinculosPendentes no hook. Filtrar nunca reindexa.
  const linhas = useMemo(
    () => transacoes.map((item, indiceOriginal) => ({ item, indiceOriginal })),
    [transacoes],
  );

  const totais = useMemo(
    () => ({
      repetidas: transacoes.filter((t) => t.possivelDuplicata).length,
      semCategoria: transacoes.filter((t) => !t.categoriaId).length,
      metas: transacoes.filter((t) => t.possivelMovimentacaoMeta).length,
    }),
    [transacoes],
  );
  const totalSelecionadas = transacoes.length - transacoesExcluidas.size;
  const totalVinculos = vinculosPendentes.size;

  // Período coberto pelo arquivo (datas ISO ordenam como texto).
  const periodo = useMemo(() => {
    if (transacoes.length === 0) return "";
    let min = transacoes[0].data;
    let max = transacoes[0].data;
    for (const t of transacoes) {
      if (t.data < min) min = t.data;
      if (t.data > max) max = t.data;
    }
    return min === max ? diaMes(min) : `${diaMes(min)} a ${diaMes(max)}`;
  }, [transacoes]);

  const filtradas = useMemo(() => {
    if (filtro === "repetidas")
      return linhas.filter((l) => l.item.possivelDuplicata);
    if (filtro === "semCategoria")
      return linhas.filter((l) => !l.item.categoriaId);
    if (filtro === "metas")
      return linhas.filter((l) => l.item.possivelMovimentacaoMeta);
    return linhas;
  }, [linhas, filtro]);
  const visiveis = filtradas.slice(0, limite);

  const trocarFiltro = (f: Filtro) => {
    setFiltro(f);
    setLimite(LINHAS_POR_BLOCO);
  };

  // Repetidas: desmarca de uma vez as que ainda estão marcadas.
  const repetidasMarcadas = linhas.filter(
    (l) =>
      l.item.possivelDuplicata && !transacoesExcluidas.has(l.indiceOriginal),
  );

  const categoriaAtualEdicao =
    indiceEditandoCategoria !== null
      ? (transacoes[indiceEditandoCategoria]?.categoriaId ?? null)
      : null;

  return (
    <View className="gap-3">
      {/* CARTÃO DO ARQUIVO */}
      <View className="bg-card-background border border-lines-divisions rounded-xl p-3.5">
        <View className="flex-row items-center gap-2.5">
          <View
            style={{ backgroundColor: `${colors["sucess-color"]}22` }}
            className="w-9 h-9 rounded-xl items-center justify-center"
          >
            <Ionicons
              name="checkmark-circle-outline"
              color={colors["sucess-color"]}
              size={19}
            />
          </View>
          <View className="flex-1">
            <Text
              style={{ fontSize: moderateScale(14) }}
              className="text-main-text font-Inter-Medium"
              numberOfLines={1}
            >
              {nomeBanco} reconhecido
            </Text>
            <Text
              style={{ fontSize: moderateScale(10.5) }}
              className="text-desactived-text"
              numberOfLines={1}
            >
              {nomeArquivo}
              {periodo ? ` · ${periodo}` : ""}
            </Text>
          </View>
        </View>

        <View className="mt-3">
          <GrupoLinhas>
            <SeletorConta
              variante="linha"
              label="Importar para"
              contaId={contaDestinoId}
              onSelecionar={(c) => onTrocarContaDestino(c.id)}
              ultima
            />
          </GrupoLinhas>
        </View>

        <View className="flex-row gap-2 mt-3">
          <Numero
            valor={totalSelecionadas}
            rotulo="vão entrar"
            cor={colors["sucess-color"]}
          />
          <Numero
            valor={totais.repetidas}
            rotulo="repetidas?"
            cor={colors["warn-color"]}
          />
          <Numero
            valor={totais.semCategoria}
            rotulo="sem categoria"
            cor={colors["second-text"]}
          />
        </View>

        {linhasComErro.length > 0 && (
          <Text
            style={{ fontSize: moderateScale(10.5) }}
            className="text-desactived-text mt-2"
          >
            {linhasComErro.length}{" "}
            {linhasComErro.length === 1
              ? "linha do arquivo não pôde ser lida e foi ignorada"
              : "linhas do arquivo não puderam ser lidas e foram ignoradas"}
            .
          </Text>
        )}
        {totalVinculos > 0 && (
          <Text
            style={{ fontSize: moderateScale(10.5) }}
            className="text-active-icon mt-1"
          >
            {totalVinculos}{" "}
            {totalVinculos === 1
              ? "transação será vinculada"
              : "transações serão vinculadas"}{" "}
            a metas.
          </Text>
        )}
      </View>

      {transacoes.length === 0 ? (
        <View className="bg-card-background border border-lines-divisions rounded-xl items-center py-8 px-4">
          <Ionicons
            name="alert-circle-outline"
            color={colors["error-color"]}
            size={28}
          />
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-second-text text-center mt-2"
          >
            Nenhuma transação pôde ser identificada neste arquivo.
          </Text>
        </View>
      ) : (
        <>
          {/* FILTROS */}
          <View className="flex-row flex-wrap gap-1.5">
            <ChipFiltro
              rotulo="Todas"
              total={transacoes.length}
              ativo={filtro === "todas"}
              onPress={() => trocarFiltro("todas")}
            />
            {totais.repetidas > 0 && (
              <ChipFiltro
                rotulo="Repetidas"
                total={totais.repetidas}
                ativo={filtro === "repetidas"}
                onPress={() => trocarFiltro("repetidas")}
              />
            )}
            {totais.semCategoria > 0 && (
              <ChipFiltro
                rotulo="Sem categoria"
                total={totais.semCategoria}
                ativo={filtro === "semCategoria"}
                onPress={() => trocarFiltro("semCategoria")}
              />
            )}
            {totais.metas > 0 && (
              <ChipFiltro
                rotulo="Parecem meta"
                total={totais.metas}
                ativo={filtro === "metas"}
                onPress={() => trocarFiltro("metas")}
              />
            )}
          </View>

          {/* Dicas do filtro ativo */}
          {filtro === "repetidas" && (
            <View className="flex-row items-center gap-2">
              <Text
                style={{ fontSize: moderateScale(11) }}
                className="text-second-text flex-1"
              >
                Parecem já estar no app. Desmarque as que forem mesmo repetidas.
              </Text>
              {repetidasMarcadas.length > 0 && (
                <Pressable
                  onPress={() =>
                    repetidasMarcadas.forEach((l) =>
                      onToggleTransacao(l.indiceOriginal),
                    )
                  }
                  hitSlop={6}
                  className="active:opacity-60"
                  accessibilityRole="button"
                  accessibilityLabel="Desmarcar todas as repetidas"
                >
                  <Text
                    style={{ fontSize: moderateScale(11.5) }}
                    className="text-active-icon font-Inter-Medium"
                  >
                    Desmarcar todas
                  </Text>
                </Pressable>
              )}
            </View>
          )}
          {filtro === "semCategoria" && (
            <Text
              style={{ fontSize: moderateScale(11) }}
              className="text-second-text"
            >
              Toque em “Escolher categoria” em cada uma. O app aprende para as
              próximas importações.
            </Text>
          )}
          {filtro === "metas" && (
            <Text
              style={{ fontSize: moderateScale(11) }}
              className="text-second-text"
            >
              Parecem aportes ou retiradas de uma meta. Nada é vinculado sozinho
              — toque em “Parece meta” para escolher.
            </Text>
          )}

          {/* LISTA ÚNICA */}
          <View className="bg-card-background border border-lines-divisions rounded-xl px-3.5">
            {visiveis.map(({ item, indiceOriginal }, i) => (
              <ItemPreview
                key={indiceOriginal}
                item={item}
                indiceOriginal={indiceOriginal}
                incluida={!transacoesExcluidas.has(indiceOriginal)}
                vinculo={vinculosPendentes.get(indiceOriginal)}
                onToggle={onToggleTransacao}
                onAbrirSeletorCategoria={setIndiceEditandoCategoria}
                onAbrirSeletorMeta={setIndiceEditandoMeta}
                onRemoverVinculo={onRemoverVinculoMeta}
                isLast={i === visiveis.length - 1}
              />
            ))}
          </View>
          {filtradas.length > visiveis.length && (
            <Pressable
              onPress={() => setLimite((l) => l + LINHAS_POR_BLOCO)}
              style={{ borderColor: colors["lines-divisions"] }}
              className="border rounded-xl py-3 items-center active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel="Mostrar mais transações"
            >
              <Text
                style={{ fontSize: moderateScale(12.5) }}
                className="text-active-icon font-Inter-Medium"
              >
                Mostrar mais ({filtradas.length - visiveis.length})
              </Text>
            </Pressable>
          )}
        </>
      )}

      {/* CATEGORIA de uma linha — "Sem categoria" não é oferecido aqui. */}
      <FolhaSelecao
        visivel={indiceEditandoCategoria !== null}
        onFechar={() => setIndiceEditandoCategoria(null)}
        rotulo="Definir categoria"
        titulo={
          indiceEditandoCategoria !== null
            ? (transacoes[indiceEditandoCategoria]?.descricao ?? "Categoria")
            : "Categoria"
        }
      >
        {categorias.map((c) => (
          <ItemSelecao
            key={c.id}
            esquerda={<IconeSelecao nome={c.icone} cor={c.cor} />}
            titulo={c.nome}
            selecionado={c.id === categoriaAtualEdicao}
            onPress={() => {
              if (indiceEditandoCategoria !== null)
                onDefinirCategoria(indiceEditandoCategoria, c.id);
              setIndiceEditandoCategoria(null);
            }}
          />
        ))}
      </FolhaSelecao>

      {/* META de uma linha — valor sempre CHEIO (com sinal pelo tipo); ajuste
          parcial fica para a edição da transação depois de importada. */}
      <FolhaSelecao
        visivel={indiceEditandoMeta !== null}
        onFechar={() => setIndiceEditandoMeta(null)}
        rotulo="Vincular à meta"
        titulo={
          indiceEditandoMeta !== null
            ? (transacoes[indiceEditandoMeta]?.descricao ?? "Meta")
            : "Meta"
        }
      >
        {carregandoMetas ? (
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-desactived-text text-center py-6"
          >
            Carregando metas...
          </Text>
        ) : metasDisponiveis.length === 0 ? (
          <View className="items-center py-6 px-4">
            <Ionicons
              name="flag-outline"
              color={colors["desactived-text"]}
              size={26}
            />
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-desactived-text text-center mt-2"
            >
              Nenhuma meta em andamento. Crie uma meta primeiro para poder
              vincular transações a ela.
            </Text>
          </View>
        ) : (
          metasDisponiveis.map((meta) => {
            const icone = obterIconeMeta(meta.icone);
            const percentual = calcularPercentualMeta(meta);
            return (
              <ItemSelecao
                key={meta.id}
                esquerda={<IconeSelecao nome={icone.nome} cor={icone.cor} />}
                titulo={meta.nome}
                detalhe={`${FormatToCurrency(meta.progressoAtual)} de ${FormatToCurrency(meta.valorMeta)} · ${percentual}%`}
                onPress={() => {
                  if (indiceEditandoMeta === null) return;
                  onDefinirVinculoMeta(indiceEditandoMeta, {
                    metaId: meta.id,
                    metaNome: meta.nome,
                    metaIcone: meta.icone,
                    metaCor: icone.cor,
                  });
                  setIndiceEditandoMeta(null);
                }}
              />
            );
          })
        )}
      </FolhaSelecao>
    </View>
  );
}

export const PreviewImportacao = memo(PreviewImportacaoBase);

/**
 * Rodapé FIXO da etapa Revisar: "Importar N transações" sempre à vista,
 * por mais longa que seja a lista, e Cancelar ao lado.
 */
export const BarraImportacao = memo(function BarraImportacao({
  totalSelecionadas,
  onConfirmar,
  onCancelar,
}: {
  totalSelecionadas: number;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const colors = useThemeColors();
  const pode = totalSelecionadas > 0;
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        // A página já fica dentro do padding da tela (p-6) — só um respiro.
        paddingBottom: 4,
        backgroundColor: colors["main-background"],
        borderTopWidth: 1,
        borderColor: colors["lines-divisions"],
      }}
      className="flex-row gap-2.5 pt-3"
    >
      <Pressable
        onPress={onCancelar}
        style={{ borderColor: colors["input-border"] }}
        className="px-4 py-3.5 rounded-xl items-center justify-center border active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel="Cancelar importação"
      >
        <Text
          style={{ fontSize: moderateScale(14) }}
          className="text-second-text font-Inter-Medium"
        >
          Cancelar
        </Text>
      </Pressable>
      <Pressable
        onPress={onConfirmar}
        disabled={!pode}
        style={{
          backgroundColor: pode
            ? colors["active-icon"]
            : `${colors["active-icon"]}55`,
        }}
        className="flex-1 py-3.5 rounded-xl items-center justify-center active:opacity-80"
        accessibilityRole="button"
        accessibilityLabel="Confirmar importação"
        accessibilityState={{ disabled: !pode }}
      >
        <Text
          style={{ fontSize: moderateScale(14) }}
          className="text-white font-Inter-SemiBold"
        >
          Importar {totalSelecionadas}{" "}
          {totalSelecionadas === 1 ? "transação" : "transações"}
        </Text>
      </Pressable>
    </View>
  );
});
