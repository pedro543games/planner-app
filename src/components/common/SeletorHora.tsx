import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import { ComponentRef, memo, useCallback, useRef, useState } from "react";
import { FolhaSelecao } from "@/components/common/FolhaSelecao";
import { LinhaCampo } from "@/components/common/FolhaFormulario";

type Props = {
  label: string;
  /** "HH:MM" (24h) ou null quando ainda não definido. */
  valor: string | null;
  onChange: (horaHHMM: string) => void;
  disabled?: boolean;
  /** "linha": gatilho no formato LinhaCampo (folhas de formulário). */
  variante?: "campo" | "linha";
  /** Sem divisor embaixo (última linha do GrupoLinhas). */
  ultima?: boolean;
};

// Altura fixa de cada item da coluna — usada para calcular o scroll
// inicial que deixa o valor atual visível (centralizado) ao abrir.
const ALTURA_ITEM = 44;
const ITENS_VISIVEIS = 5;

const HORAS = Array.from({ length: 24 }, (_, i) => i);
// Granularidade de 1 minuto: um lembrete salvo às 14:37 precisa abrir
// mostrando 14:37, não arredondado para 14:35.
const MINUTOS = Array.from({ length: 60 }, (_, i) => i);

// Horários mais usados em lembretes — um toque escolhe e fecha.
const ATALHOS_HORA = ["08:00", "12:00", "18:00", "20:00"];

const doisDigitos = (n: number) => String(n).padStart(2, "0");

function horaParaPartes(horaHHMM: string | null): { h: number; m: number } {
  if (horaHHMM) {
    const [h, m] = horaHHMM.split(":").map(Number);
    return { h, m };
  }
  const agora = new Date();
  return { h: agora.getHours(), m: agora.getMinutes() };
}

function horaAgora(): string {
  const agora = new Date();
  return `${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}`;
}

/**
 * Um número da coluna. Memorizado e sem className (mesmo motivo das
 * células do calendário: são 84 itens e o NativeWind processa cada
 * className em tempo de execução) — ao trocar a seleção, só os dois
 * itens que mudam de estado re-renderizam.
 */
const ItemNumero = memo(function ItemNumero({
  valor,
  ativo,
  corDestaque,
  corTexto,
  tamanhoFonte,
  rotuloAcessivel,
  onSelecionar,
}: {
  valor: number;
  ativo: boolean;
  corDestaque: string;
  corTexto: string;
  tamanhoFonte: number;
  rotuloAcessivel: string;
  onSelecionar: (v: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onSelecionar(valor)}
      style={[
        estilos.item,
        ativo ? { backgroundColor: `${corDestaque}22` } : null,
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={`${valor} ${rotuloAcessivel}`}
    >
      <Text
        style={{
          fontSize: tamanhoFonte,
          color: ativo ? corDestaque : corTexto,
          fontFamily: ativo ? "Inter-SemiBold" : "Inter-Regular",
        }}
      >
        {doisDigitos(valor)}
      </Text>
    </Pressable>
  );
});

type ColunaProps = {
  valores: number[];
  selecionado: number;
  onSelecionar: (v: number) => void;
  rotuloAcessivel: string;
};

/** Coluna rolável de números; toque seleciona. Rola até o valor atual ao montar. */
const ColunaNumeros = memo(function ColunaNumeros({
  valores,
  selecionado,
  onSelecionar,
  rotuloAcessivel,
}: ColunaProps) {
  const colors = useThemeColors();
  const numeroSize = moderateScale(18);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  // Só posiciona uma vez por montagem — depois disso o usuário controla o scroll.
  const posicionado = useRef(false);

  const handleLayout = useCallback(() => {
    if (posicionado.current) return;
    posicionado.current = true;
    const indice = valores.indexOf(selecionado);
    const y = Math.max(
      0,
      (indice - Math.floor(ITENS_VISIVEIS / 2)) * ALTURA_ITEM,
    );
    ref.current?.scrollTo({ y, animated: false });
  }, [valores, selecionado]);

  return (
    <ScrollView
      ref={ref}
      onLayout={handleLayout}
      // Está dentro do ScrollView da folha — sem isto o Android entrega
      // o gesto vertical só para o pai.
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      style={{
        height: ALTURA_ITEM * ITENS_VISIVEIS,
        backgroundColor: colors["input-background"],
        borderColor: colors["input-border"],
      }}
      className="flex-1 border rounded-xl"
    >
      {valores.map((v) => (
        <ItemNumero
          key={v}
          valor={v}
          ativo={v === selecionado}
          corDestaque={colors["active-icon"]}
          corTexto={colors["main-text"]}
          tamanhoFonte={numeroSize}
          rotuloAcessivel={rotuloAcessivel}
          onSelecionar={onSelecionar}
        />
      ))}
    </ScrollView>
  );
});

const estilos = StyleSheet.create({
  item: { height: ALTURA_ITEM, alignItems: "center", justifyContent: "center" },
});

/**
 * Campo de hora com seletor próprio do app (substitui o relógio
 * nativo do Android). Abre numa FolhaSelecao — o mesmo modelo do
 * calendário: hora escolhida em destaque no topo (muda enquanto se
 * mexe nas colunas), atalhos que escolhem e fecham num toque, e as duas
 * colunas (horas 00-23, minutos 00-59) aplicadas em "Usar HH:MM".
 */
function SeletorHoraBase({
  label,
  valor,
  onChange,
  disabled,
  variante = "campo",
  ultima,
}: Props) {
  const colors = useThemeColors();
  const labelSize = moderateScale(11);
  const valueSize = moderateScale(14);
  const botaoSize = moderateScale(14);

  const [aberto, setAberto] = useState(false);
  const [hora, setHora] = useState(0);
  const [minuto, setMinuto] = useState(0);

  const handleAbrir = useCallback(() => {
    const { h, m } = horaParaPartes(valor);
    setHora(h);
    setMinuto(m);
    setAberto(true);
  }, [valor]);

  const handleFechar = useCallback(() => setAberto(false), []);

  const handleConfirmar = useCallback(() => {
    onChange(`${doisDigitos(hora)}:${doisDigitos(minuto)}`);
    setAberto(false);
  }, [hora, minuto, onChange]);

  const handleAtalho = useCallback(
    (horaHHMM: string) => {
      onChange(horaHHMM);
      setAberto(false);
    },
    [onChange],
  );

  const horaMontada = `${doisDigitos(hora)}:${doisDigitos(minuto)}`;
  const atalhos = [
    { rotulo: "Agora", hora: horaAgora() },
    ...ATALHOS_HORA.map((h) => ({ rotulo: h, hora: h })),
  ];

  return (
    <View>
      {variante === "linha" ? (
        <LinhaCampo
          icone="time-outline"
          cor="#F59E0B"
          rotulo={label}
          valor={valor}
          valorVazio="Escolher"
          onPress={handleAbrir}
          desabilitado={disabled}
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
          <Pressable
            onPress={handleAbrir}
            disabled={disabled}
            className="bg-input-background border border-input-border rounded-xl px-3 py-3 flex-row items-center justify-between active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${valor ?? "não definida"}`}
          >
            <Text
              style={{ fontSize: valueSize }}
              className={valor ? "text-main-text" : "text-desactived-text"}
            >
              {valor ?? "Selecionar hora"}
            </Text>
            <Ionicons
              name="time-outline"
              color={colors["active-icon"]}
              size={18}
            />
          </Pressable>
        </>
      )}

      <FolhaSelecao
        visivel={aberto}
        onFechar={handleFechar}
        rotulo={label}
        titulo={horaMontada}
      >
        <View className="px-2">
          {/* ATALHOS — escolhem e fecham */}
          <View className="flex-row flex-wrap gap-1.5 mb-3">
            {atalhos.map((a) => {
              const ativo = a.hora === valor;
              return (
                <Pressable
                  key={a.rotulo}
                  onPress={() => handleAtalho(a.hora)}
                  style={
                    ativo
                      ? {
                          borderColor: colors["active-icon"],
                          backgroundColor: `${colors["active-icon"]}26`,
                        }
                      : { borderColor: colors["lines-divisions"] }
                  }
                  className="border rounded-full px-3 py-1.5 active:opacity-70"
                  accessibilityRole="button"
                  accessibilityLabel={
                    a.rotulo === "Agora" ? `Agora, ${a.hora}` : a.rotulo
                  }
                >
                  <Text
                    style={{ fontSize: moderateScale(12) }}
                    className={
                      ativo
                        ? "text-active-icon font-Inter-Medium"
                        : "text-second-text"
                    }
                  >
                    {a.rotulo}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Colunas só montam com a folha aberta, então o scroll inicial
              sempre parte do valor que acabou de ser carregado. */}
          {aberto && (
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text
                  style={{ fontSize: labelSize }}
                  className="text-desactived-text text-center mb-1"
                >
                  Hora
                </Text>
                <ColunaNumeros
                  valores={HORAS}
                  selecionado={hora}
                  onSelecionar={setHora}
                  rotuloAcessivel="horas"
                />
              </View>
              <View className="flex-1">
                <Text
                  style={{ fontSize: labelSize }}
                  className="text-desactived-text text-center mb-1"
                >
                  Minuto
                </Text>
                <ColunaNumeros
                  valores={MINUTOS}
                  selecionado={minuto}
                  onSelecionar={setMinuto}
                  rotuloAcessivel="minutos"
                />
              </View>
            </View>
          )}

          <Pressable
            onPress={handleConfirmar}
            style={{ backgroundColor: colors["active-icon"] }}
            className="w-full py-3.5 rounded-xl items-center mt-4 active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel={`Usar ${horaMontada}`}
          >
            <Text
              style={{ fontSize: botaoSize }}
              className="text-white font-Inter-SemiBold"
            >
              Usar {horaMontada}
            </Text>
          </Pressable>
        </View>
      </FolhaSelecao>
    </View>
  );
}

export const SeletorHora = memo(SeletorHoraBase);
