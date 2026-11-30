import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CabecalhoAba, BotaoCabecalho } from "@/components/common/CabecalhoAba";
import { Text, View, Pressable, FlatList, TextInput } from "react-native";
import { Carregando } from "@/components/common/Carregando";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { dataBRParaIso, dataHojeIso } from "@/utils/dateUtils";

import { BarraFiltros } from "@/components/common/BarraFiltros";
import { SeletorPeriodoPersonalizado } from "@/components/common/SeletorPeriodoPersonalizado";
import { EditarTransacaoModal } from "@/components/TransacoesComp/EditarTransacaoModal";
import { useNovaTransacao } from "@/context/NovaTransacaoContext";
import { ListaTransacoesSkeleton } from "@/components/common/ListaTransacoesSkeleton";
import { useFiltrosTransacao } from "@/hooks/useFiltrosTransacao";
import { useTransacoes, Transacao, mapearParaTransacaoUI } from "@/context/TransacoesContext";
import { listarTransacoesFiltradas, contarTransacoesFiltradas } from "@/database/queries";
import { obterCategoriaPorId } from "@/database/categorias";
import { useContas } from "@/context/ContasContext";
import { useNavegacaoAcoes, useNavegacaoParams } from "@/context/NavigationContext";
import { ExportarModal } from "@/components/TransacoesComp/ExportarModal";
import { EntradaAnimada } from "@/components/common/animacoes";
import { corTextoSobre } from "@/utils/contrasteCor";

const TAMANHO_PAGINA = 50;
// Só as primeiras linhas da carga inicial entram animadas — páginas
// carregadas pelo scroll aparecem direto, para não pesar.
const LINHAS_ANIMADAS = 12;
// Espera depois da última tecla antes de consultar o banco.
const ATRASO_BUSCA_MS = 300;
// Cor neutra para transações sem categoria (legível nos dois temas).
const COR_SEM_CATEGORIA = "#8A94A3";

const NOMES_MES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** "aaaa-mm-dd" de ontem (data local). */
function ontemIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Título do grupo: "Hoje", "Ontem", "28 de novembro" ou "28 de novembro de 2024". */
function rotuloDoDia(dataIso: string, hojeIso: string, ontem: string): string {
  if (dataIso === hojeIso) return "Hoje";
  if (dataIso === ontem) return "Ontem";
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  if (!ano || !mes || !dia) return dataIso;
  const base = `${dia} de ${NOMES_MES[mes - 1]}`;
  return String(ano) === hojeIso.slice(0, 4) ? base : `${base} de ${ano}`;
}

// A lista é "achatada": cabeçalhos de dia e transações no mesmo array,
// para continuar sendo UM FlatList virtualizado (sem SectionList).
type Linha =
  | { tipo: "dia"; chave: string; rotulo: string; saldoDoDia: number }
  | { tipo: "transacao"; chave: string; transacao: Transacao; primeira: boolean; ultima: boolean; indice: number };

function agruparPorDia(transacoes: Transacao[]): Linha[] {
  const hojeIso = dataHojeIso();
  const ontem = ontemIso();
  const linhas: Linha[] = [];
  let i = 0;
  while (i < transacoes.length) {
    const dia = transacoes[i].data;
    let j = i;
    let saldo = 0;
    while (j < transacoes.length && transacoes[j].data === dia) {
      const t = transacoes[j];
      saldo += t.tipo === "entrada" ? t.valor : -t.valor;
      j++;
    }
    linhas.push({ tipo: "dia", chave: `dia-${dia}`, rotulo: rotuloDoDia(dataBRParaIso(dia), hojeIso, ontem), saldoDoDia: saldo });
    for (let k = i; k < j; k++) {
      linhas.push({
        tipo: "transacao",
        chave: transacoes[k].id,
        transacao: transacoes[k],
        primeira: k === i,
        ultima: k === j - 1,
        indice: k,
      });
    }
    i = j;
  }
  return linhas;
}

const TransacaoItem = memo(function TransacaoItem({
  item,
  onAbrir,
}: {
  item: Transacao;
  onAbrir: (transacao: Transacao) => void;
}) {
  const nomeSize = moderateScale(13);
  const subtituloSize = moderateScale(11);
  const valorSize = moderateScale(13);

  const isEntrada = item.tipo === "entrada";
  const corCategoria = obterCategoriaPorId(item.categoriaId)?.cor ?? COR_SEM_CATEGORIA;

  return (
    // Toque simples abre a edição (antes só o toque longo, que ninguém
    // descobria); o toque longo continua funcionando.
    <Pressable
      onPress={() => onAbrir(item)}
      onLongPress={() => onAbrir(item)}
      delayLongPress={350}
      className="flex-row items-center justify-between py-3 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={`${item.nome}, ${FormatToCurrency(item.valor)}. Toque para editar.`}
    >
      <View className="flex-row items-center gap-3 flex-1 pr-2">
        {/* Ícone na cor da categoria — igual à Home. */}
        <View
          style={{ backgroundColor: `${corCategoria}22` }}
          className="w-[34px] h-[34px] rounded-[10px] items-center justify-center flex-shrink-0"
        >
          <Ionicons
            name={(item.categoriaIcone as keyof typeof Ionicons.glyphMap) ?? "swap-horizontal-outline"}
            color={corCategoria}
            size={17}
          />
        </View>
        <View className="flex-1">
          <Text style={{ fontSize: nomeSize }} className="text-main-text font-Inter-Medium" numberOfLines={1}>
            {item.nome}
          </Text>
          {/* A data saiu daqui: agora é o título do grupo do dia. */}
          <Text style={{ fontSize: subtituloSize }} className="text-desactived-text" numberOfLines={1}>
            {item.subtitulo}
          </Text>
        </View>
      </View>

      <View className="items-center flex-shrink-0 flex-row gap-2">
        <Text
          style={{ fontSize: valorSize }}
          className={isEntrada ? "text-sucess-color font-Inter-SemiBold" : "text-main-text font-Inter-SemiBold"}
          numberOfLines={1}
        >
          {isEntrada ? "+ " : "- "}
          {FormatToCurrency(item.valor)}
        </Text>
        <View style={{ backgroundColor: item.banco.cor }} className="w-6 h-6 rounded-md items-center justify-center">
          <Text style={{ fontSize: 9, color: corTextoSobre(item.banco.cor) }} className="font-Inter-Bold">
            {item.banco.sigla}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

/**
 * Campo de busca por nome/descrição. Guarda o texto digitado localmente e
 * só repassa ao filtro depois de ATRASO_BUSCA_MS sem digitar — sem isso,
 * cada tecla disparava duas consultas (lista + contagem).
 */
const CampoBusca = memo(function CampoBusca({
  valor,
  onBuscar,
}: {
  /** Texto de busca atual do filtro. */
  valor: string;
  onBuscar: (texto: string) => void;
}) {
  const colors = useThemeColors();
  const [texto, setTexto] = useState(valor);

  // Se o filtro mudar por fora (ex.: "Limpar filtros" zera a busca),
  // o campo acompanha. Quando a mudança veio do próprio campo, `valor`
  // já é igual ao texto e nada acontece.
  const [valorVisto, setValorVisto] = useState(valor);
  if (valor !== valorVisto) {
    setValorVisto(valor);
    if (valor !== texto) setTexto(valor);
  }

  useEffect(() => {
    const timer = setTimeout(() => onBuscar(texto), ATRASO_BUSCA_MS);
    return () => clearTimeout(timer);
  }, [texto, onBuscar]);

  return (
    <View className="flex-row items-center gap-2 bg-input-background border border-input-border rounded-xl px-3 py-2">
      <Ionicons name="search-outline" color={colors["second-text"]} size={16} />
      <TextInput
        value={texto}
        onChangeText={setTexto}
        placeholder="Buscar por nome ou descrição"
        placeholderTextColor={colors["desactived-text"]}
        returnKeyType="search"
        style={{ flex: 1, color: colors["main-text"], fontSize: moderateScale(13), padding: 0 }}
        className="font-Inter-Regular"
        accessibilityLabel="Buscar transações"
      />
      {texto.length > 0 && (
        <Pressable onPress={() => setTexto("")} hitSlop={8} accessibilityRole="button" accessibilityLabel="Limpar busca">
          <Ionicons name="close-circle" color={colors["second-text"]} size={16} />
        </Pressable>
      )}
    </View>
  );
});

/**
 * Lista completa de transações (rota `transations`, aba do footer).
 *
 * Performance:
 *  - a tela inteira é UM FlatList raiz (header/filtros/contador em
 *    ListHeaderComponent), com cabeçalhos de dia no próprio array;
 *  - paginação no SQL (LIMIT/OFFSET de TAMANHO_PAGINA) com scroll
 *    infinito em onEndReached — nunca traz o histórico inteiro;
 *  - o total do contador vem de um COUNT(*) separado.
 *
 * Recarrega do zero quando os filtros mudam ou quando qualquer
 * transação é escrita (versaoDados do TransacoesContext).
 */
export function Transferencias() {
  const colors = useThemeColors();
  const titleSize = moderateScale(22);
  const subtitleSize = moderateScale(12);
  const emptyTitleSize = moderateScale(13);
  const countTextSize = moderateScale(11);
  const buttonTextSize = moderateScale(13);
  const diaTextSize = moderateScale(12);

  const { editarTransacao, removerTransacao, versaoDados } = useTransacoes();
  const { abrir: abrirNovaTransacao } = useNovaTransacao();
  const { navigate } = useNavegacaoAcoes();
  // "Revisar agora" do fim da importação abre já em "sem categoria",
  // todo o período (as importadas podem ser de meses anteriores).
  const params = useNavegacaoParams();
  const veioDeRevisao = params.transacoesSemCategoria === true;

  const {
    filtros,
    redefinirFiltros,
    alternarBanco,
    limparFiltroBanco,
    alternarCategoria,
    limparFiltroCategoria,
    definirTextoBusca,
    definirPeriodoPreset,
    definirPeriodoPersonalizado,
    limparTodosFiltros,
    possuiFiltrosAtivos,
    consultaTemRecorte,
    filtrosParaQuery,
  } = useFiltrosTransacao(
    veioDeRevisao ? { presetInicial: "tudo", categoriasIniciais: [null] } : { presetInicial: "esteMes" }
  );

  // Esta aba fica montada entre navegações (ver ABAS_PERSISTENTES em
  // app/index.tsx), então o `presetInicial` acima só vale na primeira
  // visita. Se alguém navegar até aqui de novo pedindo a revisão, aplica
  // o recorte "sem categoria / todo o período" agora. Comparamos o
  // objeto `params` (novo a cada navegação) para aplicar uma vez só.
  const [paramsAplicados, setParamsAplicados] = useState(params);
  if (params !== paramsAplicados) {
    setParamsAplicados(params);
    if (veioDeRevisao) redefinirFiltros("tudo", [null]);
  }

  // Contas para o filtro de banco — do ContasContext, então uma conta
  // criada no import de OFX já aparece aqui sem recarregar a tela.
  const { contas: bancos } = useContas();
  const [modalPeriodoAberto, setModalPeriodoAberto] = useState(false);
  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [total, setTotal] = useState(0);
  const [exportarAberto, setExportarAberto] = useState(false);
  const [carregando, setCarregando] = useState(true);
  // Skeleton só na PRIMEIRA carga; trocar filtro/busca mantém a lista
  // antiga visível até a nova chegar (sem "piscar" a cada tecla).
  const [jaCarregou, setJaCarregou] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [transacaoSelecionada, setTransacaoSelecionada] = useState<Transacao | null>(null);

  // Geração da consulta atual: cada recarga do zero incrementa. Uma
  // página que chegar de uma geração antiga (filtro trocado no meio) é
  // descartada em vez de se misturar à lista nova.
  const geracao = useRef(0);

  useEffect(() => {
    const minhaGeracao = ++geracao.current;
    setCarregando(true);

    Promise.all([
      listarTransacoesFiltradas(filtrosParaQuery, TAMANHO_PAGINA, 0),
      contarTransacoesFiltradas(filtrosParaQuery),
    ])
      .then(([linhas, contagem]) => {
        if (geracao.current !== minhaGeracao) return;
        setTransacoes(linhas.map(mapearParaTransacaoUI));
        setTotal(contagem);
        setJaCarregou(true);
      })
      .catch((e) => console.warn("[Transferencias] Falha ao carregar transações:", e))
      .finally(() => {
        if (geracao.current === minhaGeracao) setCarregando(false);
      });
  }, [filtrosParaQuery, versaoDados]);

  const temMais = transacoes.length < total;

  const carregarMais = useCallback(() => {
    if (carregando || carregandoMais || !temMais) return;
    const minhaGeracao = geracao.current;
    setCarregandoMais(true);

    listarTransacoesFiltradas(filtrosParaQuery, TAMANHO_PAGINA, transacoes.length)
      .then((linhas) => {
        if (geracao.current !== minhaGeracao) return;
        setTransacoes((prev) => [...prev, ...linhas.map(mapearParaTransacaoUI)]);
      })
      .catch((e) => console.warn("[Transferencias] Falha ao carregar mais transações:", e))
      .finally(() => setCarregandoMais(false));
  }, [carregando, carregandoMais, temMais, filtrosParaQuery, transacoes.length]);

  // O total de um dia é das transações JÁ carregadas: num dia cortado
  // pela paginação, o total completa quando a próxima página chega.
  const linhas = useMemo(() => agruparPorDia(transacoes), [transacoes]);

  const handleConfirmarPeriodo = useCallback(
    (inicioIso: string, fimIso: string) => {
      definirPeriodoPersonalizado(inicioIso, fimIso);
      setModalPeriodoAberto(false);
    },
    [definirPeriodoPersonalizado]
  );

  const handleAbrir = useCallback((transacao: Transacao) => {
    setTransacaoSelecionada(transacao);
  }, []);

  const handleFecharModal = useCallback(() => {
    setTransacaoSelecionada(null);
  }, []);

  const handleSalvarEdicao = useCallback(
    (id: string, campos: Parameters<typeof editarTransacao>[1]) => editarTransacao(id, campos),
    [editarTransacao]
  );

  const handleExcluir = useCallback((id: string) => removerTransacao(id), [removerTransacao]);

  const Cabecalho = useMemo(
    () => (
      <View className="flex-col gap-3 mb-2">
        {/* HEADER */}
        <View className="mb-1">
          <CabecalhoAba
            titulo="Transações"
            subtitulo="Todo o seu histórico, com busca e filtros."
            direita={
              <>
                {/* Importar fica à vista aqui (antes só pelo + da barra). */}
                <BotaoCabecalho
                  icone="document-attach-outline"
                  onPress={() => navigate("importarExtrato")}
                  rotulo="Importar extrato do banco"
                />
                <BotaoCabecalho
                  icone="share-outline"
                  onPress={() => setExportarAberto(true)}
                  rotulo="Exportar transações em CSV ou PDF"
                />
                <BotaoCabecalho
                  icone="add"
                  onPress={abrirNovaTransacao}
                  rotulo="Nova transação manual"
                />
              </>
            }
          />
        </View>

        <CampoBusca valor={filtros.textoBusca} onBuscar={definirTextoBusca} />

        <BarraFiltros
          bancos={bancos}
          filtros={filtros}
          possuiFiltrosAtivos={possuiFiltrosAtivos}
          onAlternarBanco={alternarBanco}
          onLimparBanco={limparFiltroBanco}
          onAlternarCategoria={alternarCategoria}
          onLimparCategoria={limparFiltroCategoria}
          onDefinirPeriodoPreset={definirPeriodoPreset}
          onAbrirPeriodoPersonalizado={() => setModalPeriodoAberto(true)}
          onLimparTodos={limparTodosFiltros}
        />

        {jaCarregou && transacoes.length > 0 && (
          <View className="flex-row items-center gap-2">
            <Text style={{ fontSize: countTextSize }} className="text-second-text">
              {total} {total === 1 ? "transação encontrada" : "transações encontradas"}
            </Text>
            {carregando && <Carregando />}
          </View>
        )}
      </View>
    ),
    [
      colors,
      titleSize,
      subtitleSize,
      buttonTextSize,
      countTextSize,
      abrirNovaTransacao,
      navigate,
      bancos,
      filtros,
      possuiFiltrosAtivos,
      alternarBanco,
      limparFiltroBanco,
      alternarCategoria,
      limparFiltroCategoria,
      definirTextoBusca,
      definirPeriodoPreset,
      limparTodosFiltros,
      jaCarregou,
      transacoes.length,
      total,
      carregando,
    ]
  );

  const renderLinha = useCallback(
    ({ item }: { item: Linha }) => {
      if (item.tipo === "dia") {
        return (
          <View className="flex-row justify-between items-end pt-4 pb-2 px-1">
            <Text style={{ fontSize: diaTextSize }} className="text-second-text font-Inter-SemiBold">
              {item.rotulo}
            </Text>
            <Text
              style={{ fontSize: diaTextSize }}
              className={item.saldoDoDia >= 0 ? "text-sucess-color font-Inter-Medium" : "text-second-text font-Inter-Medium"}
            >
              {item.saldoDoDia >= 0 ? "+ " : "- "}
              {FormatToCurrency(Math.abs(item.saldoDoDia))}
            </Text>
          </View>
        );
      }

      // Cada dia é um "cartão": a primeira linha arredonda em cima, a
      // última embaixo; as do meio só têm as bordas laterais.
      const { transacao, primeira, ultima, indice } = item;
      const conteudo = (
        <View
          className={`bg-card-background border-x border-lines-divisions px-4 ${
            primeira ? "border-t rounded-t-xl" : ""
          } ${ultima ? "border-b rounded-b-xl" : "border-b-0"}`}
        >
          <View className={ultima ? "" : "border-b border-lines-divisions-60"}>
            <TransacaoItem item={transacao} onAbrir={handleAbrir} />
          </View>
        </View>
      );

      return indice < LINHAS_ANIMADAS ? (
        <EntradaAnimada atraso={indice * 35} deslocamento={8}>
          {conteudo}
        </EntradaAnimada>
      ) : (
        conteudo
      );
    },
    [diaTextSize, handleAbrir]
  );

  return (
    <View className="flex-1">
      <FlatList
        data={jaCarregou ? linhas : []}
        keyExtractor={(item) => item.chave}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={Cabecalho}
        renderItem={renderLinha}
        ListFooterComponent={
          carregandoMais ? (
            <View className="py-3 items-center">
              <Carregando />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !jaCarregou ? (
            <ListaTransacoesSkeleton linhas={8} titulo={false} />
          ) : (
            <View className="bg-card-background border border-lines-divisions rounded-xl items-center py-10 px-4">
              <Ionicons name="receipt-outline" color={colors["desactived-text"]} size={30} />
              <Text style={{ fontSize: emptyTitleSize }} className="text-desactived-text text-center mt-2">
                {filtros.textoBusca.trim().length > 0 && filtros.periodoPreset !== "tudo"
                  ? "Nada encontrado neste período.\nTente o período \"Tudo\" para buscar em todo o histórico."
                  : consultaTemRecorte
                    ? "Nenhuma transação encontrada para os filtros atuais."
                    : "Nenhuma transação ainda.\nComece trazendo seu extrato ou lançando a de hoje."}
              </Text>
              {/* Tela vazia de verdade (sem filtro): os dois jeitos de começar. */}
              {!consultaTemRecorte && filtros.textoBusca.trim().length === 0 && (
                <View className="flex-row gap-2 mt-4 self-stretch">
                  <Pressable
                    onPress={() => navigate("importarExtrato")}
                    style={{ borderColor: colors["sucess-color"] }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 border rounded-xl py-2.5 active:opacity-70"
                    accessibilityRole="button"
                    accessibilityLabel="Importar extrato"
                  >
                    <Ionicons name="document-attach-outline" size={16} color={colors["sucess-color"]} />
                    <Text style={{ fontSize: moderateScale(12.5), color: colors["sucess-color"] }} className="font-Inter-Medium">
                      Importar extrato
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={abrirNovaTransacao}
                    style={{ backgroundColor: colors["active-icon"] }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5 active:opacity-80"
                    accessibilityRole="button"
                    accessibilityLabel="Lançar transação"
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text style={{ fontSize: moderateScale(12.5) }} className="text-white font-Inter-Medium">
                      Lançar
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )
        }
        onEndReached={carregarMais}
        onEndReachedThreshold={0.5}
        initialNumToRender={14}
        maxToRenderPerBatch={14}
        windowSize={7}
        removeClippedSubviews
      />

      <SeletorPeriodoPersonalizado
        visivel={modalPeriodoAberto}
        inicioIso={filtros.periodoInicioPersonalizado}
        fimIso={filtros.periodoFimPersonalizado}
        onConfirmar={handleConfirmarPeriodo}
        onFechar={() => setModalPeriodoAberto(false)}
      />

      <EditarTransacaoModal
        transacao={transacaoSelecionada}
        onFechar={handleFecharModal}
        onSalvar={handleSalvarEdicao}
        onExcluir={handleExcluir}
      />

      <ExportarModal
        visivel={exportarAberto}
        onFechar={() => setExportarAberto(false)}
        filtros={filtrosParaQuery}
        quantidade={total}
      />
    </View>
  );
}
