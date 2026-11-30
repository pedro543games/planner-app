import { memo, useMemo, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { moderateScale } from "@/utils/scale";
import { useThemeColors } from "@/theme/useThemeColors";
import { LinhaCampo } from "@/components/common/FolhaFormulario";
import { FolhaSelecao, ItemSelecao } from "@/components/common/FolhaSelecao";
import { useContas } from "@/context/ContasContext";
import { ContaComSaldo, TipoConta } from "@/database/contasQueries";

type Props = {
  label: string;
  contaId: string | null;
  onSelecionar: (conta: ContaComSaldo) => void;
  placeholder?: string;
  // Esconde uma conta da lista (ex: a origem, no seletor de destino).
  excluirId?: string | null;
  // Restringe a um tipo (ex: só cartões no "pagar fatura").
  somenteTipo?: TipoConta;
  desabilitado?: boolean;
  /** "linha": gatilho no formato LinhaCampo (folhas de formulário). */
  variante?: "campo" | "linha";
  /** Sem divisor embaixo (última linha do GrupoLinhas). */
  ultima?: boolean;
};

/** Selo colorido com a sigla da conta — o mesmo visual dos chips de banco. */
export function SeloConta({
  sigla,
  cor,
  tamanho = 24,
}: {
  sigla: string;
  cor: string;
  tamanho?: number;
}) {
  return (
    <View
      style={{
        backgroundColor: cor,
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho * 0.28,
      }}
      className="items-center justify-center flex-shrink-0"
    >
      <Text
        style={{ fontSize: tamanho * 0.4 }}
        className="text-white font-Inter-Bold"
      >
        {sigla}
      </Text>
    </View>
  );
}

/**
 * Escolha de conta entre as ativas (bancos do catálogo + contas criadas
 * no import de OFX), numa FolhaSelecao — antes um dropdown preso ao
 * campo, que ficava cortado quando o campo estava no fim da tela. Substitui a lista fixa BANCOS_SUPORTADOS nos
 * formulários. Contas tipo cartão só existem em bancos da versão de
 * teste (a criação foi removida), mas seguem identificadas aqui.
 */
function SeletorContaBase({
  label,
  contaId,
  onSelecionar,
  placeholder = "Selecione a conta",
  excluirId,
  somenteTipo,
  desabilitado,
  variante = "campo",
  ultima,
}: Props) {
  const colors = useThemeColors();
  const { contasAtivas, obterConta } = useContas();
  const labelSize = moderateScale(11);
  const textoSize = moderateScale(14);

  const opcoes = useMemo(
    () =>
      contasAtivas.filter(
        (c) => c.id !== excluirId && (!somenteTipo || c.tipo === somenteTipo),
      ),
    [contasAtivas, excluirId, somenteTipo],
  );
  const selecionada = contaId ? obterConta(contaId) : undefined;

  const linha = variante === "linha";
  const [aberto, setAberto] = useState(false);
  const abrir = () => setAberto(true);
  const fechar = () => setAberto(false);

  return (
    <View>
      {!linha && (
        <Text
          style={{ fontSize: labelSize, color: colors["second-text"] }}
          className="mb-1.5"
        >
          {label}
        </Text>
      )}
      {linha ? (
        <LinhaCampo
          icone="wallet-outline"
          cor={colors["active-icon"]}
          rotulo={label}
          valor={selecionada?.nome}
          valorVazio={placeholder}
          esquerdaValor={
            selecionada ? (
              <SeloConta
                sigla={selecionada.sigla}
                cor={selecionada.cor}
                tamanho={20}
              />
            ) : undefined
          }
          onPress={abrir}
          desabilitado={desabilitado}
          ultima={ultima}
        />
      ) : (
        <Pressable
          onPress={abrir}
          disabled={desabilitado}
          style={{
            backgroundColor: colors["input-background"],
            borderColor: aberto
              ? colors["active-icon"]
              : colors["input-border"],
          }}
          className="border rounded-xl px-3 py-3 flex-row items-center gap-2"
          accessibilityRole="button"
          accessibilityLabel={`${label}. ${selecionada ? selecionada.nome : "Nenhuma selecionada"}`}
        >
          {selecionada ? (
            <>
              <SeloConta sigla={selecionada.sigla} cor={selecionada.cor} />
              <Text
                style={{ fontSize: textoSize, color: colors["main-text"] }}
                className="font-Inter-Medium flex-1"
                numberOfLines={1}
              >
                {selecionada.nome}
              </Text>
            </>
          ) : (
            <Text
              style={{
                fontSize: textoSize,
                color: colors["desactived-text"],
              }}
              className="flex-1"
            >
              {placeholder}
            </Text>
          )}
          <Ionicons
            name="chevron-down"
            color={aberto ? colors["active-icon"] : colors["second-text"]}
            size={16}
          />
        </Pressable>
      )}

      <FolhaSelecao
        visivel={aberto}
        onFechar={fechar}
        titulo={label === "Conta" ? "Escolher conta" : label}
      >
        {opcoes.length === 0 && (
          <Text
            style={{ fontSize: textoSize, color: colors["second-text"] }}
            className="px-3 py-3"
          >
            Nenhuma conta disponível.
          </Text>
        )}
        {opcoes.map((c) => (
          <ItemSelecao
            key={c.id}
            esquerda={<SeloConta sigla={c.sigla} cor={c.cor} tamanho={36} />}
            titulo={c.nome}
            detalhe={c.tipo === "cartao" ? "Cartão de crédito" : undefined}
            selecionado={c.id === contaId}
            onPress={() => {
              onSelecionar(c);
              fechar();
            }}
          />
        ))}
      </FolhaSelecao>
    </View>
  );
}

export const SeletorConta = memo(SeletorContaBase);
