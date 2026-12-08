"use strict";

/**
 * Utilitários de data no formato AAAA-MM-DD. Datas nesse formato podem ser
 * comparadas como texto (a ordem alfabética coincide com a cronológica), então a
 * validação aqui só precisa garantir formato e existência real da data.
 */

/**
 * Informa se o ano é bissexto (regra gregoriana).
 * @param {number} ano - ano com 4 dígitos.
 * @returns {boolean} true se bissexto.
 */
function anoBissexto(ano) {
  return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
}

/**
 * Quantidade de dias de um mês.
 * @param {number} ano - ano.
 * @param {number} mes - mês de 1 a 12.
 * @returns {number} 28, 29, 30 ou 31.
 */
function diasNoMes(ano, mes) {
  if (mes === 2) return anoBissexto(ano) ? 29 : 28;
  if (mes === 4 || mes === 6 || mes === 9 || mes === 11) return 30;
  return 31;
}

/**
 * Valida se o texto é uma data real no formato AAAA-MM-DD (ex.: rejeita
 * "2025-3-1", "01/03/2025", "2025-02-30" e "2025-13-01").
 * @param {string} texto - texto a validar.
 * @returns {boolean} true se for uma data válida.
 */
function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const ano = Number(texto.slice(0, 4));
  const mes = Number(texto.slice(5, 7));
  const dia = Number(texto.slice(8, 10));
  if (mes < 1 || mes > 12) return false;
  return dia >= 1 && dia <= diasNoMes(ano, mes);
}

module.exports = { dataValida, diasNoMes, anoBissexto };
