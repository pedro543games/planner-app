import {
  memo,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";

/* ------------------------------------------------------------------ */
/* Altura do teclado                                                   */
/* ------------------------------------------------------------------ */

/**
 * Altura atual do teclado. Dentro de um Modal com statusBarTranslucent/
 * navigationBarTranslucent o Android NÃO redimensiona a janela
 * (adjustResize não chega) e o KeyboardAvoidingView é instável — então a
 * folha empurra o próprio rodapé com este valor.
 */
function useAlturaTeclado(): number {
  const [altura, setAltura] = useState(0);
  useEffect(() => {
    const evMostrar =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const evEsconder =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s1 = Keyboard.addListener(evMostrar, (e) =>
      setAltura(e.endCoordinates.height),
    );
    const s2 = Keyboard.addListener(evEsconder, () => setAltura(0));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);
  return altura;
}

/* ------------------------------------------------------------------ */
/* Folha                                                               */
/* ------------------------------------------------------------------ */

type Props = {
  visivel: boolean;
  onFechar: () => void;
  titulo: string;
  /** Salvando/excluindo: trava fechar, arrastar e os botões. */
  ocupado?: boolean;
  /** Edição: mostra a lixeira no cabeçalho (o handler confirma antes). */
  onExcluir?: () => void;
  rotuloExcluir?: string;
  /** Botão principal, FIXO no rodapé (acima do teclado). */
  textoSalvar: string;
  onSalvar: () => void;
  salvarDesabilitado?: boolean;
  children: ReactNode;
};

// Quanto arrastar a alça para baixo para fechar.
const LIMIAR_ARRASTE = 90;

/**
 * Padrão dos formulários de criar/editar (transação, meta, compromisso,
 * lembrete, recorrência, limite, categoria): folha que sobe de baixo,
 * cabeçalho com título + lixeira (edição) + fechar, conteúdo rolável e
 * o botão Salvar SEMPRE visível no rodapé — antes ele ficava no fim de
 * um diálogo centralizado, escondido atrás do teclado.
 *
 * É um Modal do RN (como o ModalCentralizado era) para os seletores que
 * abrem por cima (calendário, categorias, contas) continuarem empilhando.
 */
function FolhaFormularioBase({
  visivel,
  onFechar,
  titulo,
  ocupado = false,
  onExcluir,
  rotuloExcluir = "Excluir",
  textoSalvar,
  onSalvar,
  salvarDesabilitado = false,
  children,
}: Props) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: alturaTela } = useWindowDimensions();
  const alturaTeclado = useAlturaTeclado();

  const [montado, setMontado] = useState(visivel);
  const progresso = useState(() => new Animated.Value(0))[0];
  const arraste = useState(() => new Animated.Value(0))[0];

  // Entrada: só começa quando o Modal JÁ está na tela (onShow). Antes o
  // timing começava no mesmo efeito do setMontado(true) — os filhos do
  // Modal ainda nem existiam, a animação nativa corria "no vazio" e a
  // folha aparecia pronta, sem subir.
  const animarEntrada = useCallback(() => {
    Animated.timing(progresso, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progresso]);

  // Se a folha foi aberta de fato (para não fechar o teclado de outra
  // tela quando uma folha que nunca abriu é montada escondida — ex.: o
  // formulário de categoria dentro do seletor, ou a pré-carga de abas).
  const abertaRef = useRef(false);
  // Modal ainda montado (fechando) quando reabre: o onShow não dispara
  // de novo, então a entrada é chamada direto.
  const montadoRef = useRef(montado);

  useEffect(() => {
    if (visivel) {
      abertaRef.current = true;
      arraste.setValue(0);
      if (montadoRef.current) {
        animarEntrada();
      } else {
        progresso.setValue(0);
        montadoRef.current = true;
        setMontado(true);
      }
    } else if (abertaRef.current) {
      abertaRef.current = false;
      Keyboard.dismiss();
      Animated.timing(progresso, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          montadoRef.current = false;
          setMontado(false);
        }
      });
    }
  }, [visivel, progresso, arraste, animarEntrada]);

  const fechar = useCallback(() => {
    if (!ocupado) onFechar();
  }, [ocupado, onFechar]);

  // O PanResponder é criado uma vez; o fechar muda com `ocupado`.
  const fecharRef = useRef(fechar);
  useEffect(() => {
    fecharRef.current = fechar;
  }, [fechar]);

  // Arrastar a ALÇA/cabeçalho para baixo fecha (só ali — sobre o
  // conteúdo o gesto é da rolagem).
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) =>
        g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_e, g) => arraste.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > LIMIAR_ARRASTE || g.vy > 1.2) fecharRef.current();
        // Volta ao lugar: ao fechar, a animação de saída assume; se o
        // fechamento foi barrado (ocupado), a folha não fica no meio.
        Animated.spring(arraste, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  );
  const translateY = Animated.add(
    progresso.interpolate({
      inputRange: [0, 1],
      outputRange: [alturaTela * 0.6, 0],
    }),
    arraste,
  );

  const podeSalvar = !salvarDesabilitado && !ocupado;
  const corPrincipal = colors["active-icon"];

  return (
    <Modal
      visible={montado}
      transparent
      animationType="none"
      onShow={animarEntrada}
      onRequestClose={fechar}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          opacity: progresso,
          backgroundColor: "rgba(0,0,0,0.6)",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={fechar}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        />
      </Animated.View>

      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          // O marginBottom do teclado (abaixo) sai desta altura: com o
          // teclado aberto a folha encolhe para caber acima dele.
          maxHeight: alturaTela * 0.92,
          transform: [{ translateY }],
        }}
      >
        <View
          style={{ marginBottom: alturaTeclado }}
          className="bg-card-background border-t border-lines-divisions rounded-t-3xl overflow-hidden flex-shrink"
        >
          {/* ALÇA + CABEÇALHO — área de arraste */}
          <View {...responder.panHandlers}>
            <View className="w-10 h-1 rounded-full bg-input-border self-center mt-2.5 mb-2" />
            <View className="flex-row items-center px-5 pb-3 pt-1 gap-4">
              <Text
                style={{ fontSize: moderateScale(17) }}
                className="text-main-text font-Inter-SemiBold flex-1"
                numberOfLines={1}
              >
                {titulo}
              </Text>
              {onExcluir && (
                <Pressable
                  onPress={onExcluir}
                  disabled={ocupado}
                  hitSlop={10}
                  className="active:opacity-60"
                  accessibilityRole="button"
                  accessibilityLabel={rotuloExcluir}
                >
                  <Ionicons
                    name="trash-outline"
                    color={
                      ocupado
                        ? colors["desactived-text"]
                        : colors["error-color"]
                    }
                    size={20}
                  />
                </Pressable>
              )}
              <Pressable
                onPress={fechar}
                disabled={ocupado}
                hitSlop={10}
                className="active:opacity-60"
                accessibilityRole="button"
                accessibilityLabel="Fechar"
              >
                <Ionicons
                  name="close"
                  color={colors["second-text"]}
                  size={22}
                />
              </Pressable>
            </View>
          </View>

          {/* CONTEÚDO — flexGrow 0: formulário curto não estica a folha */}
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>

          {/* RODAPÉ FIXO */}
          <View
            style={{
              paddingBottom: (alturaTeclado > 0 ? 0 : insets.bottom) + 12,
            }}
            className="px-5 pt-3 border-t border-lines-divisions"
          >
            <Pressable
              onPress={onSalvar}
              disabled={!podeSalvar}
              // Desabilitado: cor de destaque com alfa por STYLE (classes
              // /NN renderizam preto no NativeWind atual).
              style={{
                backgroundColor: podeSalvar
                  ? corPrincipal
                  : `${corPrincipal}55`,
              }}
              className="w-full py-3.5 rounded-xl items-center justify-center active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel={textoSalvar}
              accessibilityState={{ disabled: !podeSalvar }}
            >
              <Text
                style={{ fontSize: moderateScale(14) }}
                className="text-white font-Inter-SemiBold"
              >
                {textoSalvar}
              </Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </Modal>
  );
}

export const FolhaFormulario = memo(FolhaFormularioBase);

/* ------------------------------------------------------------------ */
/* Peças dos formulários                                               */
/* ------------------------------------------------------------------ */

/** Rótulo pequeno acima de um campo. */
export function RotuloCampo({ children }: { children: ReactNode }) {
  return (
    <Text
      style={{ fontSize: moderateScale(11) }}
      className="text-second-text mb-1.5 ml-0.5"
    >
      {children}
    </Text>
  );
}

/** Campo de texto no padrão das folhas (fundo de input, cantos 12). */
export const CampoTextoFolha = memo(function CampoTextoFolha(
  props: TextInputProps,
) {
  const colors = useThemeColors();
  const { style, ...resto } = props;
  return (
    <TextInput
      placeholderTextColor={colors["desactived-text"]}
      {...resto}
      style={[
        {
          fontSize: moderateScale(14),
          color: colors["main-text"],
          backgroundColor: colors["input-background"],
          borderColor: colors["input-border"],
        },
        style,
      ]}
      className="border rounded-xl px-3 py-3"
    />
  );
});

/**
 * Valor em destaque, grande e centralizado — o dado principal do
 * formulário. Trabalha em centavos como os campos antigos: cada dígito
 * entra pela direita ("1", "12", "123" -> R$ 0,01 / 0,12 / 1,23).
 */
export const ValorDestaque = memo(function ValorDestaque({
  rotulo,
  valor,
  onChange,
  cor,
  ajuda,
  desabilitado,
}: {
  rotulo: string;
  /** Em reais. */
  valor: number;
  onChange: (valor: number) => void;
  /** Cor do número (ex: vermelho em saída). Padrão: texto principal. */
  cor?: string;
  /** Linha pequena abaixo (ex: "já guardado R$ 2.150 · 36%"). */
  ajuda?: string;
  desabilitado?: boolean;
}) {
  const colors = useThemeColors();
  const handleChange = useCallback(
    (texto: string) => {
      const digitos = texto.replace(/[^0-9]/g, "");
      onChange(digitos ? parseInt(digitos, 10) / 100 : 0);
    },
    [onChange],
  );
  return (
    <View className="items-center py-3">
      <Text
        style={{ fontSize: moderateScale(11) }}
        className="text-second-text"
      >
        {rotulo}
      </Text>
      <TextInput
        value={valor.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}
        onChangeText={handleChange}
        keyboardType="numeric"
        editable={!desabilitado}
        selectTextOnFocus={false}
        style={{
          fontSize: moderateScale(32),
          letterSpacing: -1,
          color:
            valor > 0
              ? (cor ?? colors["main-text"])
              : colors["desactived-text"],
          textAlign: "center",
          minWidth: "60%",
          paddingVertical: 2,
        }}
        className="font-Inter-SemiBold"
        accessibilityLabel={rotulo}
      />
      {ajuda ? (
        <Text
          style={{ fontSize: moderateScale(11) }}
          className="text-second-text"
        >
          {ajuda}
        </Text>
      ) : null}
    </View>
  );
});

/**
 * Controle segmentado (Saída/Entrada, Valor fixo/Percentual...). A
 * opção ativa ganha a SUA cor de fundo; as outras ficam neutras.
 */
export function Segmentado<T extends string>({
  opcoes,
  valor,
  onChange,
  desabilitado,
}: {
  opcoes: {
    valor: T;
    rotulo: string;
    cor?: string;
    icone?: keyof typeof Ionicons.glyphMap;
  }[];
  valor: T;
  onChange: (v: T) => void;
  desabilitado?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <View
      style={{ padding: 3 }}
      className="flex-row bg-input-background border border-lines-divisions rounded-xl"
      accessibilityRole="radiogroup"
    >
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        const cor = o.cor ?? colors["active-icon"];
        return (
          <Pressable
            key={o.valor}
            onPress={() => onChange(o.valor)}
            disabled={desabilitado}
            style={ativo ? { backgroundColor: cor } : undefined}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2 rounded-lg"
            accessibilityRole="radio"
            accessibilityState={{ selected: ativo }}
            accessibilityLabel={o.rotulo}
          >
            {o.icone && (
              <Ionicons
                name={o.icone}
                size={14}
                color={ativo ? "#fff" : colors["second-text"]}
              />
            )}
            <Text
              style={{ fontSize: moderateScale(12.5) }}
              className={
                ativo
                  ? "text-white font-Inter-Medium"
                  : "text-second-text font-Inter-Medium"
              }
              numberOfLines={1}
            >
              {o.rotulo}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Caixa com as linhas tocáveis (Categoria, Conta, Data...). Os filhos
 * são LinhaCampo; o divisor entre eles vem de cada linha (`ultima`).
 */
export function GrupoLinhas({ children }: { children: ReactNode }) {
  return (
    <View className="bg-input-background border border-lines-divisions rounded-xl px-3">
      {children}
    </View>
  );
}

/**
 * Uma linha de campo: ícone colorido, rótulo, valor à direita e seta.
 * Usada pelos seletores no modo `variante="linha"`.
 */
export const LinhaCampo = memo(function LinhaCampo({
  icone,
  cor,
  rotulo,
  valor,
  valorVazio,
  esquerdaValor,
  onPress,
  desabilitado,
  ultima,
  direita,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  /** Cor do ícone (o fundo é a mesma cor com alfa). */
  cor: string;
  rotulo: string;
  /** Texto do valor; vazio/undefined mostra `valorVazio` apagado. */
  valor?: string | null;
  valorVazio?: string;
  /** Elemento antes do texto do valor (ex: selo do banco). */
  esquerdaValor?: ReactNode;
  onPress?: () => void;
  desabilitado?: boolean;
  /** Sem divisor embaixo. */
  ultima?: boolean;
  /** Substitui valor + seta (ex: chips de data). */
  direita?: ReactNode;
}) {
  const colors = useThemeColors();
  const conteudo = (
    <View
      className={`flex-row items-center gap-3 py-2.5 ${ultima ? "" : "border-b border-lines-divisions"}`}
    >
      <View
        style={{ backgroundColor: `${cor}26` }}
        className="w-8 h-8 rounded-lg items-center justify-center"
      >
        <Ionicons name={icone} color={cor} size={16} />
      </View>
      <Text
        style={{ fontSize: moderateScale(12.5) }}
        className="text-second-text"
      >
        {rotulo}
      </Text>
      {direita ?? (
        <>
          <View className="flex-1 flex-row items-center justify-end gap-2">
            {esquerdaValor}
            <Text
              style={{ fontSize: moderateScale(13.5) }}
              className={
                valor
                  ? "text-main-text font-Inter-Medium"
                  : "text-desactived-text"
              }
              numberOfLines={1}
            >
              {valor || valorVazio || "Escolher"}
            </Text>
          </View>
          {onPress && (
            <Ionicons
              name="chevron-forward"
              color={colors["second-text"]}
              size={16}
            />
          )}
        </>
      )}
    </View>
  );
  if (!onPress) return conteudo;
  return (
    <Pressable
      onPress={onPress}
      disabled={desabilitado}
      className="active:opacity-60"
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}: ${valor || valorVazio || "Escolher"}`}
    >
      {conteudo}
    </Pressable>
  );
});

/** Caixa de aviso/dica dentro da folha (cor de destaque com alfa). */
export function AvisoFolha({
  icone = "information-circle-outline",
  children,
}: {
  icone?: keyof typeof Ionicons.glyphMap;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <View
      style={{ backgroundColor: `${colors["active-icon"]}1A` }}
      className="flex-row items-start gap-2 rounded-xl p-3"
    >
      <Ionicons
        name={icone}
        color={colors["active-icon"]}
        size={15}
        style={{ marginTop: 1 }}
      />
      <Text
        style={{ fontSize: moderateScale(11.5) }}
        className="text-second-text flex-1"
      >
        {children}
      </Text>
    </View>
  );
}
