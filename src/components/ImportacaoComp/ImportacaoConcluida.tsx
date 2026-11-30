import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { memo } from "react";
import { SugestoesRecorrencia } from "@/components/RecorrenciasComp/SugestoesRecorrencia";

type Props = {
  totalImportado: number;
  totalSemCategoria: number;
  totalVinculadasMeta: number;
  totalDuplicadasIgnoradas: number;
  onRevisarSemCategoria: () => void;
  onVerTransacoes: () => void;
  onVoltarInicio: () => void;
  onImportarOutro: () => void;
};

/** Uma pendência/resultado em linha: ícone, texto e ação opcional. */
function LinhaResultado({
  icone,
  cor,
  texto,
  acao,
  onPress,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
  texto: string;
  acao?: string;
  onPress?: () => void;
}) {
  const conteudo = (
    <View className="flex-row items-center gap-3 py-3">
      <View
        style={{ backgroundColor: `${cor}22` }}
        className="w-9 h-9 rounded-xl items-center justify-center"
      >
        <Ionicons name={icone} color={cor} size={17} />
      </View>
      <Text
        style={{ fontSize: moderateScale(13) }}
        className="text-main-text flex-1"
      >
        {texto}
      </Text>
      {acao ? (
        <Text
          style={{ fontSize: moderateScale(12) }}
          className="text-active-icon font-Inter-Medium"
        >
          {acao} ›
        </Text>
      ) : null}
    </View>
  );
  if (!onPress) return conteudo;
  return (
    <Pressable
      onPress={onPress}
      className="active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={`${texto}. ${acao ?? ""}`}
    >
      {conteudo}
    </Pressable>
  );
}

/**
 * Etapa "Pronto": quantas entraram, o que ficou pendente (com atalho) e
 * para onde ir agora. Embaixo, sugestões de gastos que parecem fixos.
 */
function ImportacaoConcluidaBase({
  totalImportado,
  totalSemCategoria,
  totalVinculadasMeta,
  totalDuplicadasIgnoradas,
  onRevisarSemCategoria,
  onVerTransacoes,
  onVoltarInicio,
  onImportarOutro,
}: Props) {
  const colors = useThemeColors();
  const temLinhas = totalSemCategoria > 0 || totalVinculadasMeta > 0;

  return (
    <View className="gap-4">
      <View className="bg-card-background border border-lines-divisions rounded-2xl p-5 items-center">
        <View
          style={{ backgroundColor: `${colors["sucess-color"]}26` }}
          className="w-16 h-16 rounded-2xl items-center justify-center mb-3"
        >
          <Ionicons
            name="checkmark-done"
            color={colors["sucess-color"]}
            size={32}
          />
        </View>
        <Text
          style={{ fontSize: moderateScale(18) }}
          className="text-main-text font-Inter-SemiBold text-center"
        >
          {totalImportado}{" "}
          {totalImportado === 1
            ? "transação importada"
            : "transações importadas"}
        </Text>
        <Text
          style={{ fontSize: moderateScale(12.5) }}
          className="text-second-text text-center mt-1"
        >
          {totalDuplicadasIgnoradas > 0
            ? `${totalDuplicadasIgnoradas} ${totalDuplicadasIgnoradas === 1 ? "repetida foi ignorada" : "repetidas foram ignoradas"}.`
            : "Tudo certo, nenhuma repetida."}
        </Text>

        {temLinhas && (
          <View
            style={{ borderColor: colors["lines-divisions"] }}
            className="w-full border-t mt-4"
          >
            {totalSemCategoria > 0 && (
              <LinhaResultado
                icone="pricetag-outline"
                cor={colors["warn-color"]}
                texto={`${totalSemCategoria} ${totalSemCategoria === 1 ? "ficou" : "ficaram"} sem categoria`}
                acao="Revisar"
                onPress={onRevisarSemCategoria}
              />
            )}
            {totalVinculadasMeta > 0 && (
              <LinhaResultado
                icone="flag-outline"
                cor={colors["active-icon"]}
                texto={`${totalVinculadasMeta} ${totalVinculadasMeta === 1 ? "vinculada" : "vinculadas"} a metas — progresso atualizado`}
              />
            )}
          </View>
        )}

        <Pressable
          onPress={onVerTransacoes}
          style={{ backgroundColor: colors["active-icon"] }}
          className="w-full py-3.5 rounded-xl items-center justify-center active:opacity-80 mt-4"
          accessibilityRole="button"
          accessibilityLabel="Ver transações"
        >
          <Text
            style={{ fontSize: moderateScale(14) }}
            className="text-white font-Inter-SemiBold"
          >
            Ver transações
          </Text>
        </Pressable>
        <View className="flex-row w-full mt-2.5 gap-2.5">
          <Pressable
            onPress={onImportarOutro}
            style={{ borderColor: colors["input-border"] }}
            className="flex-1 py-3 rounded-xl items-center justify-center border active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Importar outro arquivo"
          >
            <Text
              style={{ fontSize: moderateScale(13) }}
              className="text-main-text font-Inter-Medium"
            >
              Importar outro
            </Text>
          </Pressable>
          <Pressable
            onPress={onVoltarInicio}
            style={{ borderColor: colors["input-border"] }}
            className="flex-1 py-3 rounded-xl items-center justify-center border active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Concluir"
          >
            <Text
              style={{ fontSize: moderateScale(13) }}
              className="text-main-text font-Inter-Medium"
            >
              Concluir
            </Text>
          </Pressable>
        </View>
      </View>

      <SugestoesRecorrencia />
    </View>
  );
}

export const ImportacaoConcluida = memo(ImportacaoConcluidaBase);
