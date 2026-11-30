import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { FormatToCurrency } from "@/utils/formatNumber";
import { Ionicons } from "@expo/vector-icons";
import { Text, View, Pressable } from "react-native";
import { memo, useCallback, useEffect, useState } from "react";
import { useTransacoes, Transacao, mapearParaTransacaoUI } from "@/context/TransacoesContext";
import { EditarTransacaoModal } from "@/components/TransacoesComp/EditarTransacaoModal";
import { ListaTransacoesSkeleton } from "@/components/common/ListaTransacoesSkeleton";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useNovaTransacao } from "@/context/NovaTransacaoContext";
import { listarTransacoesFiltradas } from "@/database/queries";
import { obterCategoriaPorId } from "@/database/categorias";
import { corTextoSobre } from "@/utils/contrasteCor";
import { EntradaAnimada } from "@/components/common/animacoes";

// Cor neutra para transações sem categoria (legível nos dois temas).
const COR_SEM_CATEGORIA = "#8A94A3";
// Quantas transações a Home mostra.
const QUANTIDADE = 5;

const TransacaoItem = memo(function TransacaoItem({
  item,
  isLast,
  onLongPress,
}: {
  item: Transacao;
  isLast: boolean;
  onLongPress: (transacao: Transacao) => void;
}) {
  const itemTitleSize = moderateScale(14);
  const itemSubtitleSize = moderateScale(12);
  const bankLogoSize = moderateScale(24);

  const isEntrada = item.tipo === "entrada";
  const corCategoria = obterCategoriaPorId(item.categoriaId)?.cor ?? COR_SEM_CATEGORIA;

  return (
    <Pressable
      // Toque abre a edição (antes só segurando, que ninguém descobria);
      // segurar continua funcionando.
      onPress={() => onLongPress(item)}
      onLongPress={() => onLongPress(item)}
      delayLongPress={350}
      className={`py-3 flex-row justify-between items-center active:opacity-70 ${isLast ? "" : "border-b border-lines-divisions-30"}`}
      accessibilityRole="button"
      accessibilityLabel={`${item.nome}, ${FormatToCurrency(item.valor)}. Toque para editar ou excluir.`}
    >
      <View className="flex-row items-center gap-3 flex-1 pr-2">
        {/* Ícone na cor da categoria (fundo suave + ícone colorido). */}
        <View
          style={{ backgroundColor: `${corCategoria}22` }}
          className="w-[34px] h-[34px] rounded-[10px] items-center justify-center flex-shrink-0"
        >
          <Ionicons
            name={(item.categoriaIcone as keyof typeof Ionicons.glyphMap) ?? "swap-horizontal-outline"}
            color={corCategoria}
            size={18}
          />
        </View>
        <View className="flex-1">
          <Text style={{ fontSize: itemTitleSize }} className="text-main-text font-Inter-Medium" numberOfLines={1}>
            {item.nome}
          </Text>
          <Text style={{ fontSize: itemSubtitleSize }} className="text-second-text" numberOfLines={1}>
            {item.subtitulo}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center gap-2 flex-shrink-0">
        <View className="items-end">
          <Text
            style={{ fontSize: itemTitleSize }}
            className={isEntrada ? "text-sucess-color font-Inter-SemiBold" : "text-main-text font-Inter-SemiBold"}
            numberOfLines={1}
          >
            {isEntrada ? "+ " : ""}
            {FormatToCurrency(item.valor)}
          </Text>
          <Text style={{ fontSize: itemSubtitleSize }} className="text-second-text">
            {item.data}
          </Text>
        </View>
        <View
          style={{ width: bankLogoSize, height: bankLogoSize, backgroundColor: item.banco.cor }}
          className="rounded-md items-center justify-center"
        >
          <Text style={{ fontSize: 9, color: corTextoSobre(item.banco.cor) }} className="font-Inter-Bold">
            {item.banco.sigla}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

// Lista enxuta das últimas transações da Home. Sem filtros nem busca
// (ficam na aba Transações, onde já existem) — só as mais recentes, que
// entram em sequência ao aparecer.
function UltimasTransacoesBase() {
  const colors = useThemeColors();
  const sectionTitleSize = moderateScale(17);
  const actionTextSize = moderateScale(12);
  const itemTitleSize = moderateScale(14);
  const emptyTitleSize = moderateScale(13);

  const { versaoDados, editarTransacao, removerTransacao } = useTransacoes();
  const { navigate } = useNavegacaoAcoes();
  const { abrir: abrirNovaTransacao } = useNovaTransacao();

  const [transacoes, setTransacoes] = useState<Transacao[]>([]);
  const [carregado, setCarregado] = useState(false);
  const [transacaoSelecionada, setTransacaoSelecionada] = useState<Transacao | null>(null);

  // Sempre LIMIT 5, sem recorte. `versaoDados` refaz a
  // consulta quando uma transação é criada/editada/excluída.
  useEffect(() => {
    let ativo = true;
    listarTransacoesFiltradas({}, QUANTIDADE)
      .then((linhas) => {
        if (!ativo) return;
        setTransacoes(linhas.map(mapearParaTransacaoUI));
        setCarregado(true);
      })
      .catch((e) => console.warn("[UltimasTransacoes] Falha ao carregar dados:", e));
    return () => {
      ativo = false;
    };
  }, [versaoDados]);

  const handleLongPress = useCallback((transacao: Transacao) => {
    setTransacaoSelecionada(transacao);
  }, []);

  const handleFecharModal = useCallback(() => {
    setTransacaoSelecionada(null);
  }, []);

  const handleVerTodas = useCallback(() => {
    navigate("transations");
  }, [navigate]);

  if (!carregado) {
    return <ListaTransacoesSkeleton linhas={QUANTIDADE} />;
  }

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl px-4 pt-4 pb-3 flex-col gap-1">
      <View className="flex-row justify-between items-center mb-1">
        <Text
          style={{ fontSize: sectionTitleSize, letterSpacing: sectionTitleSize * -0.03 }}
          className="text-main-text font-Inter-SemiBold"
        >
          Últimas transações
        </Text>

        <Pressable
          onPress={handleVerTodas}
          className="flex-row items-center gap-1 active:opacity-60"
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Ver todas as transações"
        >
          <Text style={{ fontSize: actionTextSize }} className="text-active-icon font-Inter-Medium">
            Ver todas
          </Text>
          <Ionicons name="arrow-forward" color={colors["active-icon"]} size={14} />
        </Pressable>
      </View>

      {transacoes.length === 0 ? (
        <View className="items-center py-8">
          <Ionicons name="receipt-outline" color={colors["desactived-text"]} size={30} />
          <Text style={{ fontSize: emptyTitleSize }} className="text-desactived-text text-center mt-2">
            {"Nenhuma transação ainda.\nImporte um extrato ou adicione manualmente."}
          </Text>
        </View>
      ) : (
        // São só 5 linhas: map simples em vez de FlatList. A
        // `key` por id faz uma transação nova entrar animada no topo.
        transacoes.map((item, index) => (
          <EntradaAnimada key={item.id} atraso={80 * index} deslocamento={8}>
            <TransacaoItem item={item} isLast={index === transacoes.length - 1} onLongPress={handleLongPress} />
          </EntradaAnimada>
        ))
      )}

      <Pressable
        onPress={abrirNovaTransacao}
        className="w-full mt-2 py-2 rounded-xl border border-dashed border-input-border flex-row items-center justify-center gap-2 active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel="Adicionar transação"
      >
        <Ionicons name="add" color={colors["active-icon"]} size={18} />
        <Text style={{ fontSize: itemTitleSize }} className="text-active-icon font-Inter-Medium">
          Adicionar transação
        </Text>
      </Pressable>

      <EditarTransacaoModal
        transacao={transacaoSelecionada}
        onFechar={handleFecharModal}
        onSalvar={editarTransacao}
        onExcluir={removerTransacao}
      />
    </View>
  );
}

export const UltimasTransacoes = memo(UltimasTransacoesBase);
