"use strict";

/**
 * Grafo DIRIGIDO representado por LISTAS DE ADJACÊNCIA.
 *
 * Estrutura implementada: para cada vértice v (inteiro de 0 a n-1), guarda dois
 * vetores de vizinhos:
 *   - saida[v]:   vértices para onde v aponta  (quem v SEGUE);
 *   - entrada[v]: vértices que apontam para v  (quem SEGUE v).
 * Guardar as duas direções permite obter grau de saída/entrada em O(1) e tratar
 * o grafo como não dirigido (união das duas listas) sem construir outra estrutura.
 * Espaço: O(V + E) — bem melhor que uma matriz V x V (2000 x 2000 = 4 milhões
 * de células para apenas 15 mil arestas).
 */
class Grafo {
  /**
   * @param {number} numeroVertices - quantidade de vértices (numerados 0..n-1).
   */
  constructor(numeroVertices) {
    this.numeroVertices = numeroVertices;
    this.saida = [];
    this.entrada = [];
    for (let v = 0; v < numeroVertices; v++) {
      this.saida.push([]);
      this.entrada.push([]);
    }
    this.quantidadeArestas = 0;
  }

  /**
   * Adiciona a aresta dirigida origem -> destino. Laços (origem = destino) e
   * arestas repetidas são ignorados. Complexidade: O(grau de saída da origem),
   * por causa da verificação de repetição.
   *
   * @param {number} origem - vértice de onde a aresta sai (quem segue).
   * @param {number} destino - vértice para onde a aresta vai (quem é seguido).
   * @returns {boolean} true se a aresta foi adicionada; false se foi ignorada.
   */
  adicionarAresta(origem, destino) {
    if (origem === destino) return false;
    const vizinhos = this.saida[origem];
    for (let i = 0; i < vizinhos.length; i++) {
      if (vizinhos[i] === destino) return false; // já existe
    }
    vizinhos.push(destino);
    this.entrada[destino].push(origem);
    this.quantidadeArestas++;
    return true;
  }

  /**
   * @param {number} v - vértice.
   * @returns {number} quantos vértices v aponta (quantas pessoas v segue). O(1).
   */
  grauSaida(v) {
    return this.saida[v].length;
  }

  /**
   * @param {number} v - vértice.
   * @returns {number} quantos vértices apontam para v (quantos seguidores v tem). O(1).
   */
  grauEntrada(v) {
    return this.entrada[v].length;
  }

  /**
   * Encontra os candidatos a DISTÂNCIA 2 de `origem` ("amigos de amigos") e
   * conta, para cada um, quantos vértices seguidos por `origem` também o seguem
   * (conexões em comum).
   *
   * Como funciona: percorre os vizinhos de saída de `origem` (amigos) e, para
   * cada amigo, os vizinhos de saída dele; cada vez que encontra um candidato
   * incrementa seu contador. Como cada amigo aparece uma vez na lista da origem
   * e não há arestas repetidas, o contador é exatamente o número de amigos em
   * comum. Ficam de fora a própria origem e quem ela já segue.
   *
   * Complexidade: O(soma dos graus de saída dos amigos da origem + n) — o "+ n"
   * vem da inicialização dos vetores auxiliares.
   *
   * @param {number} origem - vértice de partida.
   * @returns {Array<{vertice:number, emComum:number}>} candidatos, sem ordem definida.
   */
  candidatosADistanciaDois(origem) {
    const contagem = new Array(this.numeroVertices).fill(0);
    const excluido = new Array(this.numeroVertices).fill(false);

    excluido[origem] = true; // não sugerir o próprio usuário
    const amigos = this.saida[origem];
    for (let i = 0; i < amigos.length; i++) {
      excluido[amigos[i]] = true; // nem quem ele já segue
    }

    const candidatos = []; // vértices vistos pela 1ª vez (contagem passou de 0 para 1)
    for (let i = 0; i < amigos.length; i++) {
      const amigosDoAmigo = this.saida[amigos[i]];
      for (let j = 0; j < amigosDoAmigo.length; j++) {
        const candidato = amigosDoAmigo[j];
        if (excluido[candidato]) continue;
        if (contagem[candidato] === 0) candidatos.push(candidato);
        contagem[candidato]++;
      }
    }

    const resultado = [];
    for (let i = 0; i < candidatos.length; i++) {
      resultado.push({ vertice: candidatos[i], emComum: contagem[candidatos[i]] });
    }
    return resultado;
  }

  /**
   * Encontra os COMPONENTES CONEXOS tratando o grafo como NÃO DIRIGIDO (uma aresta
   * a -> b liga a e b nos dois sentidos), usando BUSCA EM LARGURA (BFS) com uma
   * fila implementada em vetor + índice de início.
   *
   * Para cada vértice ainda não rotulado, inicia uma BFS: tira um vértice da fila,
   * visita seus vizinhos de saída E de entrada, rotulando e enfileirando os que
   * ainda não foram vistos. Quando a fila esvazia, o componente está completo.
   *
   * Complexidade: O(V + E) — cada vértice entra na fila uma vez e cada lista de
   * adjacência é percorrida uma vez.
   *
   * @returns {{rotulos:number[], tamanhos:number[]}} `rotulos[v]` é o número do
   *   componente de v; `tamanhos[c]` é a quantidade de vértices do componente c.
   */
  componentesConexos() {
    const n = this.numeroVertices;
    const rotulos = new Array(n).fill(-1); // -1 = ainda não visitado
    const tamanhos = [];
    const fila = new Array(n); // cada vértice entra na fila no máximo uma vez
    for (let inicio = 0; inicio < n; inicio++) {
      if (rotulos[inicio] !== -1) continue;

      const componente = tamanhos.length;
      let cabeca = 0; // próximo a sair
      let cauda = 0; // próxima posição livre
      fila[cauda++] = inicio;
      rotulos[inicio] = componente;
      let tamanho = 0;

      while (cabeca < cauda) {
        const atual = fila[cabeca++];
        tamanho++;
        // Não dirigido: considera quem 'atual' segue e quem segue 'atual'.
        const seguidos = this.saida[atual];
        for (let i = 0; i < seguidos.length; i++) {
          if (rotulos[seguidos[i]] === -1) {
            rotulos[seguidos[i]] = componente;
            fila[cauda++] = seguidos[i];
          }
        }
        const seguidores = this.entrada[atual];
        for (let i = 0; i < seguidores.length; i++) {
          if (rotulos[seguidores[i]] === -1) {
            rotulos[seguidores[i]] = componente;
            fila[cauda++] = seguidores[i];
          }
        }
      }
      tamanhos.push(tamanho);
    }
    return { rotulos, tamanhos };
  }
}

module.exports = Grafo;
