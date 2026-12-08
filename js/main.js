/*
 * Atividade Final - AED II - Rede Social
 * Ponto de entrada em JavaScript (Node.js).
 *
 * Organização do código:
 *   js/aedlib.js            biblioteca base: leitura dos CSVs (não alterar)
 *   js/estruturas/          estruturas de dados feitas à mão, uma por arquivo:
 *                             tabelaHash.js, heap.js, arvoreAVL.js, grafo.js, ordenador.js
 *   js/rede.js              RedeSocial: monta as estruturas e implementa as consultas
 *   js/cli.js               interface de linha de comando (argumentos e formatação)
 *   js/datas.js             validação de datas AAAA-MM-DD
 *
 * Uso:
 *   node js/main.js                 mostra quantos registros foram carregados
 *   node js/main.js ajuda           lista todos os comandos
 *   node js/main.js <comando> ...   executa uma consulta (veja "ajuda")
 */
const aedlib = require("./aedlib"); // biblioteca base do projeto (obrigatória - não remova)
const { RedeSocial } = require("./rede");
const { executar } = require("./cli");

/**
 * Carrega os CSVs com a aedlib e constrói todas as estruturas da rede.
 * @returns {RedeSocial} rede pronta para consultas.
 */
function carregarRede() {
  // usuarios:   [id, usuario, nome, data_cadastro]
  // seguidores: [seguidor, seguido]
  // posts:      [id, autor, data, curtidas, texto]
  const [usuarios, seguidores, posts] = aedlib.socialCarregarDados();
  return new RedeSocial(usuarios, seguidores, posts);
}

/** Sem argumentos: confere a carga dos dados. Com argumentos: executa o comando. */
function main() {
  // Se quem lê a saída fechar o pipe (ex.: "... | head"), encerra em silêncio em vez
  // de mostrar um stack trace de EPIPE.
  process.stdout.on("error", (erro) => {
    if (erro.code === "EPIPE") process.exit(0);
    throw erro;
  });

  const argumentos = process.argv.slice(2);

  if (argumentos.length === 0) {
    const [usuarios, seguidores, posts] = aedlib.socialCarregarDados();
    console.log(`Usuários carregados:  ${usuarios.length}`);
    console.log(`Conexões carregadas:  ${seguidores.length}`);
    console.log(`Posts carregados:     ${posts.length}`);
    console.log('\nUse "node js/main.js ajuda" para ver os comandos disponíveis.');
    return;
  }

  const resultado = executar(argumentos, carregarRede);
  if (resultado.saida !== "") {
    process.stdout.write(resultado.saida);
  }
  if (resultado.codigo !== 0) {
    // Encerra com código diferente de 0 só depois de a mensagem ser escrita por completo.
    process.stderr.write(resultado.erro, () => process.exit(resultado.codigo));
  }
}

main();
