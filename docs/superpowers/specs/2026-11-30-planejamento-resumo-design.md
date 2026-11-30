# Resumo do Planejamento — redesenho

Aprovado por Pedro em 2026-11-30 (mockup de 5 blocos no chat).

## Por quê
O Resumo não respondia "como está meu mês e quanto ainda posso gastar".
Tinha 3 períodos diferentes na mesma tela (filtros só na Distribuição,
seletor próprio na Visão geral, resto fixo no mês atual), repetia o donut
da Home e separava compromissos e lembretes em duas listas.

## O que é
Ordem dos blocos, um mês só para a aba inteira:

1. **Este mês** — seletor de mês (vale para os blocos 1, 2 e 5).
   Destaque: "Livre para gastar" = saldo projetado (receitas − despesas
   lançadas − compromissos não pagos do mês; mesma conta da antiga Visão
   geral). Barra: quanto da receita já está comprometida
   ((despesas + a pagar) / receitas). Linha: dias restantes / mês
   encerrado / mês futuro. Três mini-blocos: Receitas, Despesas, A pagar.
2. **Alertas** — só aparece com algo errado: categorias acima do limite
   (→ aba Orçamento) e compromissos vencidos não pagos (→ Agenda).
3. **Próximos 30 dias** — compromissos pendentes (inclui vencidos) e
   lembretes de hoje até +30 dias, numa lista só agrupada em "Atrasados",
   "Esta semana", "Depois"; até 6 itens. Mantém as ações de antes:
   tocar no círculo = pagar (vincular transação) / desfazer; segurar =
   editar. "+" pergunta Compromisso ou Lembrete. Link "Agenda".
   Pagos do mês corrente ficam num grupo "Pagos" no fim (riscados), se
   sobrar espaço; tocar no círculo deles confirma e desfaz o pagamento
   (único lugar do app com essa ação — a Agenda não tem).
4. **Metas** — metas em andamento (mesma ordenação de antes), cards
   lado a lado com rolagem horizontal; segurar edita; "Ver todas" → aba
   Metas; vazio = convite para criar.
5. **Categorias vs limite** — categorias com limite no mês, gasto
   realizado vs limite, ordenadas pela % (top 5), cor normal/atenção
   (≥ 80%)/estourou. "Orçamento" → aba Orçamento. Sem limites = convite.

## Fora
Barra de filtros (banco/categoria/período), donut "Distribuição do
orçamento", seletor de período personalizado no Resumo. A análise por
filtros continua na Início e em Transações.

## Decisões do construtor
- Mês do Resumo é estado LOCAL; não usa `definirMesExibido` do contexto
  de limites (isso moveria o mês da aba Orçamento). Limites do mês vêm de
  `listarLimitesCategoria`, recarregados quando o contexto de limites ou
  `versaoDados` mudam.
- Sem `SecaoSobDemanda`: o Resumo cabe em ~1,5 tela e já é pré-carregado
  escondido; o ganho seria nulo. A entrada fica a cargo do fade da aba e
  das barras animadas.
- Componentes antigos (VisaoGeralMes, OrcamentoMensal,
  DistribuicaoOrcamento, MetasFinanceiras, ProximosCompromissos,
  ProximosLembretes) deixam de ser usados pelo Resumo; não são apagados
  nesta etapa (alguns têm trabalho não commitado do Pedro).
- Cores com transparência por estilo (hex + alfa) ou tokens `-NN`, nunca
  modificador `/NN` (fica preto no NativeWind rc).

## Arquivos
`src/components/PlanejamentoComp/resumo/`: `ResumoPlanejamento.tsx`
(mês + dados de categorias), `CardEsteMes.tsx`, `AlertasResumo.tsx`,
`ProximosDias.tsx`, `MetasResumo.tsx`, `CategoriasLimite.tsx`.
`src/pages/Planejamento.tsx` passa a renderizar `<ResumoPlanejamento>`.
