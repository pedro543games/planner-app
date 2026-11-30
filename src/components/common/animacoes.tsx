import {
  createContext,
  memo,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleProp,
  Text,
  TextStyle,
  useWindowDimensions,
  View,
} from "react-native";

/**
 * Peças de animação reutilizáveis do app (Home primeiro, demais telas
 * depois). Tudo com o `Animated` do RN — native driver quando a
 * propriedade permite (opacity/transform); gráficos SVG e larguras
 * animam no JS, mas são curtos.
 */

// ---------------------------------------------------------------------
// EntradaAnimada: fade + sobe alguns px ao montar.
// ---------------------------------------------------------------------

type EntradaAnimadaProps = {
  /** Espera antes de começar (ms) — para entradas em sequência. */
  atraso?: number;
  /** Quanto o conteúdo sobe ao entrar (px). */
  deslocamento?: number;
  children: ReactNode;
};

function EntradaAnimadaBase({ atraso = 0, deslocamento = 14, children }: EntradaAnimadaProps) {
  const progresso = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    const animacao = Animated.timing(progresso, {
      toValue: 1,
      duration: 450,
      delay: atraso,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animacao.start();
    return () => animacao.stop();
  }, [progresso, atraso]);

  const translateY = progresso.interpolate({ inputRange: [0, 1], outputRange: [deslocamento, 0] });

  return <Animated.View style={{ opacity: progresso, transform: [{ translateY }] }}>{children}</Animated.View>;
}

export const EntradaAnimada = memo(EntradaAnimadaBase);

// ---------------------------------------------------------------------
// ValorAnimado: número que "conta" até o valor.
// ---------------------------------------------------------------------

type ValorAnimadoProps = {
  valor: number;
  formatar: (valor: number) => string;
  /** Saldo oculto: mostra a máscara e não anima (nunca expõe dígitos). */
  mascarado?: boolean;
  textoMascarado?: string;
  duracao?: number;
  style?: StyleProp<TextStyle>;
  className?: string;
  numberOfLines?: number;
};

function ValorAnimadoBase({
  valor,
  formatar,
  mascarado = false,
  textoMascarado = "R$ ••••••",
  duracao = 900,
  style,
  className,
  numberOfLines,
}: ValorAnimadoProps) {
  // Começa em 0 na primeira vez; depois conta a partir do último valor
  // exibido (ex.: saldo muda após salvar uma transação).
  const [exibido, setExibido] = useState(0);
  const exibidoRef = useRef(0);

  useEffect(() => {
    if (mascarado) return;
    const inicio = exibidoRef.current;
    if (inicio === valor) return;
    const t0 = Date.now();
    let quadro = 0;
    const passo = () => {
      const p = Math.min(1, (Date.now() - t0) / duracao);
      const suavizado = 1 - Math.pow(1 - p, 3);
      const atual = inicio + (valor - inicio) * suavizado;
      exibidoRef.current = atual;
      setExibido(atual);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, mascarado, duracao]);

  return (
    <Text style={style} className={className} numberOfLines={numberOfLines}>
      {mascarado ? textoMascarado : formatar(exibido)}
    </Text>
  );
}

export const ValorAnimado = memo(ValorAnimadoBase);

// ---------------------------------------------------------------------
// useProgressoEntrada: 0→1 para gráficos, reinicia quando `chave` muda.
// ---------------------------------------------------------------------

export function useProgressoEntrada(chave: unknown, duracao = 700, atraso = 0): Animated.Value {
  const progresso = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    progresso.setValue(0);
    const animacao = Animated.timing(progresso, {
      toValue: 1,
      duration: duracao,
      delay: atraso,
      easing: Easing.out(Easing.cubic),
      // Usado em props de SVG e larguras — não suportadas pelo native driver.
      useNativeDriver: false,
    });
    animacao.start();
    return () => animacao.stop();
  }, [chave, progresso, duracao, atraso]);

  return progresso;
}

// ---------------------------------------------------------------------
// Carregamento sob demanda: só monta o que a rolagem alcançou.
// ---------------------------------------------------------------------

type EstadoRolagem = {
  /** Até onde (em px do conteúdo) a tela já foi vista, incluindo a janela. */
  alcance: number;
};

const RolagemVisivelContext = createContext<EstadoRolagem | null>(null);
const RolagemHandlersContext = createContext<{
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onLayout: (e: LayoutChangeEvent) => void;
} | null>(null);

/**
 * Envolve uma tela com ScrollView. A ScrollView liga `onScroll` e
 * `onLayout` de `useRolagemVisivel()`; seções dentro dela usam
 * `SecaoSobDemanda` para só montar quando chegarem perto da área visível.
 *
 * Guarda só o MAIOR ponto já alcançado: rolar de volta para cima não
 * desmonta nada, e o contexto só muda quando a rolagem avança.
 */
export function RolagemVisivelProvider({ children }: { children: ReactNode }) {
  const { height: alturaJanela } = useWindowDimensions();
  const [alcance, setAlcance] = useState(alturaJanela);
  const alcanceRef = useRef(alturaJanela);

  const avancar = useCallback((novo: number) => {
    // Avança em degraus de 50px para não re-renderizar a cada pixel.
    if (novo > alcanceRef.current + 50) {
      alcanceRef.current = novo;
      setAlcance(novo);
    }
  }, []);

  const handlers = useMemo(
    () => ({
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, layoutMeasurement } = e.nativeEvent;
        avancar(contentOffset.y + layoutMeasurement.height);
      },
      onLayout: (e: LayoutChangeEvent) => avancar(e.nativeEvent.layout.height),
    }),
    [avancar]
  );

  const estado = useMemo(() => ({ alcance }), [alcance]);

  return (
    <RolagemHandlersContext.Provider value={handlers}>
      <RolagemVisivelContext.Provider value={estado}>{children}</RolagemVisivelContext.Provider>
    </RolagemHandlersContext.Provider>
  );
}

export function useRolagemVisivel() {
  const handlers = useContext(RolagemHandlersContext);
  if (!handlers) throw new Error("useRolagemVisivel precisa estar dentro de RolagemVisivelProvider");
  return handlers;
}

type SecaoSobDemandaProps = {
  /** Altura reservada enquanto não monta (evita a rolagem "pular"). */
  alturaEstimada: number;
  /** Quanto antes de entrar na tela a seção já monta (px). Padrão: 1 tela. */
  margem?: number;
  children: ReactNode;
};

function SecaoSobDemandaBase({ alturaEstimada, margem, children }: SecaoSobDemandaProps) {
  const rolagem = useContext(RolagemVisivelContext);
  const { height: alturaJanela } = useWindowDimensions();
  const [y, setY] = useState<number | null>(null);
  const [montada, setMontada] = useState(rolagem === null);

  // `y` vem do onLayout (relativo ao pai). Os cartões da Home ficam
  // direto no container de conteúdo, então isso é a posição na rolagem.
  if (!montada && rolagem && y !== null && rolagem.alcance + (margem ?? alturaJanela) >= y) {
    setMontada(true);
  }

  if (montada) return <>{children}</>;

  return <View style={{ height: alturaEstimada }} onLayout={(e) => setY(e.nativeEvent.layout.y)} />;
}

export const SecaoSobDemanda = memo(SecaoSobDemandaBase);
