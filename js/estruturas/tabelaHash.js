"use strict";

/**
 * Nó de uma lista encadeada simples, usado como elemento de cada "balde"
 * da tabela hash. Guarda o par (chave, valor) e o ponteiro para o próximo nó
 * da mesma cadeia de colisão.
 */
class NoEncadeado {
  /**
   * @param {string} chave - chave armazenada (ex.: "@ana_silva").
   * @param {*} valor - valor associado à chave.
   * @param {NoEncadeado|null} proximo - próximo nó da cadeia (ou null).
   */
  constructor(chave, valor, proximo) {
    this.chave = chave;
    this.valor = valor;
    this.proximo = proximo;
  }
}

/**
 * Tabela hash com tratamento de colisões por ENCADEAMENTO SEPARADO.
 *
 * Estrutura implementada: vetor de "baldes"; cada balde é o início de uma
 * lista encadeada com as chaves que caem na mesma posição.
 * Não usa Map, Set nem objeto como dicionário: só vetor, nós e classes.
 *
 * Capacidade padrão: 4093, que é PRIMO. Para 2000 usuários o fator de carga
 * fica perto de 0,49, ou seja, cadeias curtas (média < 1 elemento por balde).
 * Usar um primo ajuda a espalhar bem as chaves mesmo com padrões nos dados.
 */
class TabelaHash {
  /**
   * @param {number} [capacidade=4093] - número de baldes (use um número primo).
   */
  constructor(capacidade = 4093) {
    this.capacidade = capacidade;
    this.baldes = new Array(capacidade).fill(null); // cada posição: null ou NoEncadeado
    this.quantidade = 0; // quantidade de chaves distintas armazenadas
  }

  /**
   * Função de hash própria para strings (hash polinomial com a regra de Horner).
   *
   *   h = (((c0 * B + c1) * B + c2) * B + ... + cn) mod capacidade
   *
   * onde ci é o código UTF-16 do i-ésimo caractere e B = 131 (primo maior que
   * o tamanho do alfabeto dos @usuarios). Como cada caractere contribui com um
   * "peso" diferente (B elevado à sua posição), strings com as mesmas letras em
   * ordens diferentes ("@ab" e "@ba") geram hashes diferentes.
   * Aplicar o "mod" a cada passo mantém h sempre abaixo de capacidade, então
   * (h * 131 + código) nunca estoura a faixa de inteiros seguros do JavaScript.
   *
   * Complexidade: O(L), onde L é o tamanho da chave.
   *
   * @param {string} chave - texto a ser espalhado.
   * @returns {number} posição do balde, entre 0 e capacidade - 1.
   */
  funcaoHash(chave) {
    const BASE = 131;
    let h = 0;
    for (let i = 0; i < chave.length; i++) {
      h = (h * BASE + chave.charCodeAt(i)) % this.capacidade;
    }
    return h;
  }

  /**
   * Insere um par (chave, valor). Se a chave já existir, apenas atualiza o valor.
   * Complexidade: O(1) em média (percorre a cadeia do balde para checar duplicata).
   *
   * @param {string} chave - chave a inserir.
   * @param {*} valor - valor associado.
   * @returns {boolean} true se a chave era nova; false se só atualizou um valor existente.
   */
  inserir(chave, valor) {
    const posicao = this.funcaoHash(chave);
    let atual = this.baldes[posicao];
    while (atual !== null) {
      if (atual.chave === chave) {
        atual.valor = valor; // chave repetida: sobrescreve
        return false;
      }
      atual = atual.proximo;
    }
    // Chave nova: entra no INÍCIO da cadeia (O(1), não precisa achar o fim).
    this.baldes[posicao] = new NoEncadeado(chave, valor, this.baldes[posicao]);
    this.quantidade++;
    return true;
  }

  /**
   * Busca o valor associado a uma chave.
   * Complexidade: O(1) em média; O(n) no pior caso (todas as chaves no mesmo balde).
   *
   * @param {string} chave - chave procurada.
   * @returns {*} o valor associado, ou null se a chave não existir.
   */
  buscar(chave) {
    let atual = this.baldes[this.funcaoHash(chave)];
    while (atual !== null) {
      if (atual.chave === chave) {
        return atual.valor;
      }
      atual = atual.proximo;
    }
    return null;
  }

  /**
   * Fator de carga = chaves armazenadas / número de baldes.
   * @returns {number} fator de carga atual.
   */
  fatorDeCarga() {
    return this.quantidade / this.capacidade;
  }

  /**
   * Calcula estatísticas de distribuição (útil para avaliar a função de hash).
   * Complexidade: O(capacidade + n).
   *
   * @returns {{capacidade:number, quantidade:number, fatorDeCarga:number,
   *   baldesOcupados:number, colisoes:number, maiorCadeia:number}}
   *   colisoes = chaves que caíram em um balde já ocupado (quantidade - baldesOcupados).
   */
  estatisticas() {
    let baldesOcupados = 0;
    let maiorCadeia = 0;
    for (let i = 0; i < this.capacidade; i++) {
      let tamanhoCadeia = 0;
      let atual = this.baldes[i];
      while (atual !== null) {
        tamanhoCadeia++;
        atual = atual.proximo;
      }
      if (tamanhoCadeia > 0) baldesOcupados++;
      if (tamanhoCadeia > maiorCadeia) maiorCadeia = tamanhoCadeia;
    }
    return {
      capacidade: this.capacidade,
      quantidade: this.quantidade,
      fatorDeCarga: this.fatorDeCarga(),
      baldesOcupados,
      colisoes: this.quantidade - baldesOcupados,
      maiorCadeia,
    };
  }
}

module.exports = TabelaHash;
