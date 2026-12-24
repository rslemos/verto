# verto

App desktop (Electron + Angular) para acompanhar investimentos financeiros e responder perguntas que bancos e corretoras não respondem. O caso de uso principal é a importação de extratos em PDF para um banco de dados PostgreSQL local.

## Arquitetura

```
PostgreSQL (externo)
  ↕ pg (node)
Electron (main process)
  ↕ IPC tipado (ElectronApi)
Angular (renderer process)
  ↕ pdfjs-dist
PDFs de entrada
```

- **Electron**: proxy fino para o banco. Expõe `db:query`, `db:begin`, `db:end` via IPC. O máximo de lógica fica no Angular para aproveitar o HMR do Vite.
- **Angular**: toda a lógica de negócio, parsing de PDF e UI.
- **IPC como proxy de banco**: aceitável porque é um app desktop de usuário único, sem superfície de ataque externa. Conteúdo de terceiros carregado no Electron é a única ameaça; futuramente protocolo `app://` em vez de `file://`.

## TypeScript

Tipagem forte é inegociável:
- `strict: true` em todos os tsconfigs.
- Sem `any` implícito ou explícito.
- `undefined` e `null` sempre tratados explicitamente — operador `?.`, guards, ou erro deliberado.
- Prefira tipos que tornem estados inválidos irrepresentáveis.

### Dinheiro

Valor em dinheiro é `bigint` em centavos, nunca `number`. O texto do PDF ("1.234,56") vira `bigint`, e o `bigint` vira o texto do `DECIMAL` ("1234.56"), sem passar por ponto flutuante. No banco, `DECIMAL(12, 2)`.

- Por quê: a conta com ponto flutuante não é exata (`0.1 + 0.2 !== 0.3`), e a aplicação soma milhares de valores para comparar ao centavo com um documento. Com inteiros, a soma é exata.
- Basta, por ora: dinheiro tem sempre 2 casas, e as contas são somas e subtrações. Multiplicar por taxa ou dividir com arredondamento pede outra solução.
- Descartados: `decimal.js` e `big.js` (dependência cedo demais); o decimal nativo do JavaScript (proposta do TC39 parada no estágio 1, sem previsão).

## Arquitetura de PDF (stencils)

PDFs são processados por **stencils** — reconhecedores específicos por instituição/tipo de documento. A arquitetura é em camadas:

```
pdfjs-dist
  → utils.ts              (primitivas geométricas genéricas)
  → [outras camadas genéricas]
  → stencils/[instituição]/[tipo].ts   (reconhecimento + extração)
```

Cada stencil:
1. **Reconhece** se um PDF é do seu tipo (fingerprint).
2. **Extrai** os dados com rastreabilidade completa: cada valor extraído carrega sua localização no PDF (`página`, `x`, `y`, `width`, `height`) para permitir highlight lado a lado.

Dados extraídos são intermediários (vida curta, armazenados como JSON). Os dados líquidos (normalizados, perenes) vão para tabelas próprias.

## Issues

A issue é a memória que passa de uma sessão para a outra: quem começa a trabalhar nela lê o corpo e os comentários (`gh issue view N --comments`).

- Ideia nova vira issue de alto nível com o rótulo `wip`: a ideia e as decisões já tomadas, sem detalhes de implementação.
- Ao pegar uma issue `wip`, discute-se e planeja-se; o plano vai para o corpo da issue, e só então ela perde o `wip` (não no merge).
- Detalhe que muda no caminho vai editando o corpo; decisão que fecha outros caminhos vai como comentário, para ficar na história.

## Fluxo de desenvolvimento Git

- Cada issue tem sua própria branch: `issue-N` ou `issue-N-slug-curto`.
- Todo o desenvolvimento da issue acontece nessa branch até o merge em `master`.
- Antes do merge: `git rebase -x "npm test" master` para incorporar mudanças paralelas, manter histórico linear e conferir que **cada** commit da branch passa nos testes, não só o último.
- Merge sempre com `--no-ff` (padrão do `~/.gitconfig`).
- Nunca commitar diretamente em `master` — só via merge de branch de issue. Exceção: mudança pequena que não merece issue, sem planejamento (ajuste no CLAUDE.md, por exemplo), vai direto em `master`, um commit por assunto.
- Todo trabalho em qualquer branch começa atualizando com `git rebase master` — se o merge vai aposentar algum código, esse código já deve ter sido removido antes do merge.

### Filosofia de commits

Cada commit deve ser **completo e mínimo**: o repositório compila e os testes passam antes e depois; nada falta (não deixar código comentado "pra depois"), nada sobra (não incluir refatorações de oportunidade ou preparações para features futuras). O título do commit descreve o *o quê* em tempo presente; o corpo (quando necessário) explica o *porquê*. Se precisar de "e" no título, provavelmente são dois commits.

## Testes

Vitest pelo builder de testes do Angular (`ng test`): em jsdom, e os testes de componente num Chromium de verdade.

- `npm test` roda todos os testes uma vez; `npm run test:watch` roda de novo a cada mudança; `npm run test:report` abre o relatório HTML da última execução (`npm run test:report:browser`, o dos testes de componente).
- O tipo do teste vai no sufixo, conforme o que ele precisa para rodar: `x.spec.ts` não precisa de nada externo (`npm run test:unit`); `x.db.spec.ts` precisa de PostgreSQL (`npm run test:db`); `x.browser.spec.ts` precisa de navegador (`npm run test:browser`).
- O teste fica ao lado do código: `x.spec.ts` junto de `x.ts`.
- Nome de teste em português, descrevendo o comportamento observável, não a implementação (`"desfaz a transação e relança o erro quando o trabalho falha"`).
- Imports explícitos de `vitest` (`describe`, `it`, `expect`…), sem globais.
- Simulação só nas fronteiras (IPC, relógio, janela de arquivo), de preferência com fakes que funcionam em vez de mocks que conferem chamadas.
- Bug descoberto ao escrever teste: o teste que o revela entra no mesmo commit da correção.

### Testes de banco

Rodam contra PostgreSQL de verdade, sem simular o banco. `postgresDeTeste()` (em `src/testing/banco.ts`) dá a cada teste um banco próprio, `verto_test_<pid>_<n>`, clonado de `verto_test_modelo`, que é montado com os scripts de `db/` uma vez por execução.

- Teste que passa apaga o seu banco; teste que falha o deixa para investigação, com o nome na mensagem de erro.
- Cada execução começa apagando as sobras da anterior.
- Só bancos `verto_test_*` podem ser apagados pelos testes.

### Testes de componente

Toda tela que nasceu de uma issue ou de um caso de uso planejado tem teste de componente.

- Rodam no Chromium do Playwright, sem janela, numa tela 1920×1080. O navegador é baixado uma vez por máquina: `npx playwright install chromium`.
- O teste monta um hospedeiro que usa o componente como a aplicação usa, e confere o que aparece e o que o componente entrega a quem o usa.
- Elementos são achados pelo papel acessível ou pelo texto (`getByRole`, `getByText`), nunca pela estrutura HTML; cliques e teclado são de verdade; `expect.element` espera o elemento, sem `sleep`.
- Teste que falha deixa um screenshot da tela em `.vitest/`, fora do git.

## Banco de dados

Scripts SQL ficam em `db/`, fora do build da aplicação. O arquivo de migração segue o padrão `NNNN_up.sql` (ex: `0001_up.sql`). Migrações são executadas manualmente pelo desenvolvedor — a aplicação não cria nem migra o banco.

O app só abre com `VERTO_DB` definida, sem padrão:

- `npm run dev` abre em `verto_dev`, descartável: `npm run db:dev:reset` o recria do zero com os scripts de `db/`.
- `npm run prd` abre em `verto`, a produção. Ele pertence ao superusuário `postgres`, então o usuário de desenvolvimento não consegue apagá-lo.

### SQL: ANSI o máximo possível

Escreva DDL e DML em ANSI SQL sempre que possível. O projeto roda no PostgreSQL, mas o banco deve ser tratável como commodity. Regra prática:

- Prefira construções compatíveis com outros bancos open-source populares (SQLite, DuckDB, MariaDB, MySQL).
- Se for necessário sair do ANSI, marque com um comentário `-- non-ANSI` seguido da construção ofensora. Se houver equivalente próximo em outro banco, pode incluir em uma linha (curto).
- Mesmo fora do ANSI, busque a forma mais portável disponível dentro do PostgreSQL.

Exemplo de comentário aceitável:
```sql
-- non-ANSI: SERIAL (MySQL: AUTO_INCREMENT, SQLite: INTEGER PRIMARY KEY)
id SERIAL PRIMARY KEY,
```

## Código morto

**Qualquer código que não consiga ser executado em produção tem que ser apagado** — sem exceções no merge. Isso inclui:

- Código comentado ou desligado com `if (false)` ou construção semelhante.
- Callers cujo único alvo foi removido (se não há outros chamadores, o caller vai junto).
- Imports de símbolos que não são mais usados.

Entre commits da branch, código ainda sem uso é tolerável se a distância até o commit que o usa for curta. Mesmo assim, código novo nasce de preferência com seu primeiro uso em produção: fatie verticalmente, não em "componente isolado → serviço isolado → integra tudo no fim". Testes não contam como uso.

**Sem feature flags.** Feature flag é código morto disfarçado. Se uma feature não está pronta para produção, ela fica na branch até estar. Nenhuma feature flag deve existir no repositório.

## Convenções de código

- Sem comentários óbvios — só o "porquê" não-óbvio.
- Sem `console.log` em código de produção (scripts de PoC são exceção).
- scripts em `scripts/` não fazem parte da aplicação (às vezes são PoCs de desenvolvimento; mas provavelmente vão sumir antes do merge).
- Reatividade e assincronia, nesta ordem de preferência: signals (e derivados: `computed`, `input`, `model`…) antes de tudo; Observable que emite um valor só vira Promise; Promise com `async`/`await`, não `.then`.
- Português nos nomes de domínio (variáveis de negócio, comentários), inglês nas estruturas técnicas — siga o que já existe no arquivo.
