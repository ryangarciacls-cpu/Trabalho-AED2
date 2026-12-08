"use strict";

/**
 * Nó da árvore AVL. Guarda uma chave (a data, no formato AAAA-MM-DD) e a LISTA de
 * todos os itens (posts) que têm exatamente essa chave. Assim, datas repetidas não
 * geram nós repetidos e a árvore tem no máximo um nó por data distinta.
 */
class NoAVL {
  /**
   * @param {string} chave - chave do nó (comparada como texto; AAAA-MM-DD ordena
   *   cronologicamente também como texto).
   * @param {*} item - primeiro item associado à chave.
   */
  constructor(chave, item) {
    this.chave = chave;
    this.itens = [item]; // itens com esta chave, na ordem de inserção
    this.esquerda = null; // subárvore com chaves menores
    this.direita = null; // subárvore com chaves maiores
    this.altura = 1; // altura do nó (folha = 1); necessária para o balanceamento
  }
}

/**
 * Árvore AVL: árvore binária de busca AUTO-BALANCEADA.
 *
 * Estrutura implementada: árvore binária de busca em que, para todo nó, a
 * diferença de altura entre as subárvores esquerda e direita (fator de
 * balanceamento) é no máximo 1. Quando uma inserção quebra isso, rotações
 * simples ou duplas restauram o equilíbrio. Altura sempre O(log n), então
 * inserção e busca custam O(log n) mesmo com dados chegando em ordem.
 */
class ArvoreAVL {
  constructor() {
    this.raiz = null;
    this.quantidadeNos = 0; // nós (chaves distintas)
    this.quantidadeItens = 0; // itens totais (posts)
    this.nosVisitadosUltimaConsulta = 0; // medida do trabalho da última buscarIntervalo
  }

  /**
   * Insere um item associado a uma chave, mantendo a árvore balanceada.
   * Complexidade: O(log n).
   * @param {string} chave - chave (data).
   * @param {*} item - item a guardar (post).
   */
  inserir(chave, item) {
    this.raiz = this.inserirNo(this.raiz, chave, item);
    this.quantidadeItens++;
  }

  /**
   * Inserção recursiva: desce até o ponto de inserção e, na VOLTA da recursão,
   * atualiza alturas e rebalanceia cada nó do caminho.
   *
   * @param {NoAVL|null} no - raiz da subárvore atual.
   * @param {string} chave - chave a inserir.
   * @param {*} item - item a inserir.
   * @returns {NoAVL} nova raiz da subárvore (pode mudar após uma rotação).
   */
  inserirNo(no, chave, item) {
    if (no === null) {
      this.quantidadeNos++;
      return new NoAVL(chave, item);
    }
    if (chave < no.chave) {
      no.esquerda = this.inserirNo(no.esquerda, chave, item);
    } else if (chave > no.chave) {
      no.direita = this.inserirNo(no.direita, chave, item);
    } else {
      no.itens.push(item); // chave já existe: só acrescenta o item; forma não muda
      return no;
    }
    return this.rebalancear(no);
  }

  /**
   * Altura de uma subárvore (0 para subárvore vazia).
   * @param {NoAVL|null} no - nó (ou null).
   * @returns {number} altura.
   */
  alturaDe(no) {
    return no === null ? 0 : no.altura;
  }

  /**
   * Recalcula a altura de um nó a partir das alturas dos filhos. O(1).
   * @param {NoAVL} no - nó a atualizar.
   */
  atualizarAltura(no) {
    const he = this.alturaDe(no.esquerda);
    const hd = this.alturaDe(no.direita);
    no.altura = 1 + (he > hd ? he : hd);
  }

  /**
   * Fator de balanceamento = altura(esquerda) - altura(direita).
   * Em uma AVL válida, vale -1, 0 ou +1. Positivo = pesada à esquerda.
   * @param {NoAVL|null} no - nó (ou null).
   * @returns {number} fator de balanceamento.
   */
  fatorBalanceamento(no) {
    return no === null ? 0 : this.alturaDe(no.esquerda) - this.alturaDe(no.direita);
  }

  /**
   * Verifica o equilíbrio do nó e aplica a rotação necessária. São 4 casos:
   *   - Esquerda-Esquerda (fator > 1 e filho esquerdo pesado à esquerda ou igual):
   *       rotação simples à direita no nó;
   *   - Esquerda-Direita (fator > 1 e filho esquerdo pesado à direita):
   *       rotação à esquerda no filho esquerdo, depois à direita no nó;
   *   - Direita-Direita (fator < -1 e filho direito pesado à direita ou igual):
   *       rotação simples à esquerda no nó;
   *   - Direita-Esquerda (fator < -1 e filho direito pesado à esquerda):
   *       rotação à direita no filho direito, depois à esquerda no nó.
   * Complexidade: O(1).
   *
   * @param {NoAVL} no - nó cujas subárvores podem ter ficado desbalanceadas.
   * @returns {NoAVL} raiz da subárvore já equilibrada.
   */
  rebalancear(no) {
    this.atualizarAltura(no);
    const fator = this.fatorBalanceamento(no);

    if (fator > 1) {
      // Pesada à esquerda.
      if (this.fatorBalanceamento(no.esquerda) < 0) {
        // Caso Esquerda-Direita: o "joelho" precisa ser desfeito antes.
        no.esquerda = this.rotacaoEsquerda(no.esquerda);
      }
      return this.rotacaoDireita(no);
    }
    if (fator < -1) {
      // Pesada à direita.
      if (this.fatorBalanceamento(no.direita) > 0) {
        // Caso Direita-Esquerda: o "joelho" precisa ser desfeito antes.
        no.direita = this.rotacaoDireita(no.direita);
      }
      return this.rotacaoEsquerda(no);
    }
    return no; // já equilibrado
  }

  /**
   * Rotação simples à DIREITA em torno de `y` (corrige excesso à esquerda).
   *
   *         y                x
   *        / \              / \
   *       x   C    --->    A   y
   *      / \                  / \
   *     A   B                B   C
   *
   * O filho esquerdo x sobe e vira a raiz; y desce para a direita de x e ADOTA
   * a subárvore B (que está entre x e y na ordem das chaves, então o critério de
   * busca continua válido). Alturas: primeiro y (agora mais baixo), depois x.
   * Complexidade: O(1).
   *
   * @param {NoAVL} y - raiz da subárvore pesada à esquerda.
   * @returns {NoAVL} nova raiz da subárvore (o antigo filho esquerdo, x).
   */
  rotacaoDireita(y) {
    const x = y.esquerda;
    const subarvoreB = x.direita;

    x.direita = y; // y desce para a direita de x
    y.esquerda = subarvoreB; // y adota B como filho esquerdo

    this.atualizarAltura(y); // y primeiro: agora é filho de x
    this.atualizarAltura(x);
    return x;
  }

  /**
   * Rotação simples à ESQUERDA em torno de `x` (corrige excesso à direita).
   *
   *       x                    y
   *      / \                  / \
   *     A   y      --->      x   C
   *        / \              / \
   *       B   C            A   B
   *
   * É o espelho da rotação à direita: o filho direito y sobe, x desce para a
   * esquerda de y e adota a subárvore B. Complexidade: O(1).
   *
   * @param {NoAVL} x - raiz da subárvore pesada à direita.
   * @returns {NoAVL} nova raiz da subárvore (o antigo filho direito, y).
   */
  rotacaoEsquerda(x) {
    const y = x.direita;
    const subarvoreB = y.esquerda;

    y.esquerda = x; // x desce para a esquerda de y
    x.direita = subarvoreB; // x adota B como filho direito

    this.atualizarAltura(x); // x primeiro: agora é filho de y
    this.atualizarAltura(y);
    return y;
  }

  /**
   * Devolve todos os itens com chave no intervalo [inicio, fim] (extremos
   * INCLUSOS), em ordem crescente de chave (e, dentro da mesma chave, na ordem
   * de inserção). Não percorre a árvore toda: só desce pelos ramos que podem
   * conter chaves do intervalo (veja coletarIntervalo).
   *
   * Complexidade: O(log n + m), com n = nós e m = itens devolvidos.
   *
   * @param {string} inicio - menor chave do intervalo (inclusive).
   * @param {string} fim - maior chave do intervalo (inclusive); deve ser >= inicio.
   * @returns {Array} itens encontrados, em ordem cronológica.
   */
  buscarIntervalo(inicio, fim) {
    const resultado = [];
    this.nosVisitadosUltimaConsulta = 0;
    this.coletarIntervalo(this.raiz, inicio, fim, resultado);
    return resultado;
  }

  /**
   * Percurso em-ordem PODADO. Em cada nó:
   *   1) só visita a subárvore ESQUERDA se inicio < chave do nó (se o nó já é
   *      <= inicio, tudo à esquerda é menor que o início e nada serve);
   *   2) adiciona o nó se sua chave estiver dentro de [inicio, fim];
   *   3) só visita a subárvore DIREITA se chave do nó < fim (se o nó já é >= fim,
   *      tudo à direita é maior que o fim).
   * Como a ordem esquerda -> nó -> direita é mantida, o resultado já sai ordenado.
   *
   * @param {NoAVL|null} no - raiz da subárvore atual.
   * @param {string} inicio - limite inferior (inclusive).
   * @param {string} fim - limite superior (inclusive).
   * @param {Array} resultado - vetor onde os itens encontrados são acrescentados.
   */
  coletarIntervalo(no, inicio, fim, resultado) {
    if (no === null) return;
    this.nosVisitadosUltimaConsulta++;

    if (inicio < no.chave) {
      this.coletarIntervalo(no.esquerda, inicio, fim, resultado);
    }
    if (no.chave >= inicio && no.chave <= fim) {
      for (let i = 0; i < no.itens.length; i++) {
        resultado.push(no.itens[i]);
      }
    }
    if (no.chave < fim) {
      this.coletarIntervalo(no.direita, inicio, fim, resultado);
    }
  }

  /**
   * Altura total da árvore. O(1).
   * @returns {number} altura (0 se vazia).
   */
  altura() {
    return this.alturaDe(this.raiz);
  }

  /**
   * Confere as invariantes da AVL (usado para testar a implementação):
   * ordem de busca estrita, alturas gravadas corretas e fator de balanceamento
   * em {-1, 0, 1} em todos os nós. Complexidade: O(n).
   * @returns {boolean} true se a árvore é uma AVL válida.
   */
  estaValida() {
    return this.verificarNo(this.raiz, null, null) !== -1;
  }

  /**
   * Verificação recursiva auxiliar de estaValida().
   * @param {NoAVL|null} no - nó atual.
   * @param {string|null} minimo - toda chave do ramo deve ser > minimo (se não null).
   * @param {string|null} maximo - toda chave do ramo deve ser < maximo (se não null).
   * @returns {number} altura real do ramo, ou -1 se alguma invariante for violada.
   */
  verificarNo(no, minimo, maximo) {
    if (no === null) return 0;
    if (minimo !== null && no.chave <= minimo) return -1;
    if (maximo !== null && no.chave >= maximo) return -1;
    const he = this.verificarNo(no.esquerda, minimo, no.chave);
    const hd = this.verificarNo(no.direita, no.chave, maximo);
    if (he === -1 || hd === -1) return -1;
    const diferenca = he - hd;
    if (diferenca > 1 || diferenca < -1) return -1;
    const alturaReal = 1 + (he > hd ? he : hd);
    return no.altura === alturaReal ? alturaReal : -1;
  }
}

module.exports = { NoAVL, ArvoreAVL };
