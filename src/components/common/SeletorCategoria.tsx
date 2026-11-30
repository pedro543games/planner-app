import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { memo, useCallback, useState } from "react";
import { CategoriaId, obterCategoriaPorId } from "@/database/categorias";
import { useCategorias } from "@/context/CategoriasContext";
import { CategoriaFormModal } from "@/components/CategoriasComp/CategoriaFormModal";
import { LinhaCampo } from "@/components/common/FolhaFormulario";
import {
  FolhaSelecao,
  IconeSelecao,
  ItemSelecao,
} from "@/components/common/FolhaSelecao";

type Props = {
  categoriaSelecionada: CategoriaId | null;
  onSelecionar: (categoriaId: CategoriaId | null) => void;
  label?: string;
  // Quando false, remove a opção "Sem categoria" da lista — útil para
  // fluxos onde a transação é obrigada a ter uma categoria válida.
  permitirSemCategoria?: boolean;
  // Slugs a esconder da lista — ex: categorias que já têm limite
  // definido no mês, ao adicionar um novo limite.
  categoriasOcultas?: CategoriaId[];
  /** "linha": gatilho no formato LinhaCampo (folhas de formulário). */
  variante?: "campo" | "linha";
  /** Sem divisor embaixo (última linha do GrupoLinhas). */
  ultima?: boolean;
  desabilitado?: boolean;
};

type ItemLista = {
  id: CategoriaId | null;
  nome: string;
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
};

// A `cor` é resolvida dentro do componente (depende do tema atual); no
// nível de módulo fica só a estrutura estável do item.
const ITEM_SEM_CATEGORIA: Omit<ItemLista, "cor"> = {
  id: null,
  nome: "Sem categoria",
  icone: "help-circle-outline",
};

function SeletorCategoriaBase({
  categoriaSelecionada,
  onSelecionar,
  label = "Categoria",
  permitirSemCategoria = true,
  categoriasOcultas,
  variante = "campo",
  ultima,
  desabilitado,
}: Props) {
  const colors = useThemeColors();
  const labelSize = moderateScale(11);
  const valueSize = moderateScale(14);

  const [aberto, setAberto] = useState(false);
  const [criando, setCriando] = useState(false);
  const { categorias } = useCategorias();

  const categoriaAtual = obterCategoriaPorId(categoriaSelecionada);

  const categoriasVisiveis =
    categoriasOcultas && categoriasOcultas.length > 0
      ? categorias.filter((c) => !categoriasOcultas.includes(c.id))
      : categorias;

  const itens: ItemLista[] = permitirSemCategoria
    ? [
        { ...ITEM_SEM_CATEGORIA, cor: colors["desactived-text"] },
        ...categoriasVisiveis,
      ]
    : [...categoriasVisiveis];

  const handleAbrir = useCallback(() => setAberto(true), []);
  const handleFechar = useCallback(() => setAberto(false), []);

  const handleSelecionar = useCallback(
    (item: ItemLista) => {
      onSelecionar(item.id);
      setAberto(false);
    },
    [onSelecionar],
  );

  return (
    <View>
      {variante === "linha" ? (
        <LinhaCampo
          icone={categoriaAtual?.icone ?? "pricetag-outline"}
          cor={categoriaAtual?.cor ?? colors["desactived-text"]}
          rotulo={label}
          valor={categoriaAtual?.nome}
          valorVazio="Sem categoria"
          onPress={handleAbrir}
          desabilitado={desabilitado}
          ultima={ultima}
        />
      ) : (
        <>
          <Text
            style={{ fontSize: labelSize }}
            className="text-second-text mb-1.5"
          >
            {label}
          </Text>

          {/* Campo-gatilho — mesmo padrão visual de SeletorData */}
          <Pressable
            onPress={handleAbrir}
            className="bg-input-background border border-input-border rounded-xl px-3 py-3 flex-row items-center justify-between active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${categoriaAtual?.nome ?? "Sem categoria"}`}
          >
            <View className="flex-row items-center gap-2 flex-1">
              <Ionicons
                name={categoriaAtual?.icone ?? "help-circle-outline"}
                color={categoriaAtual?.cor ?? colors["desactived-text"]}
                size={16}
              />
              <Text
                style={{ fontSize: valueSize }}
                className={
                  categoriaAtual ? "text-main-text" : "text-desactived-text"
                }
                numberOfLines={1}
              >
                {categoriaAtual?.nome ?? "Sem categoria"}
              </Text>
            </View>
            <Ionicons
              name="chevron-down"
              color={colors["second-text"]}
              size={16}
            />
          </Pressable>
        </>
      )}

      {/* Lista de opções + "Nova categoria" no fim (abre o formulário e,
          ao criar, já seleciona a nova). */}
      <FolhaSelecao
        visivel={aberto}
        onFechar={handleFechar}
        titulo={label === "Categoria" ? "Escolher categoria" : label}
      >
        {itens.map((item) => (
          <ItemSelecao
            key={item.id ?? "sem-categoria"}
            esquerda={<IconeSelecao nome={item.icone} cor={item.cor} />}
            titulo={item.nome}
            selecionado={item.id === categoriaSelecionada}
            onPress={() => handleSelecionar(item)}
          />
        ))}
        <ItemSelecao
          esquerda={
            <View
              style={{ borderColor: colors["active-icon"] }}
              className="w-9 h-9 rounded-xl items-center justify-center border border-dashed"
            >
              <Ionicons name="add" color={colors["active-icon"]} size={17} />
            </View>
          }
          titulo="Nova categoria"
          corTitulo={colors["active-icon"]}
          onPress={() => {
            setAberto(false);
            setCriando(true);
          }}
        />
      </FolhaSelecao>

      <CategoriaFormModal
        visivel={criando}
        onFechar={() => setCriando(false)}
        onCriada={(id) => onSelecionar(id)}
      />
    </View>
  );
}

export const SeletorCategoria = memo(SeletorCategoriaBase);
