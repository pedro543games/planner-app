import { memo } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { ValorAnimado } from "@/components/common/animacoes";

type Props = {
  /** Cor do tipo de simulação (borda e fundo suave do card). */
  cor: string;
  rotulo: string;
  /** Número principal — conta até o valor quando muda. */
  valor: number;
  formatar: (v: number) => string;
  /** Linha de resumo embaixo (ex: "240x · total R$ 794 mil"). */
  resumo: string;
  /** Sem os campos mínimos preenchidos: mostra o convite em vez de R$ 0,00. */
  vazio: boolean;
  textoVazio: string;
};

/**
 * Resultado principal da simulação, logo abaixo da escolha do tipo e
 * ACIMA do formulário: a conta é feita na hora, então o número muda
 * enquanto se digita — sem precisar rolar até o resultado.
 */
function ResultadoDestaqueBase({
  cor,
  rotulo,
  valor,
  formatar,
  resumo,
  vazio,
  textoVazio,
}: Props) {
  return (
    <View
      // Tinta da cor do tipo por STYLE (hex + alfa).
      style={{ backgroundColor: `${cor}14`, borderColor: `${cor}66` }}
      className="border rounded-xl p-4"
    >
      {vazio ? (
        <View className="flex-row items-center gap-2.5 py-1">
          <Ionicons name="create-outline" color={cor} size={18} />
          <Text
            style={{ fontSize: moderateScale(12.5) }}
            className="text-second-text flex-1"
          >
            {textoVazio}
          </Text>
        </View>
      ) : (
        <>
          <Text
            style={{ fontSize: moderateScale(12) }}
            className="text-second-text"
          >
            {rotulo}
          </Text>
          <ValorAnimado
            valor={valor}
            formatar={formatar}
            duracao={600}
            style={{ fontSize: moderateScale(27), letterSpacing: -0.6 }}
            className="text-main-text font-Inter-SemiBold mt-0.5"
            numberOfLines={1}
          />
          {resumo ? (
            <Text
              style={{ fontSize: moderateScale(11.5) }}
              className="text-second-text mt-0.5"
              numberOfLines={2}
            >
              {resumo}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

export const ResultadoDestaque = memo(ResultadoDestaqueBase);
