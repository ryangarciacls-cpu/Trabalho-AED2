"use strict";

/**
 * Interface de linha de comando (a "API" do programa).
 *
 * Esta camada só cuida de: ler e validar argumentos (process.argv, repassado por
 * main.js), chamar a RedeSocial e FORMATAR a resposta (texto legível ou JSON).
 * Nenhuma estrutura de dados mora aqui, e nenhuma estrutura imprime nada: a
 * separação é RedeSocial/estruturas (dados e algoritmos) <-> cli.js (apresentação).
 *
 * Códigos de saída: 0 = sucesso; 1 = erro de uso ou de dados (parâmetro faltando
 * ou inválido, usuário inexistente, comando inválido); 2 = erro inesperado.
 */

const { dataValida } = require("./datas");
const { ErroRede } = require("./rede");

/**
 * Erro de uso da linha de comando (parâmetros faltando ou inválidos, comando
 * inexistente). Pode carregar o comando envolvido, para exibir o "Uso:" certo.
 */
class ErroCli extends Error {
  /**
   * @param {string} mensagem - descrição clara do problema.
   * @param {Object|null} [comando=null] - descritor do comando envolvido (ou null).
   * @param {boolean} [mostrarAjudaCompleta=false] - se true, lista todos os comandos.
   */
  constructor(mensagem, comando = null, mostrarAjudaCompleta = false) {
    super(mensagem);
    this.name = "ErroCli";
    this.comando = comando;
    this.mostrarAjudaCompleta = mostrarAjudaCompleta;
  }
}

/**
 * Lista dos comandos disponíveis (vetor de descritores; a busca é linear, pois
 * são poucos comandos e o projeto proíbe objetos usados como dicionário).
 * `parametros` são os parâmetros posicionais obrigatórios, na ordem.
 */
const COMANDOS = [
  {
    nome: "buscar",
    parametros: ["@usuario"],
    descricao: "Mostra nome, data de cadastro, quantos segue, quantos seguidores e quantos posts.",
    exemplo: "node js/main.js buscar @henrique_nascimento",
  },
  {
    nome: "sugerir",
    parametros: ["@usuario", "k"],
    descricao: "Sugere até k pessoas a seguir (amigos de amigos), por conexões em comum.",
    exemplo: "node js/main.js sugerir @henrique_nascimento 5",
  },
  {
    nome: "comunidades",
    parametros: [],
    descricao: "Lista as comunidades (componentes conexos), seus tamanhos e os usuários isolados.",
    exemplo: "node js/main.js comunidades",
  },
  {
    nome: "posts-entre",
    parametros: ["data1", "data2"],
    descricao: "Lista os posts entre duas datas (AAAA-MM-DD, inclusive), em ordem cronológica.",
    exemplo: "node js/main.js posts-entre 2025-03-01 2025-03-31",
  },
  {
    nome: "top-seguidos",
    parametros: ["k"],
    descricao: "Os k usuários com mais seguidores.",
    exemplo: "node js/main.js top-seguidos 10",
  },
  {
    nome: "top-curtidos",
    parametros: ["k"],
    descricao: "Os k posts com mais curtidas (com autor, data e texto).",
    exemplo: "node js/main.js top-curtidos 10",
  },
  {
    nome: "ranking",
    parametros: [],
    descricao:
      "Ranking de engajamento (seguidores x 2 + curtidas dos posts). Opções: --limite N (padrão 20) e --usuario @usuario.",
    exemplo: "node js/main.js ranking --limite 20 --usuario @henrique_nascimento",
  },
  {
    nome: "ajuda",
    parametros: [],
    descricao: "Mostra esta ajuda.",
    exemplo: "node js/main.js ajuda",
  },
];

const LIMITE_PADRAO_RANKING = 20;

/**
 * Argumentos já separados: parâmetros posicionais e opções reconhecidas.
 * (Classe com campos fixos em vez de dicionário de opções.)
 */
class Argumentos {
  constructor() {
    this.posicionais = []; // parâmetros sem "--", na ordem em que apareceram
    this.json = false; // --json
    this.limite = null; // texto após --limite (ou null)
    this.usuario = null; // texto após --usuario (ou null)
  }
}

/**
 * Procura um comando pelo nome.
 * @param {string} nome - texto digitado pela pessoa.
 * @returns {Object|null} descritor do comando, ou null se não existir.
 */
function buscarComando(nome) {
  for (let i = 0; i < COMANDOS.length; i++) {
    if (COMANDOS[i].nome === nome) return COMANDOS[i];
  }
  return null;
}

/**
 * Monta a linha "Uso:" de um comando, ex.: "node js/main.js sugerir <@usuario> <k> [--json]".
 * @param {Object} comando - descritor do comando.
 * @returns {string} texto de uso.
 */
function textoUso(comando) {
  let uso = `node js/main.js ${comando.nome}`;
  for (let i = 0; i < comando.parametros.length; i++) {
    uso += ` <${comando.parametros[i]}>`;
  }
  if (comando.nome === "ranking") uso += " [--limite N] [--usuario @usuario]";
  if (comando.nome !== "ajuda") uso += " [--json]";
  return uso;
}

/**
 * Texto completo de ajuda: todos os comandos, parâmetros, opções e um exemplo de cada.
 * @returns {string} ajuda formatada.
 */
function textoAjuda() {
  let texto = "Rede Social (AED II) - consultas por linha de comando\n\n";
  texto += "Uso: node js/main.js <comando> [parâmetros] [opções]\n\nComandos:\n";
  for (let i = 0; i < COMANDOS.length; i++) {
    const c = COMANDOS[i];
    texto += `  ${textoUso(c)}\n`;
    texto += `      ${c.descricao}\n`;
    texto += `      Exemplo: ${c.exemplo}\n\n`;
  }
  texto += "Opções:\n";
  texto += "  --json            troca a saída legível por JSON válido (todos os comandos de consulta)\n";
  texto += "  --limite N        quantos colocados mostrar no ranking (padrão 20)\n";
  texto += "  --usuario @nome   no ranking, informa também a posição desse usuário\n\n";
  texto += "Códigos de saída: 0 = sucesso; 1 = erro de uso/dados; 2 = erro inesperado.\n";
  return texto;
}

/**
 * Lê o valor de uma opção que exige valor, aceitando "--opcao valor" e "--opcao=valor".
 * @param {string[]} tokens - todos os argumentos após o comando.
 * @param {number} indice - posição do token da opção.
 * @param {string} nomeOpcao - ex.: "--limite".
 * @param {Object} comando - comando em execução (para a mensagem de erro).
 * @returns {{valor:string, proximoIndice:number}} valor lido e onde continuar.
 * @throws {ErroCli} se o valor estiver ausente.
 */
function lerValorDaOpcao(tokens, indice, nomeOpcao, comando) {
  const token = tokens[indice];
  if (token.length > nomeOpcao.length && token[nomeOpcao.length] === "=") {
    return { valor: token.slice(nomeOpcao.length + 1), proximoIndice: indice };
  }
  if (indice + 1 >= tokens.length) {
    throw new ErroCli(`A opção ${nomeOpcao} precisa de um valor.`, comando);
  }
  return { valor: tokens[indice + 1], proximoIndice: indice + 1 };
}

/**
 * Separa parâmetros posicionais de opções (--json, --limite, --usuario).
 * Opções podem aparecer em qualquer posição.
 * @param {string[]} tokens - argumentos após o nome do comando.
 * @param {Object} comando - comando em execução.
 * @returns {Argumentos} argumentos separados.
 * @throws {ErroCli} para opção desconhecida, repetida sem valor ou fora do comando certo.
 */
function lerArgumentos(tokens, comando) {
  const args = new Argumentos();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === "--json") {
      args.json = true;
    } else if (token === "--limite" || token.startsWith("--limite=")) {
      const lido = lerValorDaOpcao(tokens, i, "--limite", comando);
      args.limite = lido.valor;
      i = lido.proximoIndice;
    } else if (token === "--usuario" || token.startsWith("--usuario=")) {
      const lido = lerValorDaOpcao(tokens, i, "--usuario", comando);
      args.usuario = lido.valor;
      i = lido.proximoIndice;
    } else if (token.startsWith("--")) {
      throw new ErroCli(`Opção desconhecida: ${token}.`, comando);
    } else {
      args.posicionais.push(token);
    }
  }
  if (comando.nome !== "ranking" && args.limite !== null) {
    throw new ErroCli("A opção --limite só vale para o comando ranking.", comando);
  }
  if (comando.nome !== "ranking" && args.usuario !== null) {
    throw new ErroCli("A opção --usuario só vale para o comando ranking.", comando);
  }
  return args;
}

/**
 * Confere se a quantidade de parâmetros posicionais é a esperada.
 * @param {Argumentos} args - argumentos lidos.
 * @param {Object} comando - comando em execução.
 * @throws {ErroCli} se faltar ou sobrar parâmetro.
 */
function validarQuantidadeDeParametros(args, comando) {
  const esperados = comando.parametros.length;
  if (args.posicionais.length < esperados) {
    const faltando = comando.parametros.slice(args.posicionais.length).join(", ");
    throw new ErroCli(`Parâmetro(s) faltando para "${comando.nome}": ${faltando}.`, comando);
  }
  if (args.posicionais.length > esperados) {
    throw new ErroCli(
      `Parâmetros demais para "${comando.nome}": esperado(s) ${esperados}, recebido(s) ${args.posicionais.length}.`,
      comando
    );
  }
}

/**
 * Valida o formato de um @usuario (precisa começar com "@" e ter nome).
 * @param {string} texto - valor informado.
 * @param {Object} comando - comando em execução.
 * @returns {string} o próprio texto, se válido.
 * @throws {ErroCli} se o formato for inválido.
 */
function validarUsuario(texto, comando) {
  if (texto.length < 2 || texto[0] !== "@") {
    throw new ErroCli(
      `Usuário inválido: "${texto}". Informe o @usuario começando com "@" (ex.: @henrique_nascimento).`,
      comando
    );
  }
  return texto;
}

/**
 * Converte um texto em inteiro positivo (>= 1).
 * @param {string} texto - valor informado.
 * @param {string} nome - nome do parâmetro, para a mensagem de erro (ex.: "k").
 * @param {Object} comando - comando em execução.
 * @returns {number} o inteiro.
 * @throws {ErroCli} se não for um inteiro positivo.
 */
function lerInteiroPositivo(texto, nome, comando) {
  if (!/^\d+$/.test(texto) || !Number.isSafeInteger(Number(texto)) || Number(texto) < 1) {
    throw new ErroCli(`${nome} deve ser um número inteiro positivo, mas recebi "${texto}".`, comando);
  }
  return Number(texto);
}

/**
 * Valida uma data AAAA-MM-DD.
 * @param {string} texto - valor informado.
 * @param {Object} comando - comando em execução.
 * @returns {string} a própria data, se válida.
 * @throws {ErroCli} se a data for mal formatada ou não existir.
 */
function validarData(texto, comando) {
  if (!dataValida(texto)) {
    throw new ErroCli(
      `Data inválida: "${texto}". Use o formato AAAA-MM-DD com uma data real (ex.: 2025-03-01).`,
      comando
    );
  }
  return texto;
}

// ---------------------------------------------------------------------------
// Formatação de saída
// ---------------------------------------------------------------------------

/**
 * Monta uma tabela de texto com colunas alinhadas. A última coluna não recebe
 * preenchimento (pode ser um texto longo).
 * @param {string[]} cabecalhos - títulos das colunas.
 * @param {Array<Array<string|number>>} linhas - células de cada linha.
 * @param {boolean[]} aDireita - para cada coluna, true se deve alinhar à direita (números).
 * @returns {string} tabela com quebra de linha ao final de cada linha.
 */
function montarTabela(cabecalhos, linhas, aDireita) {
  const larguras = [];
  for (let c = 0; c < cabecalhos.length; c++) {
    let maior = cabecalhos[c].length;
    for (let l = 0; l < linhas.length; l++) {
      const tamanho = String(linhas[l][c]).length;
      if (tamanho > maior) maior = tamanho;
    }
    larguras.push(maior);
  }
  const formatarLinha = (celulas) => {
    let texto = "";
    for (let c = 0; c < celulas.length; c++) {
      const celula = String(celulas[c]);
      const ultima = c === celulas.length - 1;
      if (ultima) {
        texto += celula;
      } else {
        texto += (aDireita[c] ? celula.padStart(larguras[c]) : celula.padEnd(larguras[c])) + "  ";
      }
    }
    return texto + "\n";
  };
  let saida = formatarLinha(cabecalhos);
  for (let l = 0; l < linhas.length; l++) {
    saida += formatarLinha(linhas[l]);
  }
  return saida;
}

/**
 * @param {number} n - quantidade.
 * @param {string} singular - palavra no singular.
 * @param {string} plural - palavra no plural.
 * @returns {string} "1 usuário" / "2 usuários".
 */
function contar(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** @param {Object} d - resultado de RedeSocial.buscarPerfil. @returns {string} texto. */
function textoPerfil(d) {
  let t = `Usuário:      ${d.usuario}\n`;
  t += `Nome:         ${d.nome}\n`;
  t += `Cadastro em:  ${d.dataCadastro}\n`;
  t += `Segue:        ${d.segue}\n`;
  t += `Seguidores:   ${d.seguidores}\n`;
  t += `Posts:        ${d.posts}\n`;
  return t;
}

/** @param {Object} d - resultado de RedeSocial.sugerir. @returns {string} texto. */
function textoSugestoes(d) {
  if (d.sugestoes.length === 0) {
    return `Nenhuma sugestão para ${d.usuario}: não há candidatos a distância 2 (0 candidatos).\n`;
  }
  let t = `Sugestões para ${d.usuario} (k = ${d.k}):\n`;
  const linhas = [];
  for (let i = 0; i < d.sugestoes.length; i++) {
    const s = d.sugestoes[i];
    linhas.push([s.posicao, s.usuario, s.emComum, s.nome]);
  }
  t += montarTabela(["#", "Usuário", "Em comum", "Nome"], linhas, [true, false, true, false]);
  t += `\nCandidatos a distância 2: ${d.totalCandidatos}. Mostrando ${d.sugestoes.length}.\n`;
  if (d.k > d.totalCandidatos) {
    t += `Aviso: k = ${d.k} é maior que o número de candidatos; todos foram listados.\n`;
  }
  return t;
}

/** @param {Object} d - resultado de RedeSocial.comunidades. @returns {string} texto. */
function textoComunidades(d) {
  let t = `Comunidades (componentes conexos): ${d.totalComunidades}\n`;
  t += `  com 2 ou mais usuários: ${d.comunidadesComVariosUsuarios}\n`;
  t += `  usuários totalmente isolados (comunidades de tamanho 1): ${d.usuariosIsolados}\n\n`;
  t += "Tamanho de cada comunidade, da maior para a menor:\n";
  let numero = 0;
  for (let i = 0; i < d.tamanhos.length; i++) {
    if (d.tamanhos[i] > 1) {
      numero++;
      t += `  ${String(numero).padStart(3)}. ${contar(d.tamanhos[i], "usuário", "usuários")}\n`;
    }
  }
  if (d.usuariosIsolados > 0) {
    t += `  +${d.usuariosIsolados} comunidades de 1 usuário (os isolados)\n`;
  }
  return t;
}

/** @param {Object} d - resultado de RedeSocial.postsEntre. @returns {string} texto. */
function textoPosts(d) {
  let t = "";
  if (d.datasInvertidas) {
    t += `Aviso: as datas estavam invertidas; usando o intervalo ${d.inicio} a ${d.fim}.\n`;
  }
  if (d.total === 0) {
    t += `Nenhum post encontrado entre ${d.inicio} e ${d.fim}.\n`;
  } else {
    t += `Posts entre ${d.inicio} e ${d.fim} (inclusive), em ordem cronológica:\n`;
    const linhas = [];
    for (let i = 0; i < d.posts.length; i++) {
      const p = d.posts[i];
      linhas.push([p.data, p.id, p.autor, p.curtidas, p.texto]);
    }
    t += montarTabela(["Data", "ID", "Autor", "Curtidas", "Texto"], linhas, [false, true, false, true, false]);
  }
  t += `\nTotal de posts encontrados: ${d.total}\n`;
  t += `(AVL: ${d.nosVisitados} de ${d.totalNosArvore} nós visitados na consulta)\n`;
  return t;
}

/** @param {Object} d - resultado de RedeSocial.topSeguidos. @returns {string} texto. */
function textoTopSeguidos(d) {
  let t = `Top ${d.total} usuários com mais seguidores (k = ${d.k}):\n`;
  const linhas = [];
  for (let i = 0; i < d.usuarios.length; i++) {
    const u = d.usuarios[i];
    linhas.push([u.posicao, u.usuario, u.seguidores, u.nome]);
  }
  t += montarTabela(["#", "Usuário", "Seguidores", "Nome"], linhas, [true, false, true, false]);
  if (d.k > d.total) {
    t += `\nAviso: k = ${d.k} é maior que o total de usuários (${d.total}); todos foram listados.\n`;
  }
  return t;
}

/** @param {Object} d - resultado de RedeSocial.topCurtidos. @returns {string} texto. */
function textoTopCurtidos(d) {
  let t = `Top ${d.total} posts com mais curtidas (k = ${d.k}):\n`;
  const linhas = [];
  for (let i = 0; i < d.posts.length; i++) {
    const p = d.posts[i];
    linhas.push([p.posicao, p.curtidas, p.id, p.autor, p.data, p.texto]);
  }
  t += montarTabela(
    ["#", "Curtidas", "ID", "Autor", "Data", "Texto"],
    linhas,
    [true, true, true, false, false, false]
  );
  if (d.k > d.total) {
    t += `\nAviso: k = ${d.k} é maior que o total de posts (${d.total}); todos foram listados.\n`;
  }
  return t;
}

/** @param {Object} d - resultado de RedeSocial.ranking. @returns {string} texto. */
function textoRanking(d) {
  let t = `Ranking de engajamento (seguidores x 2 + curtidas) - ${d.ranking.length} de ${d.totalUsuarios} usuários:\n`;
  const linhas = [];
  for (let i = 0; i < d.ranking.length; i++) {
    const r = d.ranking[i];
    linhas.push([r.posicao, r.usuario, r.engajamento, r.seguidores, r.curtidas, r.nome]);
  }
  t += montarTabela(
    ["#", "Usuário", "Engajamento", "Seguidores", "Curtidas", "Nome"],
    linhas,
    [true, false, true, true, true, false]
  );
  if (d.consultado !== null) {
    t += `\n${d.consultado.usuario} está na posição ${d.consultado.posicao} de ${d.totalUsuarios} (engajamento ${d.consultado.engajamento}).\n`;
  }
  return t;
}

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------

/**
 * Valida os argumentos de um comando de consulta, executa a consulta na rede e
 * devolve a saída (texto ou JSON). A rede só é construída (obterRede) depois
 * que TODOS os argumentos foram validados.
 *
 * @param {Object} comando - descritor do comando.
 * @param {Argumentos} args - argumentos já separados.
 * @param {function(): RedeSocial} obterRede - fábrica da rede (carrega os dados).
 * @returns {string} saída pronta para imprimir.
 * @throws {ErroCli|ErroRede} para parâmetros inválidos ou usuário inexistente.
 */
function executarConsulta(comando, args, obterRede) {
  const p = args.posicionais;
  let usuario = null;
  let k = 0;
  let data1 = null;
  let data2 = null;
  let limite = LIMITE_PADRAO_RANKING;
  let usuarioRanking = null;

  // 1) Validação completa, sem tocar nos dados.
  switch (comando.nome) {
    case "buscar":
      usuario = validarUsuario(p[0], comando);
      break;
    case "sugerir":
      usuario = validarUsuario(p[0], comando);
      k = lerInteiroPositivo(p[1], "k", comando);
      break;
    case "posts-entre":
      data1 = validarData(p[0], comando);
      data2 = validarData(p[1], comando);
      break;
    case "top-seguidos":
    case "top-curtidos":
      k = lerInteiroPositivo(p[0], "k", comando);
      break;
    case "ranking":
      if (args.limite !== null) limite = lerInteiroPositivo(args.limite, "--limite", comando);
      if (args.usuario !== null) usuarioRanking = validarUsuario(args.usuario, comando);
      break;
    default:
      break;
  }

  // 2) Consulta e formatação.
  const rede = obterRede();
  let dados;
  let texto;
  switch (comando.nome) {
    case "buscar":
      dados = rede.buscarPerfil(usuario);
      texto = textoPerfil(dados);
      break;
    case "sugerir":
      dados = rede.sugerir(usuario, k);
      texto = textoSugestoes(dados);
      break;
    case "comunidades":
      dados = rede.comunidades();
      texto = textoComunidades(dados);
      break;
    case "posts-entre":
      dados = rede.postsEntre(data1, data2);
      texto = textoPosts(dados);
      break;
    case "top-seguidos":
      dados = rede.topSeguidos(k);
      texto = textoTopSeguidos(dados);
      break;
    case "top-curtidos":
      dados = rede.topCurtidos(k);
      texto = textoTopCurtidos(dados);
      break;
    default: // ranking
      dados = rede.ranking(limite, usuarioRanking);
      texto = textoRanking(dados);
      break;
  }
  return args.json ? JSON.stringify(dados, null, 2) + "\n" : texto;
}

/**
 * Processa a linha de comando completa.
 * @param {string[]} argv - argumentos do usuário (process.argv sem "node" e o script).
 * @param {function(): RedeSocial} obterRede - fábrica da rede.
 * @returns {string} saída de sucesso.
 * @throws {ErroCli|ErroRede} em caso de erro de uso ou de dados.
 */
function processar(argv, obterRede) {
  const primeiro = argv[0];
  if (primeiro === "ajuda" || primeiro === "--ajuda" || primeiro === "-h" || primeiro === "--help") {
    return textoAjuda();
  }
  const comando = buscarComando(primeiro);
  if (comando === null) {
    throw new ErroCli(`Comando inválido: "${primeiro}".`, null, true);
  }
  const args = lerArgumentos(argv.slice(1), comando);
  validarQuantidadeDeParametros(args, comando);
  return executarConsulta(comando, args, obterRede);
}

/**
 * Ponto de entrada da interface: executa o comando e devolve o que deve ser
 * escrito em stdout/stderr e o código de saída. Não escreve nada por conta
 * própria (quem imprime e encerra o processo é o main.js).
 *
 * Com --json, mensagens de erro também saem em JSON ({"erro": "..."}) no stderr.
 *
 * @param {string[]} argv - argumentos do usuário.
 * @param {function(): RedeSocial} obterRede - fábrica da rede (carrega os dados sob demanda).
 * @returns {{codigo:number, saida:string, erro:string}} resultado da execução.
 */
function executar(argv, obterRede) {
  let erroEmJson = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--json") erroEmJson = true;
  }
  try {
    return { codigo: 0, saida: processar(argv, obterRede), erro: "" };
  } catch (e) {
    let mensagem;
    let codigo = 1;
    let complemento = "";
    if (e instanceof ErroCli) {
      mensagem = e.message;
      if (e.mostrarAjudaCompleta) {
        complemento = "\n" + textoAjuda();
      } else if (e.comando !== null) {
        complemento = `Uso:     ${textoUso(e.comando)}\nExemplo: ${e.comando.exemplo}\n`;
      }
    } else if (e instanceof ErroRede) {
      mensagem = e.message;
    } else {
      codigo = 2;
      mensagem = `Erro inesperado: ${e.message}`;
    }
    if (erroEmJson) {
      return { codigo, saida: "", erro: JSON.stringify({ erro: mensagem }) + "\n" };
    }
    return { codigo, saida: "", erro: `Erro: ${mensagem}\n${complemento}` };
  }
}

module.exports = { executar, ErroCli, COMANDOS };
