import {
  ComponentRef,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { usePerfil } from "@/context/PerfilContext";

/** Como a pessoa escolheu começar — o app faz isso logo depois. */
export type EscolhaInicio = "importar" | "lancar" | "exemplo";

type Props = {
  onConcluir: (escolha: EscolhaInicio) => void;
  /**
   * Só para a ferramenta de desenvolvimento ("Ver passos iniciais"):
   * não grava o nome no perfil.
   */
  simulacao?: boolean;
};

const OPCOES: {
  valor: EscolhaInicio;
  titulo: string;
  descricao: string;
  icone: keyof typeof Ionicons.glyphMap;
  cor: string;
}[] = [
  {
    valor: "importar",
    titulo: "Importar extrato do banco",
    descricao: "Mais rápido: as transações já chegam categorizadas",
    icone: "document-attach-outline",
    cor: "#10B981",
  },
  {
    valor: "lancar",
    titulo: "Lançar na mão",
    descricao: "Comece pelo que você gastou hoje",
    icone: "create-outline",
    cor: "#7C3AED",
  },
  {
    valor: "exemplo",
    titulo: "Só olhar primeiro",
    descricao: "Abre o app com dados de exemplo — dá para apagar com um toque",
    icone: "eye-outline",
    cor: "#378ADD",
  },
];

const PRONTO: { icone: keyof typeof Ionicons.glyphMap; texto: string }[] = [
  {
    icone: "add-circle-outline",
    texto:
      "O botão + no meio da barra registra qualquer coisa, de qualquer tela.",
  },
  {
    icone: "checkbox-outline",
    texto: "Na Início, os “Primeiros passos” mostram o que fazer em seguida.",
  },
  {
    icone: "school-outline",
    texto: "Quer o tour completo? Perfil › Rever apresentação.",
  },
];

const TOTAL_PASSOS = 3;

/**
 * Passos iniciais da PRIMEIRA abertura: 3 telas curtas (nome → como
 * quer começar → pronto). Antes eram 7 slides explicando o app inteiro
 * antes de a pessoa usar qualquer coisa; agora o app ensina usando (o
 * cartão "Primeiros passos" na Início). O tour completo continua em
 * Perfil › Rever apresentação (OnboardingFluxo, modo "revisao").
 */
function PassosIniciaisBase({ onConcluir, simulacao }: Props) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { atualizarPerfil } = usePerfil();

  const [passo, setPasso] = useState(0);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [escolha, setEscolha] = useState<EscolhaInicio>("importar");
  const [salvando, setSalvando] = useState(false);
  // Último passo: um toque só (criar os exemplos leva um instante e um
  // segundo toque duplicaria tudo).
  const [concluindo, setConcluindo] = useState(false);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Troca de passo: o conteúdo novo entra com fade + leve subida.
  const entrada = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    entrada.setValue(0);
    Animated.timing(entrada, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [passo, entrada]);

  const nomeValido = nome.trim().length > 0;

  const avancarDoNome = useCallback(async () => {
    if (!nomeValido || salvando) return;
    if (simulacao) {
      setPasso(1);
      return;
    }
    setSalvando(true);
    try {
      await atualizarPerfil({ nome: nome.trim(), email: email.trim() || null });
    } catch {
      // Falhou ao salvar: segue mesmo assim — dá para completar em Perfil.
    } finally {
      setSalvando(false);
      setPasso(1);
    }
  }, [nomeValido, salvando, simulacao, atualizarPerfil, nome, email]);

  const textoBotao =
    passo === 0
      ? salvando
        ? "Salvando..."
        : "Continuar"
      : passo === 1
        ? "Continuar"
        : concluindo
          ? "Preparando..."
          : "Começar a usar";
  const botaoDesabilitado =
    (passo === 0 && (!nomeValido || salvando)) || concluindo;
  const acaoBotao =
    passo === 0
      ? () => void avancarDoNome()
      : passo === 1
        ? () => setPasso(2)
        : () => {
            if (concluindo) return;
            setConcluindo(true);
            onConcluir(escolha);
          };

  const titulo = {
    fontSize: moderateScale(24),
    letterSpacing: moderateScale(24) * -0.03,
    color: c["main-text"],
  };
  const sub = {
    fontSize: moderateScale(13),
    lineHeight: moderateScale(13) * 1.5,
    color: c["second-text"],
  };

  return (
    <View
      style={{
        flex: 1,
        paddingTop: insets.top,
        backgroundColor: c["main-background"],
      }}
    >
      {/* Topo: voltar + progresso */}
      <View className="h-12 px-5 flex-row items-center gap-4">
        <Pressable
          onPress={() => setPasso((p) => Math.max(0, p - 1))}
          disabled={passo === 0}
          hitSlop={10}
          style={{ opacity: passo === 0 ? 0 : 1 }}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={22} color={c["second-text"]} />
        </Pressable>
        <View className="flex-1 flex-row gap-1.5">
          {Array.from({ length: TOTAL_PASSOS }).map((_, i) => (
            <View
              key={i}
              style={{
                backgroundColor:
                  i <= passo ? c["active-icon"] : c["lines-divisions"],
              }}
              className="flex-1 h-1 rounded-full"
            />
          ))}
        </View>
        <View style={{ width: 22 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 28,
            paddingTop: 24,
            paddingBottom: 16,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={{
              opacity: entrada,
              transform: [
                {
                  translateY: entrada.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            }}
          >
            {passo === 0 && (
              <>
                <View
                  style={{ backgroundColor: `${c["active-icon"]}1F` }}
                  className="w-14 h-14 rounded-2xl items-center justify-center mb-5"
                >
                  <Ionicons
                    name="wallet-outline"
                    size={28}
                    color={c["active-icon"]}
                  />
                </View>
                <Text style={titulo} className="font-Inter-SemiBold mb-2">
                  Bem-vindo ao Unify
                </Text>
                <Text style={sub} className="mb-5">
                  Suas finanças de todos os bancos num lugar só. Como podemos te
                  chamar?
                </Text>

                <TextInput
                  value={nome}
                  onChangeText={setNome}
                  placeholder="Seu nome"
                  placeholderTextColor={c["desactived-text"]}
                  style={{
                    fontSize: moderateScale(15),
                    color: c["main-text"],
                    backgroundColor: c["input-background"],
                    borderColor: c["input-border"],
                  }}
                  className="border rounded-xl px-3.5 py-3.5 mb-3"
                  editable={!salvando}
                  autoFocus
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => emailRef.current?.focus()}
                  accessibilityLabel="Seu nome"
                />
                <TextInput
                  ref={emailRef}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="E-mail (opcional)"
                  placeholderTextColor={c["desactived-text"]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  style={{
                    fontSize: moderateScale(15),
                    color: c["main-text"],
                    backgroundColor: c["input-background"],
                    borderColor: c["input-border"],
                  }}
                  className="border rounded-xl px-3.5 py-3.5"
                  editable={!salvando}
                  returnKeyType="done"
                  onSubmitEditing={() => void avancarDoNome()}
                  accessibilityLabel="E-mail, opcional"
                />

                <View className="flex-row flex-wrap gap-2 mt-5">
                  {[
                    {
                      icone: "phone-portrait-outline" as const,
                      texto: "Dados só no aparelho",
                    },
                    { icone: "person-outline" as const, texto: "Sem login" },
                    {
                      icone: "cloud-offline-outline" as const,
                      texto: "Funciona offline",
                    },
                  ].map((b) => (
                    <View
                      key={b.texto}
                      style={{ borderColor: c["lines-divisions"] }}
                      className="flex-row items-center gap-1.5 border rounded-full px-2.5 py-1"
                    >
                      <Ionicons
                        name={b.icone}
                        size={12}
                        color={c["second-text"]}
                      />
                      <Text
                        style={{
                          fontSize: moderateScale(11),
                          color: c["second-text"],
                        }}
                      >
                        {b.texto}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {passo === 1 && (
              <>
                <Text style={titulo} className="font-Inter-SemiBold mb-2">
                  Como quer começar
                  {nome.trim() ? `, ${nome.trim().split(" ")[0]}` : ""}?
                </Text>
                <Text style={sub} className="mb-5">
                  Escolha um jeito — dá para fazer os outros depois.
                </Text>
                <View className="gap-2.5">
                  {OPCOES.map((o) => {
                    const ativa = o.valor === escolha;
                    return (
                      <Pressable
                        key={o.valor}
                        onPress={() => setEscolha(o.valor)}
                        style={{
                          borderColor: ativa
                            ? c["active-icon"]
                            : c["lines-divisions"],
                          backgroundColor: ativa
                            ? `${c["active-icon"]}14`
                            : c["card-background"],
                        }}
                        className="flex-row items-center gap-3 border rounded-2xl p-3.5 active:opacity-80"
                        accessibilityRole="radio"
                        accessibilityState={{ selected: ativa }}
                        accessibilityLabel={`${o.titulo}. ${o.descricao}`}
                      >
                        <View
                          style={{ backgroundColor: `${o.cor}26` }}
                          className="w-11 h-11 rounded-xl items-center justify-center"
                        >
                          <Ionicons name={o.icone} size={21} color={o.cor} />
                        </View>
                        <View className="flex-1">
                          <Text
                            style={{
                              fontSize: moderateScale(14),
                              color: c["main-text"],
                            }}
                            className="font-Inter-Medium"
                          >
                            {o.titulo}
                          </Text>
                          <Text
                            style={{
                              fontSize: moderateScale(11.5),
                              color: c["second-text"],
                            }}
                            className="mt-0.5"
                          >
                            {o.descricao}
                          </Text>
                        </View>
                        <Ionicons
                          name={ativa ? "radio-button-on" : "radio-button-off"}
                          size={20}
                          color={
                            ativa ? c["active-icon"] : c["desactived-text"]
                          }
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {passo === 2 && (
              <>
                <View
                  style={{ backgroundColor: `${c["sucess-color"]}1F` }}
                  className="w-14 h-14 rounded-2xl items-center justify-center mb-5"
                >
                  <Ionicons
                    name="checkmark-done-outline"
                    size={28}
                    color={c["sucess-color"]}
                  />
                </View>
                <Text style={titulo} className="font-Inter-SemiBold mb-2">
                  Tudo pronto
                </Text>
                <Text style={sub} className="mb-6">
                  {escolha === "importar"
                    ? "Vamos abrir a importação para você trazer seu extrato."
                    : escolha === "lancar"
                      ? "Vamos abrir o formulário para você lançar a primeira transação."
                      : "Vamos encher o app com 3 meses de exemplo. Quando quiser, apague com um toque na Início."}
                </Text>
                <View className="gap-3">
                  {PRONTO.map((d) => (
                    <View key={d.texto} className="flex-row items-start gap-3">
                      <View
                        style={{ backgroundColor: `${c["active-icon"]}1F` }}
                        className="w-8 h-8 rounded-xl items-center justify-center"
                      >
                        <Ionicons
                          name={d.icone}
                          size={16}
                          color={c["active-icon"]}
                        />
                      </View>
                      <Text
                        style={{
                          fontSize: moderateScale(13),
                          lineHeight: moderateScale(13) * 1.45,
                          color: c["main-text"],
                        }}
                        className="flex-1 pt-1"
                      >
                        {d.texto}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={{ paddingBottom: insets.bottom + 16 }} className="px-7 pt-2">
        <Pressable
          onPress={acaoBotao}
          disabled={botaoDesabilitado}
          style={{
            backgroundColor: botaoDesabilitado
              ? `${c["active-icon"]}55`
              : c["active-icon"],
          }}
          className="w-full py-4 rounded-xl items-center justify-center active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel={textoBotao}
        >
          <Text
            style={{ fontSize: moderateScale(15) }}
            className="text-white font-Inter-SemiBold"
          >
            {textoBotao}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export const PassosIniciais = memo(PassosIniciaisBase);
