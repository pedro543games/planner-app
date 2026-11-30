import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { memo, useState } from "react";
import { DICAS_ORCAMENTO, DicaOrcamento } from "@/database/orcamentoDicas";

type Props = {
  /** Categorias acima do limite no mês exibido. */
  categoriasEstouradas: string[];
  temRecorrencias: boolean;
  temLimites: boolean;
  onAbrirRecorrencias: () => void;
  onNovoLimite: () => void;
};

type DicaDoMomento = {
  icone: keyof typeof Ionicons.glyphMap;
  tom: "alerta" | "acao";
  texto: string;
  acao?: { rotulo: string; onPress: () => void };
};

/**
 * Escolhe UMA dica pela situação do mês, com regras simples sobre os
 * dados que a aba já tem (não analisa histórico de vários meses):
 *  1. categoria acima do limite → revisar o limite/gastos;
 *  2. sem recorrências → cadastrar (sem elas não há previsão);
 *  3. sem limites → definir o primeiro.
 * Sem nenhuma dessas, cai na primeira dica fixa de educação financeira.
 */
function escolherDica(p: Props): DicaDoMomento | null {
  if (p.categoriasEstouradas.length > 0) {
    const alvo =
      p.categoriasEstouradas.length === 1
        ? `${p.categoriasEstouradas[0]} passou do limite`
        : `${p.categoriasEstouradas.length} categorias passaram do limite`;
    return {
      icone: "alert-circle-outline",
      tom: "alerta",
      texto: `${alvo} este mês. Vale rever os gastos ou ajustar o limite para algo que caiba na sua realidade.`,
    };
  }
  if (!p.temRecorrencias) {
    return {
      icone: "repeat-outline",
      tom: "acao",
      texto:
        "Cadastre salário, aluguel e contas fixas como recorrências: é com elas que o Unify prevê o seu mês.",
      acao: {
        rotulo: "Cadastrar recorrências",
        onPress: p.onAbrirRecorrencias,
      },
    };
  }
  if (!p.temLimites) {
    return {
      icone: "speedometer-outline",
      tom: "acao",
      texto:
        "Defina um limite para a categoria em que você mais gasta. Começar por uma já ajuda a enxergar o mês.",
      acao: { rotulo: "Definir limite", onPress: p.onNovoLimite },
    };
  }
  return null;
}

const ItemDica = memo(function ItemDica({
  dica,
  isLast,
}: {
  dica: DicaOrcamento;
  isLast: boolean;
}) {
  return (
    <View
      className={`flex-row gap-3 py-3 ${isLast ? "" : "border-b border-lines-divisions-30"}`}
      accessibilityLabel={`${dica.titulo}. ${dica.subtitulo}`}
    >
      <View
        style={{ backgroundColor: `${dica.corIcone}22` }}
        className="w-9 h-9 rounded-full items-center justify-center flex-shrink-0"
      >
        <Ionicons name={dica.icone} color={dica.corIcone} size={16} />
      </View>
      <View className="flex-1">
        <Text
          style={{ fontSize: moderateScale(13) }}
          className="text-main-text font-Inter-Medium"
          numberOfLines={2}
        >
          {dica.titulo}
        </Text>
        <Text
          style={{ fontSize: moderateScale(11) }}
          className="text-desactived-text mt-0.5"
          numberOfLines={4}
        >
          {dica.subtitulo}
        </Text>
      </View>
    </View>
  );
});

/**
 * Bloco de dica do Orçamento: uma dica "do momento" em destaque e, em
 * "Mais dicas", a lista fixa de educação financeira (DICAS_ORCAMENTO).
 */
function DicasOrcamentoBase(props: Props) {
  const colors = useThemeColors();
  const [expandido, setExpandido] = useState(false);

  const dica = escolherDica(props);
  // Sem dica do momento, a primeira fixa vira o destaque (e sai da lista).
  const fixasNaLista = dica ? DICAS_ORCAMENTO : DICAS_ORCAMENTO.slice(1);
  const cor =
    dica?.tom === "alerta" ? colors["warn-color"] : colors["active-icon"];

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      {dica ? (
        <View className="flex-row gap-3">
          <View
            style={{ backgroundColor: `${cor}22` }}
            className="w-9 h-9 rounded-full items-center justify-center flex-shrink-0"
          >
            <Ionicons name={dica.icone} color={cor} size={17} />
          </View>
          <View className="flex-1">
            <Text
              style={{ fontSize: moderateScale(12.5) }}
              className="text-main-text"
            >
              {dica.texto}
            </Text>
            {dica.acao && (
              <Pressable
                onPress={dica.acao.onPress}
                hitSlop={8}
                className="mt-1.5 self-start"
                accessibilityRole="button"
              >
                <Text
                  style={{ fontSize: moderateScale(12) }}
                  className="text-active-icon font-Inter-Medium"
                >
                  {dica.acao.rotulo}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : (
        DICAS_ORCAMENTO[0] && <ItemDica dica={DICAS_ORCAMENTO[0]} isLast />
      )}

      {fixasNaLista.length > 0 && (
        <>
          {expandido && (
            <View className="mt-2 border-t border-lines-divisions-30">
              {fixasNaLista.map((d, i) => (
                <ItemDica
                  key={d.id}
                  dica={d}
                  isLast={i === fixasNaLista.length - 1}
                />
              ))}
            </View>
          )}
          <Pressable
            onPress={() => setExpandido((v) => !v)}
            hitSlop={8}
            className="flex-row items-center gap-1 mt-2.5 self-start"
            accessibilityRole="button"
          >
            <Ionicons
              name="bulb-outline"
              color={colors["active-icon"]}
              size={13}
            />
            <Text
              style={{ fontSize: moderateScale(12) }}
              className="text-active-icon font-Inter-Medium"
            >
              {expandido ? "Menos dicas" : "Mais dicas"}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export const DicasOrcamento = memo(DicasOrcamentoBase);
