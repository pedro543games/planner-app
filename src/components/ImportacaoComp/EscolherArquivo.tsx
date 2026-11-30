import { memo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";

/**
 * Guia "como baixar o extrato" de cada banco. Texto GENÉRICO de
 * propósito: os menus dos apps de banco mudam de nome com frequência —
 * a ideia é dizer o que procurar e qual formato escolher.
 */
const GUIAS: {
  id: string;
  nome: string;
  sigla: string;
  cor: string;
  formato: string;
  passos: string[];
}[] = [
  {
    id: "nubank",
    nome: "Nubank",
    sigla: "nu",
    cor: "#8D11DA",
    formato: "CSV",
    passos: [
      "No app do Nubank, abra o extrato da conta.",
      "Procure a opção de exportar ou enviar o extrato e escolha CSV.",
      "Salve o arquivo no celular e volte aqui.",
    ],
  },
  {
    id: "inter",
    nome: "Inter",
    sigla: "in",
    cor: "#FF7A01",
    formato: "CSV",
    passos: [
      "No app do Inter, abra o extrato da conta.",
      "Use a opção de exportar o extrato e escolha CSV.",
      "Salve o arquivo no celular e volte aqui.",
    ],
  },
  {
    id: "bb",
    nome: "Banco do Brasil",
    sigla: "bb",
    cor: "#2F6FD6",
    formato: "CSV",
    passos: [
      "No app ou site do BB, abra o extrato da conta corrente.",
      "Procure salvar/exportar o extrato e escolha CSV.",
      "Salve o arquivo no celular e volte aqui.",
    ],
  },
  {
    id: "outros",
    nome: "Outros bancos",
    sigla: "+",
    cor: "#5F6672",
    formato: "OFX",
    passos: [
      "Itaú, Bradesco, Caixa, Santander e a maioria dos bancos exportam em OFX.",
      "No app ou internet banking, procure Extrato › Exportar e escolha OFX (às vezes aparece como “Money” ou “Quicken”).",
      "Salve o arquivo no celular e volte aqui.",
    ],
  },
];

/** Etapa "Escolher": área do arquivo + guia de cada banco. */
function EscolherArquivoBase({
  onSelecionarArquivo,
}: {
  onSelecionarArquivo: () => void;
}) {
  const colors = useThemeColors();
  const [aberto, setAberto] = useState<string | null>(null);

  return (
    <View className="gap-4">
      {/* ÁREA DO ARQUIVO */}
      <View
        style={{
          backgroundColor: colors["card-background"],
          borderColor: colors["input-border"],
        }}
        className="border-2 border-dashed rounded-2xl p-6 items-center"
      >
        <View
          style={{ backgroundColor: `${colors["active-icon"]}26` }}
          className="w-14 h-14 rounded-2xl items-center justify-center mb-3"
        >
          <Ionicons
            name="cloud-upload-outline"
            color={colors["active-icon"]}
            size={28}
          />
        </View>
        <Text
          style={{ fontSize: moderateScale(15) }}
          className="text-main-text font-Inter-Medium text-center"
        >
          Escolha o arquivo do extrato
        </Text>
        <Text
          style={{ fontSize: moderateScale(11.5) }}
          className="text-second-text text-center mt-1 mb-4"
        >
          CSV ou OFX — o banco é reconhecido sozinho.
        </Text>
        <Pressable
          onPress={onSelecionarArquivo}
          style={{ backgroundColor: colors["active-icon"] }}
          className="flex-row items-center gap-2 px-6 py-3 rounded-xl active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Selecionar arquivo de extrato"
        >
          <Ionicons name="folder-open-outline" color="#fff" size={17} />
          <Text
            style={{ fontSize: moderateScale(14) }}
            className="text-white font-Inter-SemiBold"
          >
            Selecionar arquivo
          </Text>
        </Pressable>
      </View>

      {/* GUIA POR BANCO */}
      <View>
        <Text
          style={{ fontSize: moderateScale(12) }}
          className="text-second-text font-Inter-Medium mb-1.5 ml-1"
        >
          Como baixar o extrato no seu banco
        </Text>
        <View className="bg-card-background border border-lines-divisions rounded-xl px-3.5">
          {GUIAS.map((g, i) => {
            const expandido = aberto === g.id;
            return (
              <View
                key={g.id}
                style={
                  i < GUIAS.length - 1
                    ? {
                        borderBottomWidth: 1,
                        borderColor: colors["lines-divisions"],
                      }
                    : undefined
                }
              >
                <Pressable
                  onPress={() => setAberto(expandido ? null : g.id)}
                  className="flex-row items-center gap-3 py-3 active:opacity-70"
                  accessibilityRole="button"
                  accessibilityState={{ expanded: expandido }}
                  accessibilityLabel={`${g.nome}, arquivo ${g.formato}. Ver como baixar.`}
                >
                  <View
                    style={{ backgroundColor: g.cor }}
                    className="w-8 h-8 rounded-lg items-center justify-center"
                  >
                    <Text
                      style={{ fontSize: moderateScale(11) }}
                      className="text-white font-Inter-Bold"
                    >
                      {g.sigla}
                    </Text>
                  </View>
                  <Text
                    style={{ fontSize: moderateScale(13.5) }}
                    className="text-main-text font-Inter-Medium flex-1"
                  >
                    {g.nome}
                  </Text>
                  <Text
                    style={{ fontSize: moderateScale(11) }}
                    className="text-desactived-text"
                  >
                    {g.formato}
                  </Text>
                  <Ionicons
                    name={expandido ? "chevron-up" : "chevron-down"}
                    color={colors["second-text"]}
                    size={16}
                  />
                </Pressable>
                {expandido && (
                  <View className="pb-3 pl-11 gap-1.5">
                    {g.passos.map((p, n) => (
                      <View key={n} className="flex-row gap-2">
                        <Text
                          style={{ fontSize: moderateScale(11.5) }}
                          className="text-active-icon font-Inter-SemiBold"
                        >
                          {n + 1}.
                        </Text>
                        <Text
                          style={{ fontSize: moderateScale(11.5) }}
                          className="text-second-text flex-1"
                        >
                          {p}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
        <Text
          style={{ fontSize: moderateScale(10.5) }}
          className="text-desactived-text mt-1.5 ml-1"
        >
          Os nomes dos menus mudam de banco para banco — procure por “Extrato” e
          “Exportar”.
        </Text>
      </View>

      <View className="flex-row items-center gap-2 ml-1">
        <Ionicons
          name="shield-checkmark-outline"
          color={colors["sucess-color"]}
          size={15}
        />
        <Text
          style={{ fontSize: moderateScale(11) }}
          className="text-second-text flex-1"
        >
          O arquivo é lido só no aparelho. Transações repetidas são detectadas
          antes de importar.
        </Text>
      </View>
    </View>
  );
}

export const EscolherArquivo = memo(EscolherArquivoBase);

/** Barra de 3 etapas no topo da importação (Escolher, Revisar, Pronto). */
export const EtapasImportacao = memo(function EtapasImportacao({
  etapa,
}: {
  etapa: 0 | 1 | 2;
}) {
  const colors = useThemeColors();
  const nomes = ["Escolher", "Revisar", "Pronto"];
  return (
    <View className="flex-row gap-2">
      {nomes.map((n, i) => (
        <View key={n} className="flex-1">
          <View
            style={{
              backgroundColor:
                i <= etapa ? colors["active-icon"] : colors["lines-divisions"],
            }}
            className="h-1 rounded-full"
          />
          <Text
            style={{ fontSize: moderateScale(10.5) }}
            className={
              i === etapa
                ? "text-active-icon font-Inter-Medium mt-1"
                : "text-desactived-text mt-1"
            }
          >
            {n}
          </Text>
        </View>
      ))}
    </View>
  );
});
