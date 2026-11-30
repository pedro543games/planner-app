import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { Animated, Easing, View, Text } from "react-native";
import { memo, useEffect, useMemo, useState } from "react";

type Props = {
  data: { mes: string; valor: number }[];
  height?: number;
};

const BAR_GAP = 8;
// Atraso entre uma barra e a próxima ao crescer (efeito "onda").
const ATRASO_POR_BARRA_MS = 70;

/**
 * Barras de saídas por mês. Cada barra é uma View que cresce de baixo
 * para cima (scaleY com origem embaixo, native driver) quando os dados
 * chegam ou mudam. A última barra é o mês mais recente e fica em
 * destaque (roxo); as demais em cinza do tema.
 */
function EvolucaoMensalBase({ data, height = 120 }: Props) {
  const colors = useThemeColors();
  const mesLabelSize = moderateScale(9);

  const max = useMemo(() => Math.max(...data.map((d) => d.valor), 1), [data]);

  // Um valor por barra; recriado quando a quantidade de meses muda.
  const [escalas, setEscalas] = useState(() => data.map(() => new Animated.Value(0)));
  if (escalas.length !== data.length) {
    setEscalas(data.map(() => new Animated.Value(0)));
  }

  useEffect(() => {
    escalas.forEach((v) => v.setValue(0));
    const animacao = Animated.stagger(
      ATRASO_POR_BARRA_MS,
      escalas.map((v) =>
        Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true })
      )
    );
    animacao.start();
    return () => animacao.stop();
  }, [data, escalas]);

  return (
    <View className="w-full">
      <View className="flex-row items-end" style={{ height, gap: BAR_GAP }}>
        {data.map((item, index) => {
          const altura = Math.max((item.valor / max) * height, item.valor > 0 ? 3 : 0);
          const atual = index === data.length - 1;
          return (
            <Animated.View
              key={item.mes}
              style={{
                flex: 1,
                height: altura,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                backgroundColor: atual ? colors["active-icon"] : colors["strong-border"],
                transformOrigin: "bottom",
                transform: [{ scaleY: escalas[index] ?? 1 }],
              }}
            />
          );
        })}
      </View>

      <View className="flex-row mt-1" style={{ gap: BAR_GAP }}>
        {data.map((item, index) => (
          <Text
            key={item.mes}
            style={{
              fontSize: mesLabelSize,
              flex: 1,
              color: index === data.length - 1 ? colors["active-icon"] : colors["desactived-text"],
            }}
            className="text-center"
          >
            {item.mes}
          </Text>
        ))}
      </View>
    </View>
  );
}

export const EvolucaoMensal = memo(EvolucaoMensalBase);
