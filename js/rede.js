"use strict";

const TabelaHash = require("./estruturas/tabelaHash");
const Grafo = require("./estruturas/grafo");
const Heap = require("./estruturas/heap");
const { ArvoreAVL } = require("./estruturas/arvoreAVL");
const OrdenadorMergeSort = require("./estruturas/ordenador");

/**
 * Erro de regra de negócio da rede (ex.: usuário inexistente, dados inconsistentes).
 * A interface de linha de comando captura este erro, mostra a mensagem e sai com
 * código diferente de 0.
 */
class ErroRede extends Error {
  /** @param {string} mensagem - descrição clara do problema, em português. */
  constructor(mensagem) {
    super(mensagem);
    this.name = "ErroRede";
  }
}

/**
 * Registro de um usuário da rede. Além dos campos do CSV, guarda contadores
 * calculados uma única vez na construção (seguindo, seguidores, posts, curtidas).
 */
class Usuario {
  /**
   * @param {number} id - id do CSV.
   * @param {string} usuario - @usuario (único).
   * @param {string} nome - nome completo.
   * @param {string} dataCadastro - AAAA-MM-DD.
   * @param {number} posicao - índice no vetor de usuários (= vértice no grafo).
   */
  constructor(id, usuario, nome, dataCadastro, posicao) {
    this.id = id;
    this.usuario = usuario;
    this.nome = nome;
    this.dataCadastro = dataCadastro;
    this.posicao = posicao;
    this.seguindo = 0; // quantas pessoas segue
    this.seguidores = 0; // quantas pessoas o seguem
    this.postsPublicados = 0;
    this.curtidasRecebidas = 0; // soma das curtidas de todos os seus posts
  }
}

/** Registro de uma publicação. */
class Post {
  /**
   * @param {number} id - id do post.
   * @param {Usuario} autor - usuário que publicou.
   * @param {string} data - AAAA-MM-DD.
   * @param {number} curtidas - quantidade de curtidas.
   * @param {string} texto - conteúdo.
   */
  constructor(id, autor, data, curtidas, texto) {
    this.id = id;
    this.autor = autor;
    this.data = data;
    this.curtidas = curtidas;
    this.texto = texto;
  }
}

/**
 * Converte texto em inteiro não negativo, lançando ErroRede se for inválido.
 * @param {string} texto - valor lido do CSV.
 * @param {string} descricao - descrição do campo, para a mensagem de erro.
 * @returns {number} o número convertido.
 */
function lerInteiro(texto, descricao) {
  if (!/^\d+$/.test(texto)) {
    throw new ErroRede(`Dado inválido em ${descricao}: "${texto}".`);
  }
  return Number(texto);
}

/**
 * Núcleo da rede social: monta TODAS as estruturas a partir dos dados brutos e
 * oferece uma consulta para cada funcionalidade. Esta classe NÃO imprime nada e
 * NÃO conhece a linha de comando: cada método devolve dados simples (objetos e
 * vetores), que a interface (cli.js) decide como exibir (texto ou JSON).
 *
 * Estruturas usadas (todas implementadas em js/estruturas/):
 *   - TabelaHash   -> índice @usuario -> posição (BUSCAR) e id -> posição (carga);
 *   - Grafo        -> quem segue quem (SUGERIR, COMUNIDADES, graus);
 *   - ArvoreAVL    -> posts indexados por data (POSTS_ENTRE);
 *   - Heap         -> seleção dos k melhores (SUGERIR, TOP_SEGUIDOS, TOP_CURTIDOS);
 *   - OrdenadorMergeSort -> ordenação total (RANKING, tamanhos das comunidades).
 */
class RedeSocial {
  /**
   * Constrói as estruturas. Complexidade: O(U + C + P log D), com U usuários,
   * C conexões, P posts e D datas distintas.
   *
   * @param {string[][]} usuariosBrutos - linhas [id, usuario, nome, data_cadastro].
   * @param {string[][]} seguidoresBrutos - linhas [seguidor, seguido] (por id).
   * @param {string[][]} postsBrutos - linhas [id, autor, data, curtidas, texto].
   */
  constructor(usuariosBrutos, seguidoresBrutos, postsBrutos) {
    this.usuarios = [];
    this.posts = [];
    this.tabelaPorUsuario = new TabelaHash(4093); // "@usuario" -> posição
    this.tabelaPorId = new TabelaHash(4093); // id (texto) -> posição
    this.arvorePostsPorData = new ArvoreAVL();

    this.carregarUsuarios(usuariosBrutos);
    this.grafo = new Grafo(this.usuarios.length);
    this.carregarConexoes(seguidoresBrutos);
    this.carregarPosts(postsBrutos);
  }

  /**
   * Cria os registros de usuário e preenche as duas tabelas hash.
   * @param {string[][]} usuariosBrutos - linhas do CSV de usuários.
   */
  carregarUsuarios(usuariosBrutos) {
    for (let i = 0; i < usuariosBrutos.length; i++) {
      const linha = usuariosBrutos[i];
      const id = lerInteiro(linha[0], `usuarios.csv (linha ${i + 2}, id)`);
      const usuario = new Usuario(id, linha[1], linha[2], linha[3], i);
      const novo = this.tabelaPorUsuario.inserir(usuario.usuario, i);
      if (!novo) {
        throw new ErroRede(`Usuário duplicado em usuarios.csv: ${usuario.usuario}.`);
      }
      this.tabelaPorId.inserir(String(id), i);
      this.usuarios.push(usuario);
    }
  }

  /**
   * Cria as arestas "seguidor -> seguido" no grafo e atualiza os contadores.
   * @param {string[][]} seguidoresBrutos - linhas do CSV de conexões.
   */
  carregarConexoes(seguidoresBrutos) {
    for (let i = 0; i < seguidoresBrutos.length; i++) {
      const origem = this.tabelaPorId.buscar(seguidoresBrutos[i][0]);
      const destino = this.tabelaPorId.buscar(seguidoresBrutos[i][1]);
      if (origem === null || destino === null) {
        throw new ErroRede(`seguidores.csv (linha ${i + 2}) cita um id de usuário inexistente.`);
      }
      this.grafo.adicionarAresta(origem, destino);
    }
    for (let v = 0; v < this.usuarios.length; v++) {
      this.usuarios[v].seguindo = this.grafo.grauSaida(v);
      this.usuarios[v].seguidores = this.grafo.grauEntrada(v);
    }
  }

  /**
   * Cria os registros de post, indexa por data na AVL e acumula contadores do autor.
   * @param {string[][]} postsBrutos - linhas do CSV de posts.
   */
  carregarPosts(postsBrutos) {
    for (let i = 0; i < postsBrutos.length; i++) {
      const linha = postsBrutos[i];
      const posicaoAutor = this.tabelaPorId.buscar(linha[1]);
      if (posicaoAutor === null) {
        throw new ErroRede(`posts.csv (linha ${i + 2}) cita um autor inexistente: ${linha[1]}.`);
      }
      const autor = this.usuarios[posicaoAutor];
      const id = lerInteiro(linha[0], `posts.csv (linha ${i + 2}, id)`);
      const curtidas = lerInteiro(linha[3], `posts.csv (linha ${i + 2}, curtidas)`);
      const post = new Post(id, autor, linha[2], curtidas, linha[4]);

      this.posts.push(post);
      this.arvorePostsPorData.inserir(post.data, post);
      autor.postsPublicados++;
      autor.curtidasRecebidas += curtidas;
    }
  }

  /**
   * Localiza um usuário pelo @usuario usando a tabela hash.
   * @param {string} usuario - ex.: "@ana_silva".
   * @returns {Usuario} o registro do usuário.
   * @throws {ErroRede} se o usuário não existir.
   */
  obterUsuario(usuario) {
    const posicao = this.tabelaPorUsuario.buscar(usuario);
    if (posicao === null) {
      throw new ErroRede(`O usuário ${usuario} não existe na rede.`);
    }
    return this.usuarios[posicao];
  }

  /**
   * BUSCAR: dados de perfil de um usuário. Complexidade: O(1) em média (hash).
   * @param {string} usuario - @usuario.
   * @returns {{usuario:string, nome:string, dataCadastro:string, segue:number,
   *   seguidores:number, posts:number}} perfil.
   * @throws {ErroRede} se o usuário não existir.
   */
  buscarPerfil(usuario) {
    const u = this.obterUsuario(usuario);
    return {
      usuario: u.usuario,
      nome: u.nome,
      dataCadastro: u.dataCadastro,
      segue: u.seguindo,
      seguidores: u.seguidores,
      posts: u.postsPublicados,
    };
  }

  /**
   * SUGERIR: até k usuários a distância 2, ordenados por conexões em comum
   * (maior primeiro; empate: ordem alfabética do @usuario).
   * Complexidade: O(S + C log k), com S = soma dos graus de saída dos amigos do
   * usuário e C = número de candidatos (seleção com heap de tamanho k).
   *
   * @param {string} usuario - @usuario de referência.
   * @param {number} k - quantidade máxima de sugestões (inteiro >= 1).
   * @returns {{usuario:string, k:number, totalCandidatos:number,
   *   sugestoes:Array<{posicao:number, usuario:string, nome:string, emComum:number}>}}
   * @throws {ErroRede} se o usuário não existir.
   */
  sugerir(usuario, k) {
    const origem = this.obterUsuario(usuario);
    const candidatos = this.grafo.candidatosADistanciaDois(origem.posicao);

    // "a é pior que b": menos conexões em comum, ou, empatando, @usuario depois.
    const ehPior = (a, b) =>
      a.emComum < b.emComum ||
      (a.emComum === b.emComum &&
        this.usuarios[a.vertice].usuario > this.usuarios[b.vertice].usuario);

    const melhores = Heap.selecionarMelhores(candidatos, k, ehPior);
    const sugestoes = [];
    for (let i = 0; i < melhores.length; i++) {
      const u = this.usuarios[melhores[i].vertice];
      sugestoes.push({
        posicao: i + 1,
        usuario: u.usuario,
        nome: u.nome,
        emComum: melhores[i].emComum,
      });
    }
    return { usuario: origem.usuario, k, totalCandidatos: candidatos.length, sugestoes };
  }

  /**
   * COMUNIDADES: componentes conexos do grafo não dirigido. Cada componente é uma
   * comunidade (um usuário sem nenhuma conexão forma uma comunidade de tamanho 1).
   * Complexidade: O(V + E) para a BFS + O(C log C) para ordenar os C tamanhos.
   *
   * @returns {{totalComunidades:number, comunidadesComVariosUsuarios:number,
   *   usuariosIsolados:number, tamanhos:number[]}} `tamanhos` vem do maior para o menor.
   */
  comunidades() {
    const { tamanhos } = this.grafo.componentesConexos();
    const ordenados = OrdenadorMergeSort.ordenar(tamanhos, (a, b) => a > b);

    let usuariosIsolados = 0;
    for (let v = 0; v < this.usuarios.length; v++) {
      if (this.grafo.grauSaida(v) + this.grafo.grauEntrada(v) === 0) usuariosIsolados++;
    }
    let comVarios = 0;
    for (let i = 0; i < ordenados.length; i++) {
      if (ordenados[i] > 1) comVarios++;
    }
    return {
      totalComunidades: ordenados.length,
      comunidadesComVariosUsuarios: comVarios,
      usuariosIsolados,
      tamanhos: ordenados,
    };
  }

  /**
   * POSTS_ENTRE: posts publicados entre duas datas (inclusive), em ordem
   * cronológica. Se as datas vierem invertidas, são trocadas e isso é sinalizado.
   * Complexidade: O(log D + m), com D datas distintas e m posts devolvidos.
   *
   * @param {string} data1 - AAAA-MM-DD (já validada).
   * @param {string} data2 - AAAA-MM-DD (já validada).
   * @returns {{inicio:string, fim:string, datasInvertidas:boolean, total:number,
   *   nosVisitados:number, totalNosArvore:number,
   *   posts:Array<{id:number, data:string, autor:string, curtidas:number, texto:string}>}}
   */
  postsEntre(data1, data2) {
    const invertidas = data1 > data2;
    const inicio = invertidas ? data2 : data1;
    const fim = invertidas ? data1 : data2;

    const encontrados = this.arvorePostsPorData.buscarIntervalo(inicio, fim);
    const posts = [];
    for (let i = 0; i < encontrados.length; i++) {
      const p = encontrados[i];
      posts.push({
        id: p.id,
        data: p.data,
        autor: p.autor.usuario,
        curtidas: p.curtidas,
        texto: p.texto,
      });
    }
    return {
      inicio,
      fim,
      datasInvertidas: invertidas,
      total: posts.length,
      nosVisitados: this.arvorePostsPorData.nosVisitadosUltimaConsulta,
      totalNosArvore: this.arvorePostsPorData.quantidadeNos,
      posts,
    };
  }

  /**
   * TOP_SEGUIDOS: os k usuários com mais seguidores (empate: @usuario em ordem
   * alfabética). Heap de mínimo de tamanho k. Complexidade: O(n log k).
   *
   * @param {number} k - quantidade desejada (inteiro >= 1; se maior que o total, devolve todos).
   * @returns {{k:number, total:number, usuarios:Array<{posicao:number, usuario:string,
   *   nome:string, seguidores:number}>}}
   */
  topSeguidos(k) {
    const ehPior = (a, b) =>
      a.seguidores < b.seguidores || (a.seguidores === b.seguidores && a.usuario > b.usuario);
    const melhores = Heap.selecionarMelhores(this.usuarios, k, ehPior);
    const usuarios = [];
    for (let i = 0; i < melhores.length; i++) {
      usuarios.push({
        posicao: i + 1,
        usuario: melhores[i].usuario,
        nome: melhores[i].nome,
        seguidores: melhores[i].seguidores,
      });
    }
    return { k, total: usuarios.length, usuarios };
  }

  /**
   * TOP_CURTIDOS: os k posts com mais curtidas (empate: menor id primeiro).
   * Heap de mínimo de tamanho k. Complexidade: O(P log k).
   *
   * @param {number} k - quantidade desejada (inteiro >= 1; se maior que o total, devolve todos).
   * @returns {{k:number, total:number, posts:Array<{posicao:number, id:number,
   *   autor:string, data:string, curtidas:number, texto:string}>}}
   */
  topCurtidos(k) {
    const ehPior = (a, b) => a.curtidas < b.curtidas || (a.curtidas === b.curtidas && a.id > b.id);
    const melhores = Heap.selecionarMelhores(this.posts, k, ehPior);
    const posts = [];
    for (let i = 0; i < melhores.length; i++) {
      posts.push({
        posicao: i + 1,
        id: melhores[i].id,
        autor: melhores[i].autor.usuario,
        data: melhores[i].data,
        curtidas: melhores[i].curtidas,
        texto: melhores[i].texto,
      });
    }
    return { k, total: posts.length, posts };
  }

  /**
   * RANKING: todos os usuários ordenados por engajamento
   *   engajamento = seguidores * 2 + soma das curtidas dos posts do usuário
   * do maior para o menor; empate: @usuario em ordem alfabética (comparação por
   * código de caractere). Usa Merge Sort. Complexidade: O(n log n).
   *
   * @param {number} limite - quantos colocados devolver (inteiro >= 1).
   * @param {string|null} usuarioConsultado - @usuario cuja posição deve ser informada (ou null).
   * @returns {{totalUsuarios:number, limite:number,
   *   ranking:Array<{posicao:number, usuario:string, nome:string, engajamento:number,
   *   seguidores:number, curtidas:number}>,
   *   consultado:null|{posicao:number, usuario:string, engajamento:number}}}
   * @throws {ErroRede} se o usuário consultado não existir.
   */
  ranking(limite, usuarioConsultado) {
    const consultado = usuarioConsultado === null ? null : this.obterUsuario(usuarioConsultado);

    const itens = [];
    for (let i = 0; i < this.usuarios.length; i++) {
      const u = this.usuarios[i];
      itens.push({ usuario: u, engajamento: u.seguidores * 2 + u.curtidasRecebidas });
    }
    const ordenados = OrdenadorMergeSort.ordenar(
      itens,
      (a, b) =>
        a.engajamento > b.engajamento ||
        (a.engajamento === b.engajamento && a.usuario.usuario < b.usuario.usuario)
    );

    const ranking = [];
    for (let i = 0; i < ordenados.length && i < limite; i++) {
      const u = ordenados[i].usuario;
      ranking.push({
        posicao: i + 1,
        usuario: u.usuario,
        nome: u.nome,
        engajamento: ordenados[i].engajamento,
        seguidores: u.seguidores,
        curtidas: u.curtidasRecebidas,
      });
    }

    let posicaoConsultado = null;
    if (consultado !== null) {
      for (let i = 0; i < ordenados.length; i++) {
        if (ordenados[i].usuario === consultado) {
          posicaoConsultado = {
            posicao: i + 1,
            usuario: consultado.usuario,
            engajamento: ordenados[i].engajamento,
          };
          break;
        }
      }
    }
    return {
      totalUsuarios: ordenados.length,
      limite,
      ranking,
      consultado: posicaoConsultado,
    };
  }
}

module.exports = { RedeSocial, ErroRede };
