/**
 * Helpers de grade mensal compartilhados entre o calendário da Agenda
 * (CalendarioMensal) e o seletor de data in-app (SeletorData).
 *
 * Tudo trabalha com strings "YYYY-MM-DD" montadas a partir de
 * ano/mês/dia locais — nunca `new Date(iso)`, que interpreta a string
 * como UTC e pode cair no dia anterior em fusos negativos (Brasil).
 */

export const DIAS_SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

export const NOMES_MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export type DiaCelula = {
  dataIso: string;
  numero: number;
  dentroDoMes: boolean;
};

/** mes = 0-11 */
export function paraIso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** Monta a grade de 6 semanas (42 células) para o mês informado, incluindo os dias de preenchimento do mês anterior/seguinte. */
export function montarGrade(ano: number, mes: number): DiaCelula[] {
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
  const totalDiasNoMes = new Date(ano, mes + 1, 0).getDate();
  const totalDiasMesAnterior = new Date(ano, mes, 0).getDate();

  const celulas: DiaCelula[] = [];

  for (let i = 0; i < primeiroDiaSemana; i++) {
    const dia = totalDiasMesAnterior - primeiroDiaSemana + i + 1;
    const mesAnterior = mes === 0 ? 11 : mes - 1;
    const anoAnterior = mes === 0 ? ano - 1 : ano;
    celulas.push({ dataIso: paraIso(anoAnterior, mesAnterior, dia), numero: dia, dentroDoMes: false });
  }

  for (let dia = 1; dia <= totalDiasNoMes; dia++) {
    celulas.push({ dataIso: paraIso(ano, mes, dia), numero: dia, dentroDoMes: true });
  }

  const restante = 42 - celulas.length;
  for (let dia = 1; dia <= restante; dia++) {
    const mesSeguinte = mes === 11 ? 0 : mes + 1;
    const anoSeguinte = mes === 11 ? ano + 1 : ano;
    celulas.push({ dataIso: paraIso(anoSeguinte, mesSeguinte, dia), numero: dia, dentroDoMes: false });
  }

  return celulas;
}

/** Quebra a grade de 42 células em 6 linhas de 7. */
export function dividirEmSemanas(grade: DiaCelula[]): DiaCelula[][] {
  const resultado: DiaCelula[][] = [];
  for (let i = 0; i < grade.length; i += 7) {
    resultado.push(grade.slice(i, i + 7));
  }
  return resultado;
}
