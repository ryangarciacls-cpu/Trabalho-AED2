# Relatório - Atividade Final de AED II: Rede Social Simplificada

Aluno: Ryan Garcia (trabalho individual)
Linguagem: JavaScript (Node.js), pasta `js/`
Como rodar: `node js/main.js` (confere a carga dos dados) e `node js/main.js ajuda` (lista os comandos)

## 1. O que foi feito

Foram implementadas todas as funcionalidades pedidas (3.1 a 3.6) e o bônus (3.7).

| Comando | Estrutura usada |
|---|---|
| `buscar` | tabela hash com encadeamento |
| `sugerir` | grafo (lista de adjacência) e heap |
| `comunidades` | grafo e BFS |
| `posts-entre` | árvore AVL |
| `top-seguidos`, `top-curtidos` | heap de mínimo de tamanho k |
| `ranking` | Merge Sort |
| API de linha de comando | `process.argv`, com `--json`, `ajuda` e códigos de saída |

Todas as estruturas foram feitas por mim. Não uso `Map`, `Set`, `WeakMap`, objeto como dicionário, `Array.prototype.sort()` nem bibliotecas externas. Os arquivos CSV e a `aedlib.js` não foram alterados.

Algumas decisões onde o enunciado deixa margem:

- Comunidades: cada componente conexo é uma comunidade, inclusive o usuário sem nenhuma conexão (tamanho 1). A saída mostra o total (76), quantas têm 2 ou mais usuários (18) e quantos usuários estão isolados (58).
- Desempates: no `sugerir` e no `top-seguidos`, vale a ordem alfabética do `@usuario`. No `top-curtidos`, vale o menor id do post.
- Datas invertidas em `posts-entre`: as datas são trocadas e a saída avisa isso.
- O usuário `@ana_silva` dos exemplos do enunciado não existe nos dados, então os exemplos usam outros usuários, como `@henrique_nascimento`.

## 2. Organização do código

Pasta `js/`:

- `main.js`: ponto de entrada. Carrega os dados e chama a interface.
- `aedlib.js`: biblioteca base de leitura dos CSV (não alterada).
- `cli.js`: interface de linha de comando. Lê os argumentos, valida, chama a rede e mostra o resultado em texto ou JSON.
- `rede.js`: classe `RedeSocial`. Monta as estruturas e tem um método para cada consulta. Só devolve dados, não imprime nada.
- `datas.js`: validação de datas no formato AAAA-MM-DD.
- `estruturas/tabelaHash.js`: classe `TabelaHash`.
- `estruturas/grafo.js`: classe `Grafo` (listas de adjacência, BFS, candidatos a distância 2).
- `estruturas/heap.js`: classe `Heap` (sift-up, sift-down e seleção dos k melhores).
- `estruturas/arvoreAVL.js`: classes `NoAVL` e `ArvoreAVL` (rotações e busca por intervalo).
- `estruturas/ordenador.js`: classe `OrdenadorMergeSort`.

Separação entre estruturas e interface: as classes de `estruturas/` não sabem nada de usuários, posts, terminal ou JSON. A `RedeSocial` usa essas estruturas e devolve dados simples. Só o `cli.js` lê argumentos e decide o formato da saída. Assim, mudar a interface não exige mexer nas estruturas. O caminho de uma chamada é `main.js`, depois `cli.js`, depois `rede.js`, depois `estruturas/`.

## 3. Escolhas e porquês

**Função de hash.** Hash polinomial com a regra de Horner: `h = (h * 131 + código do caractere) % 4093`, percorrendo o `@usuario`. Cada posição tem um peso diferente, então "@ab" e "@ba" dão hashes diferentes. O `%` a cada passo evita números grandes.

**Colisões e tamanho da tabela.** Uso encadeamento: cada posição guarda uma lista encadeada com as chaves que caem ali. A tabela tem 4093 posições, que é um número primo, e o fator de carga com 2000 usuários fica em 0,49. Medido nos dados: 1597 posições ocupadas, 403 colisões e maior cadeia com 5 elementos.

**Por que AVL e não lista ordenada.** Numa lista encadeada ordenada, inserir e achar o início do intervalo custam O(n). Num vetor ordenado a busca é rápida, mas inserir mantendo a ordem custa O(n). Uma árvore de busca comum pode virar uma lista se as datas chegarem em ordem. A AVL mantém a altura em O(log n) com rotações. Cada nó guarda uma data e a lista de posts dela (20000 posts viram 669 nós). A consulta por intervalo só desce pelos ramos que podem ter datas do intervalo.

**Heap de mínimo no top-k.** Para os k maiores, uso uma heap de mínimo de tamanho k. A raiz é o pior dos k escolhidos até agora. Para cada elemento, se a heap ainda não tem k itens, insiro. Senão, comparo com a raiz: se o elemento for melhor, ele troca de lugar com a raiz, e se não for, é descartado. Assim só guardo k elementos (memória O(k)) e o custo total é O(n log k), em vez de O(n log n) para ordenar tudo. A mesma ideia é usada no `sugerir`.

**Por que Merge Sort.** Ele é O(n log n) em todos os casos (o Quick Sort tem pior caso O(n^2)) e é estável. O desempate por `@usuario` está dentro do comparador, então a ordem final fica correta de qualquer forma.

**Representação do grafo.** Listas de adjacência, uma de saída (quem o usuário segue) e uma de entrada (quem segue o usuário). A rede é esparsa (15000 arestas), então isso gasta muito menos espaço que uma matriz de 2000 x 2000. As duas listas dão o número de seguidos e de seguidores em O(1) e permitem tratar o grafo como não dirigido nas comunidades.

## 4. Complexidade de cada comando

U = usuários, C = conexões, P = posts, D = datas distintas, k = parâmetro, m = resultados devolvidos.

| Comando | Complexidade | Justificativa |
|---|---|---|
| `buscar` | O(1) em média | hash com cadeias curtas |
| `sugerir` | O(S + n_cand log k) | S é a soma dos graus de saída de quem o usuário segue; a heap guarda no máximo k itens |
| `comunidades` | O(U + C + K log K) | BFS passa uma vez por vértice e aresta; depois ordena os K tamanhos |
| `posts-entre` | O(log D + m) | altura da AVL é O(log D) e a poda evita percorrer a árvore toda |
| `top-seguidos` | O(U log k) | cada usuário custa no máximo uma operação na heap de tamanho k |
| `top-curtidos` | O(P log k) | igual ao anterior, com os posts |
| `ranking` | O(U log U) | Merge Sort de todos os usuários |

## 5. Testes feitos manualmente

Carga dos dados:

```text
$ node js/main.js
Usuários carregados:  2000
Conexões carregadas:  15000
Posts carregados:     20000
```

Buscar, com usuário normal, usuário isolado e usuário inexistente:

```text
$ node js/main.js buscar @henrique_nascimento
Usuário:      @henrique_nascimento
Nome:         Henrique Nascimento
Cadastro em:  2022-10-26
Segue:        10
Seguidores:   12
Posts:        8

$ node js/main.js buscar @mariana_gomes
Usuário:      @mariana_gomes
Nome:         Mariana Gomes
Cadastro em:  2020-01-29
Segue:        0
Seguidores:   0
Posts:        13

$ node js/main.js buscar @ana_silva
Erro: O usuário @ana_silva não existe na rede.
(código de saída 1)
```

Sugerir, com caso normal, k maior que o número de candidatos e usuário isolado:

```text
$ node js/main.js sugerir @henrique_nascimento 5
Sugestões para @henrique_nascimento (k = 5):
#  Usuário            Em comum  Nome
1  @andre_martins2           2  André Martins
2  @beatriz_moreira3         2  Beatriz Moreira
3  @eduarda_rocha5           2  Eduarda Rocha
4  @mateus_pereira2          2  Mateus Pereira
5  @sofia_freitas            2  Sofia Freitas

Candidatos a distância 2: 65. Mostrando 5.

$ node js/main.js sugerir @andre_barbosa 10
Sugestões para @andre_barbosa (k = 10):
#  Usuário           Em comum  Nome
1  @gabriela_gomes          2  Gabriela Gomes
2  @isabela_santos4         1  Isabela Santos
3  @pedro_teixeira          1  Pedro Teixeira

Candidatos a distância 2: 3. Mostrando 3.
Aviso: k = 10 é maior que o número de candidatos; todos foram listados.

$ node js/main.js sugerir @mariana_gomes 5
Nenhuma sugestão para @mariana_gomes: não há candidatos a distância 2 (0 candidatos).
```

Erros no sugerir (todos terminam com código de saída 1):

```text
$ node js/main.js sugerir @henrique_nascimento abc
Erro: k deve ser um número inteiro positivo, mas recebi "abc".

$ node js/main.js sugerir @henrique_nascimento
Erro: Parâmetro(s) faltando para "sugerir": k.
```

Comunidades (resumo da saída):

```text
$ node js/main.js comunidades
Comunidades (componentes conexos): 76
  com 2 ou mais usuários: 18
  usuários totalmente isolados (comunidades de tamanho 1): 58

Tamanho de cada comunidade, da maior para a menor:
    1. 930 usuários
    2. 620 usuários
    3. 310 usuários
    4. 8 usuários
    ...
   18. 3 usuários
  +58 comunidades de 1 usuário (os isolados)
```

Posts entre datas, com intervalo normal, um único dia, intervalo sem posts e datas invertidas (a saída mostra quantos nós da AVL foram visitados):

```text
$ node js/main.js posts-entre 2025-03-01 2025-03-31
...
Total de posts encontrados: 922
(AVL: 39 de 669 nós visitados na consulta)

$ node js/main.js posts-entre 2025-05-10 2025-05-10
...
Total de posts encontrados: 41
(AVL: 3 de 669 nós visitados na consulta)

$ node js/main.js posts-entre 2030-01-01 2030-12-31
Nenhum post encontrado entre 2030-01-01 e 2030-12-31.

Total de posts encontrados: 0

$ node js/main.js posts-entre 2025-12-24 2025-12-20
Aviso: as datas estavam invertidas; usando o intervalo 2025-12-20 a 2025-12-24.
...
Total de posts encontrados: 149
```

Erro de data:

```text
$ node js/main.js posts-entre 2025-02-30 2025-03-01
Erro: Data inválida: "2025-02-30". Use o formato AAAA-MM-DD com uma data real (ex.: 2025-03-01).
(código de saída 1)
```

Teste do balanceamento da AVL: inserindo 669 datas em ordem crescente, a altura ficou em 10 (uma árvore comum teria altura 669). Com os dados reais, a árvore tem 669 nós e altura 11.

Top-seguidos e top-curtidos:

```text
$ node js/main.js top-seguidos 5
#  Usuário            Seguidores  Nome
1  @nicolas_mendes           110  Nicolas Mendes
2  @mariana_costa            109  Mariana Costa
3  @renata_pinto             109  Renata Pinto
4  @isabela_freitas3         108  Isabela Freitas
5  @larissa_moreira          108  Larissa Moreira

$ node js/main.js top-curtidos 3
#  Curtidas     ID  Autor            Data        Texto
1      2988   7571  @zeca_pinto      2025-06-16  De jogo de fim viagem livro café bom árvore cansado estruturas
2      1274  17974  @ursula_martins  2025-01-17  Sol café finalmente ontem sabe algoritmo ruim
3       789  11454  @renata_souza2   2026-06-03  Dados viagem algoritmo academia
```

Com k maior que o total (`top-seguidos 3000`), o programa lista os 2000 usuários e avisa. Com `top-seguidos -2` ou `top-curtidos 1.5`, mostra erro e sai com código 1.

Ranking:

```text
$ node js/main.js ranking --limite 5
#  Usuário              Engajamento  Seguidores  Curtidas  Nome
1  @zeca_pinto                 3012           7      2998  Zeca Pinto
2  @ursula_martins             1301           5      1291  Úrsula Martins
3  @renata_souza2               939           7       925  Renata Souza
4  @mateus_vieira               771           8       755  Mateus Vieira
5  @henrique_teixeira3          732          10       712  Henrique Teixeira

$ node js/main.js ranking --limite 3 --usuario @henrique_nascimento
...
@henrique_nascimento está na posição 927 de 2000 (engajamento 30).
```

## 6. Documentação da API de linha de comando

A interface usa só `process.argv`, sem bibliotecas externas.

| Comando | Parâmetros | O que faz |
|---|---|---|
| `buscar` | `<@usuario>` | dados do usuário |
| `sugerir` | `<@usuario> <k>` | até k sugestões a seguir |
| `comunidades` | nenhum | comunidades, tamanhos e isolados |
| `posts-entre` | `<data1> <data2>` | posts entre as datas, inclusive |
| `top-seguidos` | `<k>` | k usuários com mais seguidores |
| `top-curtidos` | `<k>` | k posts com mais curtidas |
| `ranking` | nenhum (opções `--limite N` e `--usuario @usuario`) | ranking de engajamento |
| `ajuda` | nenhum | lista comandos, parâmetros e exemplos |

A opção `--json` troca a saída por JSON válido. Exemplo:

```text
$ node js/main.js top-seguidos 2 --json
{
  "k": 2,
  "total": 2,
  "usuarios": [
    {
      "posicao": 1,
      "usuario": "@nicolas_mendes",
      "nome": "Nicolas Mendes",
      "seguidores": 110
    },
    {
      "posicao": 2,
      "usuario": "@mariana_costa",
      "nome": "Mariana Costa",
      "seguidores": 109
    }
  ]
}
```

Códigos de saída:

- 0: sucesso (inclusive consulta sem resultado, como um intervalo sem posts).
- 1: erro de uso ou de dados (comando inválido, parâmetro faltando, k não numérico, data mal formatada, usuário inexistente).
- 2: erro inesperado, como falha ao ler os arquivos.

As mensagens de erro vão para o `stderr` e dizem o que deu errado. Comando inválido mostra a ajuda completa. Com `--json`, o erro também sai em JSON, no formato `{"erro": "mensagem"}`.
