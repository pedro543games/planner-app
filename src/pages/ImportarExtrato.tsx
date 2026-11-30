import { ScrollView, Text, View, Pressable, TextInput } from "react-native";
import { Carregando } from "@/components/common/Carregando";
import { useCallback, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "@/theme/useThemeColors";
import { moderateScale } from "@/utils/scale";

import { useImportacaoCsv } from "@/hooks/useImportacaoCsv";
import { SeletorBancoManual } from "@/components/ImportacaoComp/SeletorBancoManual";
import { PreviewImportacao, BarraImportacao } from "@/components/ImportacaoComp/PreviewImportacao";
import { EscolherArquivo, EtapasImportacao } from "@/components/ImportacaoComp/EscolherArquivo";
import { ImportacaoConcluida } from "@/components/ImportacaoComp/ImportacaoConcluida";
import { CabecalhoTela } from "@/components/common/CabecalhoTela";
import { SeloConta } from "@/components/ContasComp/SeletorConta";
import { useNavegacaoAcoes } from "@/context/NavigationContext";
import { useDialogo } from "@/context/DialogoContext";
import { useContas } from "@/context/ContasContext";
import { ID_OFX_SEM_CONTA } from "@/database/parsers/OfxParser";

export function ImportarExtrato() {
  const colors = useThemeColors();
  const emptyTitleSize = moderateScale(15);
  const emptySubtitleSize = moderateScale(12);
  const buttonTextSize = moderateScale(14);

  const { goBack, navigate } = useNavegacaoAcoes();
  const { contasAtivas, obterConta, criarConta } = useContas();
  const { avisar } = useDialogo();

  const {
    estado,
    parsersDisponiveis,
    selecionarArquivo,
    selecionarBancoManualmente,
    selecionarContaDoOfx,
    trocarContaDestino,
    alternarTransacao,
    definirCategoriaNoPreview,
    definirVinculoMeta,
    removerVinculoMeta,
    confirmarImportacao,
    reiniciar,
  } = useImportacaoCsv();

  // OFX de banco fora do catálogo sem conta ainda: cria uma conta só com
  // o nome e segue para o preview com ela.
  const [nomeNovaConta, setNomeNovaConta] = useState("");
  const [criandoConta, setCriandoConta] = useState(false);
  const criarContaEImportar = useCallback(async () => {
    if (criandoConta || !nomeNovaConta.trim()) return;
    setCriandoConta(true);
    try {
      const id = await criarConta(nomeNovaConta);
      setNomeNovaConta("");
      await selecionarContaDoOfx(id);
    } catch (e) {
      await avisar({ titulo: "Não foi possível criar a conta", mensagem: e instanceof Error ? e.message : "Tente novamente." });
    } finally {
      setCriandoConta(false);
    }
  }, [criandoConta, nomeNovaConta, criarConta, selecionarContaDoOfx, avisar]);

  // Barra de etapas: escolher (até ler o arquivo), revisar (prévia e
  // salvando) e pronto.
  const etapa: 0 | 1 | 2 =
    estado.fase === "concluido"
      ? 2
      : estado.fase === "preview" || estado.fase === "salvando" || estado.fase === "verificando_duplicatas"
        ? 1
        : 0;
  const naRevisao = estado.fase === "preview";

  const carregando = (texto: string) => (
    <View
      style={{ backgroundColor: colors["card-background"], borderColor: colors["lines-divisions"] }}
      className="border rounded-xl p-8 items-center"
    >
      <Carregando tamanho="grande" />
      <Text style={{ fontSize: emptySubtitleSize, color: colors["desactived-text"] }} className="mt-3">
        {texto}
      </Text>
    </View>
  );

  return (
    <View className="flex-1">
    <ScrollView
      className="flex-1"
      showsVerticalScrollIndicator={false}
      // Na revisão, espaço para a barra fixa de "Importar" não cobrir a lista.
      contentContainerStyle={{ paddingBottom: naRevisao ? 90 : 40 }}
    >
      <View className="flex-col gap-4">
        <CabecalhoTela
          titulo={etapa === 1 ? "Revisar extrato" : etapa === 2 ? "Importação pronta" : "Importar extrato"}
          subtitulo={
            etapa === 1
              ? "Confira, ajuste o que precisar e importe."
              : etapa === 2
                ? undefined
                : "Traga as transações do seu banco em segundos."
          }
        />
        <EtapasImportacao etapa={etapa} />

        {/* ETAPA 1: escolher o arquivo (com o guia de cada banco) */}
        {estado.fase === "ocioso" && <EscolherArquivo onSelecionarArquivo={selecionarArquivo} />}

        {estado.fase === "lendo_arquivo" && carregando("Lendo arquivo...")}

        {/* CSV sem banco reconhecido: escolhe o formato (parser) */}
        {estado.fase === "banco_nao_identificado" && (
          <SeletorBancoManual
            parsers={parsersDisponiveis}
            onSelecionar={(idBanco) => selecionarBancoManualmente(idBanco, estado.conteudoCsv, estado.nomeArquivo)}
            onCancelar={reiniciar}
          />
        )}

        {/* OFX de banco fora do catálogo: escolhe a conta de destino */}
        {estado.fase === "conta_nao_identificada" && (
          <View
            style={{ backgroundColor: colors["card-background"], borderColor: colors["lines-divisions"] }}
            className="border rounded-xl p-4"
          >
            <Text style={{ fontSize: emptyTitleSize, color: colors["main-text"] }} className="font-Inter-Medium mb-1">
              Para qual conta é este extrato?
            </Text>
            <Text style={{ fontSize: emptySubtitleSize, color: colors["second-text"] }} className="mb-4">
              {estado.resultadoParse.transacoes.length} transações em {estado.nomeArquivo}. Escolha a conta ou
              informe o nome do banco para criar uma nova.
            </Text>
            <View className="gap-2">
              {contasAtivas.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => selecionarContaDoOfx(c.id)}
                  style={{ backgroundColor: colors["input-background"], borderColor: colors["input-border"] }}
                  className="flex-row items-center gap-3 border rounded-xl p-3 active:opacity-70"
                  accessibilityRole="button"
                >
                  <SeloConta sigla={c.sigla} cor={c.cor} tamanho={32} />
                  <Text style={{ fontSize: buttonTextSize, color: colors["main-text"] }} className="flex-1 font-Inter-Medium">
                    {c.nome}
                  </Text>
                  <Ionicons name="chevron-forward" color={colors["second-text"]} size={16} />
                </Pressable>
              ))}
            </View>
            <View className="flex-row items-center gap-2 mt-4">
              <TextInput
                value={nomeNovaConta}
                onChangeText={setNomeNovaConta}
                placeholder="Nome do banco (ex.: Itaú)"
                placeholderTextColor={colors["desactived-text"]}
                style={{
                  fontSize: emptySubtitleSize,
                  color: colors["main-text"],
                  backgroundColor: colors["input-background"],
                  borderColor: colors["input-border"],
                }}
                className="flex-1 border rounded-xl px-3 py-2.5"
                editable={!criandoConta}
                maxLength={40}
                returnKeyType="done"
                onSubmitEditing={criarContaEImportar}
                accessibilityLabel="Nome do banco da nova conta"
              />
              <Pressable
                onPress={criarContaEImportar}
                disabled={criandoConta || !nomeNovaConta.trim()}
                style={{ backgroundColor: colors["active-icon"], opacity: criandoConta || !nomeNovaConta.trim() ? 0.5 : 1 }}
                className="px-4 py-2.5 rounded-xl"
                accessibilityRole="button"
                accessibilityLabel="Criar conta e continuar"
              >
                <Text style={{ fontSize: emptySubtitleSize }} className="text-white font-Inter-SemiBold">
                  {criandoConta ? "Criando..." : "Criar"}
                </Text>
              </Pressable>
            </View>
            <View className="flex-row justify-end mt-4">
              <Pressable onPress={reiniciar} hitSlop={8}>
                <Text style={{ fontSize: emptySubtitleSize, color: colors["desactived-text"] }}>Cancelar</Text>
              </Pressable>
            </View>
          </View>
        )}

        {estado.fase === "verificando_duplicatas" && carregando("Verificando transações já importadas...")}

        {estado.fase === "preview" && (
          <PreviewImportacao
            transacoes={estado.transacoes}
            transacoesExcluidas={estado.transacoesExcluidas}
            vinculosPendentes={estado.vinculosPendentes}
            linhasComErro={estado.linhasComErro}
            nomeBanco={nomeFormato(estado.parserId, parsersDisponiveis)}
            nomeArquivo={estado.nomeArquivo}
            contaDestinoId={estado.bancoId}
            onTrocarContaDestino={trocarContaDestino}
            onToggleTransacao={alternarTransacao}
            onDefinirCategoria={definirCategoriaNoPreview}
            onDefinirVinculoMeta={definirVinculoMeta}
            onRemoverVinculoMeta={removerVinculoMeta}
          />
        )}

        {estado.fase === "salvando" && carregando("Salvando transações...")}

        {estado.fase === "concluido" && (
          <ImportacaoConcluida
            totalImportado={estado.totalImportado}
            totalSemCategoria={estado.totalSemCategoria}
            totalVinculadasMeta={estado.totalVinculadasMeta}
            totalDuplicadasIgnoradas={estado.totalDuplicadasIgnoradas}
            onRevisarSemCategoria={() => navigate("transations", { transacoesSemCategoria: true })}
            onVerTransacoes={() => navigate("transations")}
            onVoltarInicio={goBack}
            onImportarOutro={reiniciar}
          />
        )}

        {estado.fase === "erro" && (
          <View
            style={{ backgroundColor: colors["card-background"], borderColor: `${colors["error-color"]}4D` }}
            className="border rounded-xl p-6 items-center"
          >
            <Ionicons name="alert-circle-outline" color={colors["error-color"]} size={32} />
            <Text style={{ fontSize: emptyTitleSize, color: colors["main-text"] }} className="font-Inter-Medium mt-3 mb-1 text-center">
              Não foi possível importar
            </Text>
            <Text style={{ fontSize: emptySubtitleSize, color: colors["desactived-text"] }} className="text-center mb-5">
              {estado.mensagem}
            </Text>
            <Pressable
              onPress={reiniciar}
              style={{ backgroundColor: colors["active-icon"] }}
              className="px-6 py-3 rounded-xl active:opacity-80"
              accessibilityRole="button"
              accessibilityLabel="Tentar novamente"
            >
              <Text style={{ fontSize: buttonTextSize }} className="text-white font-Inter-SemiBold">
                Tentar novamente
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </ScrollView>

      {naRevisao && (
        <BarraImportacao
          totalSelecionadas={estado.transacoes.length - estado.transacoesExcluidas.size}
          onConfirmar={confirmarImportacao}
          onCancelar={reiniciar}
        />
      )}
    </View>
  );

  /** Nome exibido no topo do preview: o banco do CSV ou "Arquivo OFX (<conta>)". */
  function nomeFormato(parserId: string, parsers: { idBanco: string; nomeBanco: string }[]): string {
    if (parserId === ID_OFX_SEM_CONTA) return "Arquivo OFX";
    return parsers.find((p) => p.idBanco === parserId)?.nomeBanco ?? obterConta(parserId)?.nome ?? "Banco";
  }
}
