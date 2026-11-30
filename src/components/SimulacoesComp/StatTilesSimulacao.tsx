import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text } from "react-native";
import { memo } from "react";

export type StatTile = {
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
  rotulo: string;
  valor: string;
};

/**
 * Grade de 4 indicadores no topo do "Resultado da simulação" — mesmo
 * desenho do anexo: ícone colorido em círculo, rótulo pequeno acima,
 * valor grande e colorido abaixo. Renderiza em 4 colunas, quebrando em
 * 2x2 em telas estreitas via flex-wrap.
 */
function StatTilesSimulacaoBase({ tiles }: { tiles: StatTile[] }) {
  const rotuloSize = moderateScale(10);
  const valorSize = moderateScale(14);

  return (
    <View className="flex-row flex-wrap">
      {tiles.map((tile, i) => (
        <View
          key={tile.rotulo}
          className={`w-1/2 ${i % 2 === 0 ? "pr-1.5" : "pl-1.5"} ${i < 2 ? "mb-3" : ""}`}
        >
          <View className="bg-input-background border border-lines-divisions rounded-xl p-3">
            <View className="flex-row items-center gap-2 mb-1.5">
              <View
                style={{ backgroundColor: `${tile.cor}22` }}
                className="w-7 h-7 rounded-full items-center justify-center"
              >
                <Ionicons name={tile.icone} color={tile.cor} size={14} />
              </View>
              <Text
                style={{ fontSize: rotuloSize }}
                className="text-second-text flex-1"
                numberOfLines={2}
              >
                {tile.rotulo}
              </Text>
            </View>
            <Text
              style={{ fontSize: valorSize, color: tile.cor }}
              className="font-Inter-SemiBold"
              numberOfLines={1}
              // Patrimônio na casa dos milhões não cabe no tile em telas
              // estreitas — encolhe a fonte em vez de cortar com "…".
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {tile.valor}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export const StatTilesSimulacao = memo(StatTilesSimulacaoBase);

/**
 * Indicadores SECUNDÁRIOS da simulação, num estilo neutro (o principal
 * fica no ResultadoDestaque). Até 3 lado a lado; `corValor` destaca um
 * número quando faz sentido (ex: juros em vermelho).
 */
export const DetalhesSimulacao = memo(function DetalhesSimulacao({
  itens,
}: {
  itens: { rotulo: string; valor: string; corValor?: string }[];
}) {
  return (
    <View className="flex-row gap-2">
      {itens.map((item) => (
        <View
          key={item.rotulo}
          className="flex-1 bg-input-background rounded-lg px-2.5 py-2"
        >
          {/* Rótulo SEMPRE com altura de 2 linhas: um rótulo que quebra
              ("Aporte mensal necessário") não empurra o valor para baixo
              só naquele card — os valores ficam alinhados entre os 3. */}
          <Text
            style={{
              fontSize: moderateScale(10),
              lineHeight: moderateScale(13),
              minHeight: moderateScale(13) * 2,
            }}
            className="text-second-text"
            numberOfLines={2}
          >
            {item.rotulo}
          </Text>
          <Text
            style={{
              fontSize: moderateScale(13),
              ...(item.corValor ? { color: item.corValor } : null),
            }}
            className="text-main-text font-Inter-SemiBold mt-0.5"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {item.valor}
          </Text>
        </View>
      ))}
    </View>
  );
});

/** Cores padrão dos tiles, na ordem em que aparecem no anexo. Fixas
 * (identidade visual do resultado, não tokens do tema). */
export const CORES_TILE = ["#7C3AED", "#10B981", "#F59E0B", "#378ADD"] as const;
