import { moderateScale } from "@/utils/scale";
import { View, Text } from "react-native";
import { memo } from "react";
import { MenuItem } from "./MenuItem";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useCategorias } from "@/context/CategoriasContext";

/**
 * Atalhos de organização no Perfil: categorias personalizadas (também
 * acessível pelo "Nova categoria" no seletor).
 */
function OrganizacaoBase() {
  const { navigate } = useNavegacaoAcoes();
  const { personalizadas } = useCategorias();

  const qtdCategorias = personalizadas.filter((c) => !c.arquivada).length;

  return (
    <View className="bg-card-background border border-lines-divisions rounded-xl p-4">
      <Text
        style={{ fontSize: moderateScale(15) }}
        className="text-main-text font-Inter-Medium mb-1"
      >
        Organização
      </Text>
      <MenuItem
        icone="pricetags-outline"
        titulo="Categorias"
        subtitulo={
          qtdCategorias > 0
            ? `${qtdCategorias} personalizada${qtdCategorias === 1 ? "" : "s"}`
            : "Crie categorias do seu jeito"
        }
        isLast
        onPress={() => navigate("categorias")}
      />
    </View>
  );
}

export const Organizacao = memo(OrganizacaoBase);
