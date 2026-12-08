"use strict";

/**
 * Ordenação por MERGE SORT (divisão e conquista).
 *
 * Estrutura/algoritmo implementado: divide o vetor ao meio, ordena cada metade
 * recursivamente e intercala (merge) as duas metades já ordenadas.
 * Propriedades: O(n log n) em TODOS os casos e ESTÁVEL (elementos "iguais"
 * mantêm a ordem relativa original). Não usa Array.prototype.sort.
 */
class OrdenadorMergeSort {
  /**
   * Ordena uma cópia do vetor (o original não é modificado).
   * Complexidade: O(n log n) tempo, O(n) espaço auxiliar.
   *
   * @param {Array} vetor - elementos a ordenar.
   * @param {function(*, *): boolean} vemAntes - true se o 1º argumento deve vir
   *   ESTRITAMENTE antes do 2º. Para elementos equivalentes deve devolver false
   *   (é isso que garante a estabilidade).
   * @returns {Array} novo vetor ordenado.
   */
  static ordenar(vetor, vemAntes) {
    const copia = vetor.slice();
    const auxiliar = new Array(copia.length);
    OrdenadorMergeSort.dividir(copia, auxiliar, 0, copia.length - 1, vemAntes);
    return copia;
  }

  /**
   * Fase de divisão: ordena o trecho [inicio, fim] do vetor recursivamente.
   * Recursão de profundidade O(log n).
   *
   * @param {Array} vetor - vetor sendo ordenado (modificado no lugar).
   * @param {Array} auxiliar - vetor temporário do mesmo tamanho, reaproveitado.
   * @param {number} inicio - primeira posição do trecho.
   * @param {number} fim - última posição do trecho (inclusive).
   * @param {function(*, *): boolean} vemAntes - critério de ordem.
   */
  static dividir(vetor, auxiliar, inicio, fim, vemAntes) {
    if (inicio >= fim) return; // trecho com 0 ou 1 elemento já está ordenado
    const meio = Math.floor((inicio + fim) / 2);
    OrdenadorMergeSort.dividir(vetor, auxiliar, inicio, meio, vemAntes);
    OrdenadorMergeSort.dividir(vetor, auxiliar, meio + 1, fim, vemAntes);
    OrdenadorMergeSort.mesclar(vetor, auxiliar, inicio, meio, fim, vemAntes);
  }

  /**
   * Fase de conquista: intercala as metades já ordenadas [inicio, meio] e
   * [meio+1, fim] em um único trecho ordenado. Complexidade: O(fim - inicio + 1).
   *
   * @param {Array} vetor - vetor sendo ordenado (modificado no lugar).
   * @param {Array} auxiliar - vetor temporário.
   * @param {number} inicio - início da metade esquerda.
   * @param {number} meio - fim da metade esquerda.
   * @param {number} fim - fim da metade direita.
   * @param {function(*, *): boolean} vemAntes - critério de ordem.
   */
  static mesclar(vetor, auxiliar, inicio, meio, fim, vemAntes) {
    // Copia o trecho para o auxiliar: assim podemos sobrescrever o vetor com segurança.
    for (let k = inicio; k <= fim; k++) {
      auxiliar[k] = vetor[k];
    }
    let esquerda = inicio;
    let direita = meio + 1;
    for (let k = inicio; k <= fim; k++) {
      if (esquerda > meio) {
        vetor[k] = auxiliar[direita++]; // acabou a metade esquerda
      } else if (direita > fim) {
        vetor[k] = auxiliar[esquerda++]; // acabou a metade direita
      } else if (vemAntes(auxiliar[direita], auxiliar[esquerda])) {
        // Só pega da direita quando ela vem ESTRITAMENTE antes: em empate leva o da
        // esquerda primeiro, preservando a ordem original (estabilidade).
        vetor[k] = auxiliar[direita++];
      } else {
        vetor[k] = auxiliar[esquerda++];
      }
    }
  }
}

module.exports = OrdenadorMergeSort;
