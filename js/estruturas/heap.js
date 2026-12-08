"use strict";

/**
 * Heap binária (fila de prioridade) armazenada em um vetor.
 *
 * Estrutura implementada: árvore binária completa guardada em array, em que o
 * filho esquerdo de i está em 2i+1, o direito em 2i+2 e o pai em floor((i-1)/2).
 * Invariante: nenhum filho tem prioridade sobre o seu pai; logo, a RAIZ (posição
 * 0) é sempre o elemento de maior prioridade segundo o critério informado.
 *
 * A heap é genérica: quem usa decide o critério passando a função
 * `temPrioridade(a, b)`, que diz se `a` deve ficar acima de `b`.
 *   - heap de mínimo por valor:  (a, b) => a < b
 *   - heap de máximo por valor:  (a, b) => a > b
 */
class Heap {
  /**
   * @param {function(*, *): boolean} temPrioridade - devolve true quando o primeiro
   *   argumento deve ficar mais perto da raiz do que o segundo (comparação estrita).
   */
  constructor(temPrioridade) {
    this.itens = [];
    this.temPrioridade = temPrioridade;
  }

  /** @returns {number} quantidade de elementos na heap. */
  tamanho() {
    return this.itens.length;
  }

  /** @returns {boolean} true se a heap estiver vazia. */
  estaVazia() {
    return this.itens.length === 0;
  }

  /**
   * Consulta a raiz sem removê-la. Complexidade: O(1).
   * @returns {*} elemento de maior prioridade, ou null se a heap estiver vazia.
   */
  verRaiz() {
    return this.itens.length === 0 ? null : this.itens[0];
  }

  /**
   * Insere um elemento: coloca no fim do vetor e o faz "subir" até a posição certa.
   * Complexidade: O(log n).
   * @param {*} item - elemento a inserir.
   */
  inserir(item) {
    this.itens.push(item);
    this.subir(this.itens.length - 1);
  }

  /**
   * Remove e devolve a raiz. O último elemento do vetor ocupa o lugar da raiz e
   * então "desce" até a posição certa. Complexidade: O(log n).
   * @returns {*} elemento de maior prioridade, ou null se a heap estiver vazia.
   */
  removerRaiz() {
    if (this.itens.length === 0) return null;
    const raiz = this.itens[0];
    const ultimo = this.itens.pop(); // remove o último do vetor
    if (this.itens.length > 0) {
      this.itens[0] = ultimo; // o último vira a nova raiz (provisória)...
      this.descer(0); // ...e desce até restaurar a invariante
    }
    return raiz;
  }

  /**
   * Troca a raiz por um novo elemento em UMA só operação de descida
   * (mais barato que removerRaiz + inserir). Complexidade: O(log n).
   * @param {*} item - novo elemento que ocupará a raiz antes de descer.
   * @returns {*} a raiz antiga (descartada da heap).
   */
  substituirRaiz(item) {
    const antiga = this.itens[0];
    this.itens[0] = item;
    this.descer(0);
    return antiga;
  }

  /**
   * SIFT-UP: sobe o elemento da posição `indice` enquanto ele tiver prioridade
   * sobre o pai, trocando de lugar com o pai a cada passo. Usado após inserir.
   * Complexidade: O(log n) — a altura da árvore.
   * @param {number} indice - posição do elemento que pode estar acima do lugar certo.
   */
  subir(indice) {
    let i = indice;
    while (i > 0) {
      const pai = Math.floor((i - 1) / 2);
      // Se o filho NÃO tem prioridade sobre o pai, a invariante já vale: para.
      if (!this.temPrioridade(this.itens[i], this.itens[pai])) break;
      this.trocar(i, pai);
      i = pai; // continua a comparação um nível acima
    }
  }

  /**
   * SIFT-DOWN: desce o elemento da posição `indice` enquanto algum filho tiver
   * prioridade sobre ele, trocando sempre com o filho de MAIOR prioridade
   * (assim o novo pai também respeita a invariante em relação ao irmão).
   * Usado após remover/substituir a raiz. Complexidade: O(log n).
   * @param {number} indice - posição do elemento que pode estar abaixo do lugar certo.
   */
  descer(indice) {
    const n = this.itens.length;
    let i = indice;
    while (true) {
      const esquerdo = 2 * i + 1;
      const direito = 2 * i + 2;
      let maisPrioritario = i;
      if (esquerdo < n && this.temPrioridade(this.itens[esquerdo], this.itens[maisPrioritario])) {
        maisPrioritario = esquerdo;
      }
      if (direito < n && this.temPrioridade(this.itens[direito], this.itens[maisPrioritario])) {
        maisPrioritario = direito;
      }
      if (maisPrioritario === i) break; // nenhum filho tem prioridade: posição correta
      this.trocar(i, maisPrioritario);
      i = maisPrioritario; // continua a descida
    }
  }

  /**
   * Troca dois elementos de posição no vetor.
   * @param {number} i - primeira posição.
   * @param {number} j - segunda posição.
   */
  trocar(i, j) {
    const temporario = this.itens[i];
    this.itens[i] = this.itens[j];
    this.itens[j] = temporario;
  }

  /**
   * Seleciona os `k` MELHORES elementos de uma coleção usando uma heap de
   * tamanho no máximo k cuja raiz é o PIOR dos k escolhidos até o momento
   * (por isso o critério recebido é "ehPior": heap de MÍNIMO quando "melhor"
   * significa "maior valor").
   *
   * Para cada elemento x da coleção:
   *   - se a heap ainda tem menos de k elementos, insere x;
   *   - senão, compara x com a raiz (o pior dos k atuais): se x for melhor,
   *     substitui a raiz; se não, descarta x.
   * Assim a memória fica em O(k) e cada elemento custa no máximo O(log k).
   *
   * Complexidade: O(n log k) tempo, O(k) espaço (contra O(n log n) de ordenar tudo).
   *
   * @param {Array} itens - coleção de onde escolher.
   * @param {number} k - quantos elementos escolher (inteiro >= 1).
   * @param {function(*, *): boolean} ehPior - true se o 1º argumento é estritamente
   *   PIOR que o 2º (desempates devem estar embutidos para a ordem ser total).
   * @returns {Array} até k elementos, do MELHOR para o PIOR.
   */
  static selecionarMelhores(itens, k, ehPior) {
    const heap = new Heap(ehPior); // raiz = pior elemento retido
    for (let i = 0; i < itens.length; i++) {
      const candidato = itens[i];
      if (heap.tamanho() < k) {
        heap.inserir(candidato);
      } else if (ehPior(heap.verRaiz(), candidato)) {
        heap.substituirRaiz(candidato); // candidato é melhor que o pior retido
      }
    }
    // Esvazia a heap: a raiz sai primeiro e é a PIOR, então preenchemos de trás
    // para frente e o resultado fica do melhor para o pior.
    const resultado = new Array(heap.tamanho());
    for (let posicao = resultado.length - 1; posicao >= 0; posicao--) {
      resultado[posicao] = heap.removerRaiz();
    }
    return resultado;
  }
}

module.exports = Heap;
