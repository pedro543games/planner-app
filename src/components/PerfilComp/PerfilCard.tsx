import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";
import { Ionicons } from "@expo/vector-icons";
import { View, Text, Pressable } from "react-native";
import { Image } from "expo-image";
import { memo, useCallback, useEffect, useState } from "react";
import { usePerfil } from "@/context/PerfilContext";
import { useMetas } from "@/context/MetasContext";
import { useTransacoes } from "@/context/TransacoesContext";
import {
  obterEstatisticasUso,
  EstatisticasUso,
} from "@/database/perfilQueries";
import { lerDataBanco } from "./SecaoPerfil";
import { useDialogo } from "@/context/DialogoContext";
import {
  FolhaFormulario,
  CampoTextoFolha,
  RotuloCampo,
} from "@/components/common/FolhaFormulario";
import { escolherFotoPerfil, apagarFotoPerfil } from "@/utils/fotoPerfil";

const MESES_CURTOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/** "ago/26" — mês/ano curto para o "Usando desde". */
function mesAnoCurto(iso: string): string {
  const d = lerDataBanco(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${MESES_CURTOS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`;
}

/** Um dos 3 números rápidos sob o nome. */
function NumeroRapido({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View className="flex-1 bg-main-background rounded-lg px-2.5 py-2">
      <Text
        style={{ fontSize: moderateScale(10) }}
        className="text-second-text"
        numberOfLines={1}
      >
        {rotulo}
      </Text>
      <Text
        style={{ fontSize: moderateScale(13) }}
        className="text-main-text font-Inter-SemiBold mt-0.5"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {valor}
      </Text>
    </View>
  );
}

function PerfilCardBase() {
  const colors = useThemeColors();
  const nameSize = moderateScale(18);
  const emailSize = moderateScale(12);

  // Nome/email/foto vêm do PerfilContext (fonte única, compartilhada com
  // a Home). Métricas (saldo, gastos, meta) não ficam mais aqui — já
  // aparecem completas nas telas de Home/Planejamento.
  const { perfil, atualizarPerfil } = usePerfil();
  const { avisar } = useDialogo();
  const { metas } = useMetas();
  const { versaoDados } = useTransacoes();

  // Números rápidos: recarrega quando as transações mudam (versaoDados).
  const [estatisticas, setEstatisticas] = useState<EstatisticasUso | null>(
    null,
  );
  useEffect(() => {
    let ativo = true;
    obterEstatisticasUso()
      .then((e) => {
        if (ativo) setEstatisticas(e);
      })
      .catch((e) => console.warn("[PerfilCard] Falha ao ler estatísticas:", e));
    return () => {
      ativo = false;
    };
  }, [versaoDados]);
  const metasAtivas = metas.filter(
    (m) => m.progressoAtual < m.valorMeta,
  ).length;
  const mostrarNumeros =
    !!estatisticas && (estatisticas.transacoes > 0 || metas.length > 0);

  const [modalEdicaoAberto, setModalEdicaoAberto] = useState(false);
  const [nomeEdicao, setNomeEdicao] = useState("");
  const [emailEdicao, setEmailEdicao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [trocandoFoto, setTrocandoFoto] = useState(false);

  const handleAbrirEdicao = useCallback(() => {
    setNomeEdicao(perfil.nome);
    setEmailEdicao(perfil.email ?? "");
    setModalEdicaoAberto(true);
  }, [perfil.nome, perfil.email]);

  const handleSalvarPerfil = useCallback(async () => {
    if (!nomeEdicao.trim()) {
      await avisar({
        titulo: "Nome obrigatório",
        mensagem: "Informe um nome para continuar.",
      });
      return;
    }

    setSalvando(true);
    try {
      await atualizarPerfil({
        nome: nomeEdicao.trim(),
        email: emailEdicao.trim() || null,
      });
      setModalEdicaoAberto(false);
    } catch {
      await avisar({
        titulo: "Não foi possível salvar",
        mensagem: "Ocorreu um erro ao salvar seu perfil. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  }, [nomeEdicao, emailEdicao, atualizarPerfil, avisar]);

  const handleEscolherFoto = useCallback(async () => {
    if (trocandoFoto) return;
    setTrocandoFoto(true);
    try {
      const r = await escolherFotoPerfil(perfil.avatarUri);
      if (r.status === "ok") {
        await atualizarPerfil({ avatarUri: r.uri });
      } else if (r.status === "sem_permissao") {
        await avisar({
          titulo: "Permissão necessária",
          mensagem:
            "Para escolher uma foto, permita o acesso às fotos nas configurações do aparelho.",
        });
      } else if (r.status === "erro") {
        await avisar({
          titulo: "Não foi possível usar a imagem",
          mensagem: r.mensagem,
        });
      }
    } finally {
      setTrocandoFoto(false);
    }
  }, [trocandoFoto, perfil.avatarUri, atualizarPerfil, avisar]);

  const handleRemoverFoto = useCallback(() => {
    const uri = perfil.avatarUri;
    if (!uri) return;
    setModalEdicaoAberto(false);
    void atualizarPerfil({ avatarUri: null })
      .then(() => apagarFotoPerfil(uri))
      .catch((e) => console.warn("[PerfilCard] Falha ao remover foto:", e));
  }, [perfil.avatarUri, atualizarPerfil]);

  const nomeExibido = perfil.nome || "Toque para se cadastrar";
  const emailExibido = perfil.email ?? "Adicione um e-mail (opcional)";
  const temFoto = !!perfil.avatarUri;

  const cor = colors["active-icon"];

  return (
    <View
      // Tinta da cor de destaque por STYLE (hex + alfa): classes com /NN
      // renderizam preto no NativeWind atual.
      style={{ backgroundColor: `${cor}1A`, borderColor: `${cor}55` }}
      className="border rounded-xl p-4"
    >
      <View className="flex-row items-center gap-3.5">
        {/* AVATAR — toque troca a foto */}
        <Pressable
          onPress={handleEscolherFoto}
          className="relative active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel={
            temFoto ? "Trocar foto de perfil" : "Adicionar foto de perfil"
          }
        >
          <View
            style={{ backgroundColor: `${cor}40` }}
            className="w-16 h-16 rounded-full items-center justify-center overflow-hidden"
          >
            {temFoto ? (
              <Image
                source={{ uri: perfil.avatarUri! }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
            ) : (
              <Ionicons name="person" color={colors["active-icon"]} size={32} />
            )}
          </View>
          <View className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-active-icon items-center justify-center border-2 border-main-background">
            <Ionicons
              name={trocandoFoto ? "hourglass-outline" : "camera"}
              color="#fff"
              size={11}
            />
          </View>
        </Pressable>

        {/* NOME + EMAIL — toque abre o modal de edição */}
        <Pressable
          onPress={handleAbrirEdicao}
          className="flex-1 active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Editar nome e e-mail"
        >
          <Text
            style={{ fontSize: nameSize }}
            className={
              perfil.nome
                ? "text-main-text font-Inter-SemiBold mb-0.5"
                : "text-desactived-text font-Inter-SemiBold mb-0.5"
            }
            numberOfLines={1}
          >
            {nomeExibido}
          </Text>
          <Text
            style={{ fontSize: emailSize }}
            className="text-second-text"
            numberOfLines={1}
          >
            {emailExibido}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleAbrirEdicao}
          hitSlop={8}
          style={{ borderColor: `${cor}88` }}
          className="border rounded-full px-3 py-1.5 active:opacity-70"
          accessibilityRole="button"
          accessibilityLabel="Editar perfil"
        >
          <Text
            style={{ fontSize: moderateScale(11.5) }}
            className="text-active-icon font-Inter-Medium"
          >
            Editar
          </Text>
        </Pressable>
      </View>

      {/* NÚMEROS RÁPIDOS — só quando já há algo registrado */}
      {mostrarNumeros && estatisticas && (
        <View className="flex-row gap-2 mt-3.5">
          <NumeroRapido
            rotulo="Transações"
            valor={estatisticas.transacoes.toLocaleString("pt-BR")}
          />
          <NumeroRapido
            rotulo="Metas"
            valor={metasAtivas === 1 ? "1 ativa" : `${metasAtivas} ativas`}
          />
          <NumeroRapido
            rotulo="Usando desde"
            valor={estatisticas.desde ? mesAnoCurto(estatisticas.desde) : "—"}
          />
        </View>
      )}

      {/* EDIÇÃO — cadastro local simples, mesma folha dos outros formulários */}
      <FolhaFormulario
        visivel={modalEdicaoAberto}
        onFechar={() => setModalEdicaoAberto(false)}
        titulo="Seu perfil"
        ocupado={salvando}
        textoSalvar={salvando ? "Salvando..." : "Salvar"}
        onSalvar={handleSalvarPerfil}
      >
        <RotuloCampo>Nome</RotuloCampo>
        <CampoTextoFolha
          value={nomeEdicao}
          onChangeText={setNomeEdicao}
          placeholder="Seu nome"
          editable={!salvando}
          autoFocus
          accessibilityLabel="Nome"
        />
        <View className="mt-3">
          <RotuloCampo>E-mail (opcional)</RotuloCampo>
          <CampoTextoFolha
            value={emailEdicao}
            onChangeText={setEmailEdicao}
            placeholder="seuemail@exemplo.com"
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!salvando}
            accessibilityLabel="E-mail"
          />
        </View>

        {/* Remover foto mora aqui (antes era uma faixa fixa no card). */}
        {temFoto && (
          <Pressable
            onPress={handleRemoverFoto}
            disabled={salvando}
            hitSlop={6}
            className="mt-4 py-1.5 items-center active:opacity-60"
            accessibilityRole="button"
            accessibilityLabel="Remover foto de perfil"
          >
            <Text
              style={{ fontSize: moderateScale(12.5) }}
              className="text-error-color font-Inter-Medium"
            >
              Remover foto
            </Text>
          </Pressable>
        )}
      </FolhaFormulario>
    </View>
  );
}

export const PerfilCard = memo(PerfilCardBase);
