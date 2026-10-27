# Spec — Grimório: "Enviar ao chat" completo e links cruzados

**Sistema:** Ordem Paranormal v2 Classic · Foundry VTT 14 · **Status:** **Fases 1 e 2 implementadas e verificadas ao vivo (26/10/2026)** · continua a [spec do Grimório](arquivo/spec-grimorio-do-jogador.md) (Fases 1 a 3 prontas)
**Código que será tocado:** `module/applications/grimoire-app.mjs` (`#sendChat`, leitura), `module/helpers/grimoire-links.mjs`, `grimoire-reading.mjs`, `grimoire.mjs` (ouvinte `.op-gr-link`, hook do chat), `templates/apps/grimoire-reading.hbs`, `css/grimoire.css`, `lang/*.json`.

## 1. Problema

**1.1 O chat manda um resumo, não o item.** Hoje "Enviar ao chat" (`#sendChat`) monta um cartão com nome, uma linha de subtítulo ("2º círculo · Sangue") e `entry.summary` cortado em 160 caracteres. O jogador que quer mostrar um ritual à mesa não consegue: faltam execução, alcance, alvo, duração, resistência, o custo e, principalmente, as três formas do ritual (**Básico**, **Discente**, **Verdadeiro**), cada uma com o custo próprio. Quem lê no chat tem de abrir o Grimório para saber o que o ritual faz.

**1.2 Os termos do jogo no texto não levam a lugar nenhum.** A leitura já separa as formas e já tem os chips "Veja também" no rodapé, mas no corpo do texto a palavra "pasmo" é só texto. Se um ritual deixa o alvo *Pasmo*, o jogador tem de copiar a palavra, ir à aba Condições e buscar. Só os cartões do sistema (GR-43) e o texto das condições ligam condições; rituais, poderes e o chat enviado não.

## 2. Parte A — Cartão completo no chat

### A.1 Conteúdo por tipo de item

O cartão é **o item inteiro, em blocos com título**, na ordem abaixo. Bloco sem dado some (sem "—"), como já é a faixa de dados na leitura.

**Ritual**

| Bloco | Conteúdo |
| --- | --- |
| Cabeçalho | arte, nome (link para o Grimório), "Nº círculo · Elemento", fonte (Livro / Sobrevivendo ao Horror) |
| **Dados** | Execução, Alcance, Alvo/Área, Duração, Resistência (as mesmas células de `ritualFactCells`) |
| **Efeito básico** | texto da forma Básica + **custo total** ("3 PE" ou "3 PD", ver A.2) |
| **Discente** | só se o ritual tem; texto, **custo total** e o adicional ("5 PE (+2)"), círculo exigido e afinidade quando houver |
| **Verdadeiro** | idem |

Os nomes dos blocos são os que o jogador já vê nas abas da leitura: **Básico, Discente, Verdadeiro**. O pedido do usuário ("efeito normal, efeito verdadeiro e discente") vira esses três; "normal" é o **Básico**. Os dados saem de `ritualFactCells` e `ritualForms`, as mesmas funções da leitura: o chat e o Grimório não podem divergir.

**Poder** (classe, trilha, origem, geral, paranormal): cabeçalho com o tipo ("Poder de trilha · Ocultista"), **Requisito** (texto lido do item), **Custo** quando o poder tem custo em PE/PD (e o custo por uso, se houver), **Efeito** (texto inteiro).

**Condição:** **Regra** (a linha curta do sistema, `shortConditionRule`), **Descrição / Efeitos / Como remover** com os blocos que `conditionBlocks` já extrai do livro (só os que o texto tem), **Veja também**.

**Perícia:** descrição inteira, atributo-base e se exige treino.

**Maldição:** mesmo cartão de hoje + efeito e a quem se aplica.

### A.2 Custo em PD

A regra "Jogando sem Sanidade" (`globalPlayingWithoutSanity`) troca **PE por PD**. O cartão usa a mesma unidade que a leitura (`resource` já calculado em `grimoire-app.mjs`): cada forma mostra o custo gasto **na unidade da mesa**, ex.: `Básico · 3 PD`, `Discente · 5 PD (+2)`, `Verdadeiro · 9 PD (+6)`. Se o círculo não tem custo base conhecido, mostra só o adicional ("+2 PD"). O texto do livro dentro das formas não é reescrito (a leitura também não faz isso).

### A.3 Aparência e comportamento

- Um único `div.op-gr-card` com seções `<section class="op-gr-card-block">` e título em caixa-alta pequena (**DADOS · EFEITO BÁSICO · DISCENTE · VERDADEIRO**), cores do elemento do ritual (`grimoire-colors.mjs`). Mesmo visual escuro/pergaminho do chat do sistema; sem cartão dentro de cartão.
- **Cartão longo recolhe**: Discente e Verdadeiro vêm recolhidos (`<details>`) quando o texto passa de ~400 caracteres, com o título e o custo sempre visíveis; clicar abre. O Básico e os Dados ficam sempre abertos.
- O botão "Enviar ao chat" continua com as duas saídas (todos / só o Mestre, sussurro). **Nova escolha, no mesmo menu: "Só a forma que estou lendo"** (Básico, Discente ou Verdadeiro, a aba ativa na leitura), para o jogador que quer mostrar só aquilo. Padrão: cartão completo.
- O nome continua um `@UUID[...]` (abre a ficha do item para quem pode) e o cartão ganha o botão "Abrir no Grimório" (`.op-gr-link`).
- Texto de item vem do compêndio, não do usuário, mas continua passando por `escapeHtml` nos campos montados; o corpo das formas entra como texto limpo (`plainText`) e depois recebe os links da Parte B.
- Mensagem de chat muito grande: o cartão de ritual completo fica abaixo de ~6 KB; nenhum texto é cortado com "…" (hoje corta em 160).

### A.4 Onde a lógica fica

Nova função pura `buildChatCard(entry, { forms, cells, resource, onlyForm })` em `grimoire-reading.mjs` (ou `grimoire-chat.mjs` novo, se passar de ~80 linhas), que devolve uma estrutura `{ header, blocks: [{ key, title, cost, text, collapsed }] }`; um segundo passo gera o HTML. `#sendChat` só chama as duas e envia. Assim a montagem é testável sem o Foundry (padrão dos outros `grimoire-*.mjs`).

## 3. Parte B — Links cruzados entre os itens do Grimório

### B.1 O que vira link

Em **qualquer texto de item exibido pelo Grimório e no cartão do chat**, o nome inteiro de:

1. **condição do livro** (Pasmo, Abalado, Sangrando, Paralisado… as 37, mais as formas flexionadas que o índice já reconhece);
2. **ritual** ("Paradoxo", "Cicatrização");
3. **poder** (por nome inteiro; só quando o nome tem 2+ palavras ou 6+ letras, para não ligar palavras comuns);
4. **perícia** ("Ocultismo", "Vontade" — só quando aparece como nome de teste, p. ex. "teste de Vontade"; ver B.4).

vira o mesmo `<a class="op-gr-link">` que já existe (`grimoireLinkHtml`). Reaproveita `splitConditionMentions` (que já evita "vulnerável **a** sangue" virar condição) e o `findByName`; a novidade é estender a mesma varredura a rituais, poderes e perícias e **aplicá-la ao corpo da leitura** (hoje só os chips de rodapé e as condições têm isso).

### B.2 Para onde o clique vai ("a parte do efeito")

- Clicar em **Pasmo** (ou outra condição) abre a **aba Condições no item** e **rola até o bloco "Efeitos"** da condição, destacando-o por ~1,5 s (`:target`/classe `op-gr-flash`). Se a condição não tem bloco "Efeitos" no texto do livro, vai ao topo, onde fica a regra curta.
- Clicar em ritual, poder ou perícia abre a aba e o item, como hoje.
- O **ouvinte `.op-gr-link` único** (`grimoire.mjs`) atende o link vindo de qualquer lugar: janela do Grimório, ficha, chat, diários. O link ganha `data-grimoire-section="effects"` para o alvo da rolagem; sem o atributo, comportamento atual.
- **Voltar:** abrir um link dentro do Grimório empilha o item anterior; botão "← Voltar" e `Alt+←` voltam à leitura de onde o jogador veio (ritual → Pasmo → de volta ao ritual, na mesma forma/aba). Pilha de até 20 itens, zerada ao fechar a janela. No layout empilhado o botão Voltar existente (GR-22) serve de base.
- Item que o jogador "não pode ver" (oculto pelo Mestre, `hidden`) **não vira link**; fica texto comum. Link que não acha o item (compêndio mudou) mostra um aviso curto e não quebra a leitura.

### B.3 Aparência do link

Sublinhado pontilhado na cor do tipo (condição = cor da categoria, ritual = cor do elemento), ícone de livro só no cartão do chat (na leitura o ícone poluiria o texto), `cursor: pointer`, foco visível por teclado (Enter/Espaço, já tratados), `title` com a regra de uma linha da condição ("Pasmo: não pode fazer ações, exceto reações…") como dica ao passar o mouse.

### B.4 Regras de segurança contra falso positivo

- Casamento por **nome inteiro**, sem acento e sem diferenciar maiúscula; plural/gênero só para as condições que o índice já mapeia (`KNOWN_CONDITIONS`).
- Cada nome vira link **só na primeira ocorrência de cada parágrafo** (evita um texto cheio de azul); o nome do próprio item nunca vira link para si mesmo.
- Lista de exclusão (`LINK_STOPWORDS`) para nomes que coincidem com palavras comuns do português quando soltos; começa vazia e cresce com os falsos positivos que o teste de varredura achar (ver §6).
- Perícia só liga em contexto de teste ("teste de X", "X (DT …)", "perícia X"), nunca a palavra solta.
- O cartão do chat segue a regra atual: texto digitado por jogador não é varrido (hook de `renderChatMessageHTML` já filtra por conter HTML); o cartão do Grimório e o dos sistemas são.

### B.5 O que não muda

Enrichers `@Condicao`/`@Ritual` (o Mestre continua escrevendo links à mão); chips "Veja também" (ficam como resumo no rodapé, agora sem duplicar o que já está clicável no texto, mantendo só os do índice reverso para condições); cartão "recebe a condição" (GR-43).

## 4. Requisitos

| ID | Requisito | Fase |
| --- | --- | --- |
| GR-70 | Cartão de **ritual** no chat com Dados + Básico + Discente + Verdadeiro, cada forma com o título e o **custo total** | 1 |
| GR-71 | Custo na **unidade da mesa** (PE ou PD, `globalPlayingWithoutSanity`), e o adicional de cada forma | 1 |
| GR-72 | Cartão de **poder** (requisito, custo, efeito), **condição** (regra + blocos do livro) e **perícia** completos, sem corte em 160 caracteres | 1 |
| GR-73 | "Só a forma que estou lendo" no menu de envio; padrão = cartão completo; sussurro ao Mestre mantido | 1 |
| GR-74 | Formas longas recolhidas (`<details>`) com título e custo visíveis | 1 |
| GR-75 | Montagem do cartão em função pura (`buildChatCard`), com a mesma fonte de dados da leitura | 1 |
| GR-76 | Links no **corpo** da leitura (condição, ritual, poder, perícia), primeira ocorrência por parágrafo | 2 |
| GR-77 | Links nos **textos das formas dentro do cartão do chat** | 2 |
| GR-78 | Clique em condição abre a aba Condições e **rola até o bloco "Efeitos"** com destaque; `data-grimoire-section` | 2 |
| GR-79 | Pilha de navegação com **Voltar** (botão e `Alt+←`) que volta ao item, à aba e à forma anteriores | 2 |
| GR-80 | Dica (`title`) com a regra curta ao passar o mouse sobre o link de condição | 2 |
| GR-81 | Itens ocultos pelo Mestre e perícias fora de contexto de teste não viram link; nome do próprio item nunca liga a si | 2 |
| GR-82 | Textos em pt-BR e en (`lang/`), `lang-check` verde | 1 e 2 |

## 5. Decisões a confirmar

| # | Pergunta | Recomendação |
| --- | --- | --- |
| D1 | "Efeito normal" é o **Básico**? | Sim; o cartão usa Básico / Discente / Verdadeiro, igual às abas da leitura |
| D2 | Mostrar o custo de cada forma como total ou só o adicional? | Total em destaque e o adicional entre parênteses |
| D3 | Cartão completo com formas recolhidas, ou tudo aberto? | Recolher só o que passa de ~400 caracteres |
| D4 | Ligar poderes e perícias, ou só condições e rituais? | Todos os quatro, com as travas da B.4; poderes/perícias saem se o teste achar falso positivo demais |
| D5 | Clique em condição abrir na janela já aberta ou numa segunda? | Mesma janela, com Voltar |

## 6. Plano de testes (regra do projeto: spec + testes, conferir tudo na atualização)

**Unitários (sem Foundry), arquivos novos `grimoire-chat.test.mjs` e ampliação de `grimoire-links.test.mjs`:**

1. `buildChatCard` de um ritual com as três formas: blocos na ordem, custos 3/5/9 de um 1º-3º círculo; ritual só com Básico: sem Discente/Verdadeiro; bloco vazio some.
2. Unidade: `resource: "PD"` troca PE por PD no custo e no texto das formas; `PE` mantém.
3. `onlyForm: "student"` devolve só o cabeçalho + Dados + Discente.
4. Poder (requisito + custo), condição (blocos Efeitos/Como remover) e perícia: sem "…" de corte.
5. Escape de HTML em todos os campos montados.
6. Links: "deixa o alvo pasmo" liga Pasmo; "vulnerável a sangue" não liga; primeira ocorrência por parágrafo; o próprio item não liga; item `hidden` não liga; "teste de Vontade" liga a perícia e "sua vontade" não.
7. **Varredura de falsos positivos sobre o índice real** (os ~450 itens): lista quantos links cada item gera e falha se algum item passar de um teto (ex.: 12) ou se um nome de `LINK_STOPWORDS` aparecer como link; saída em relatório para ajuste da lista.
8. `npm test`, `npm run render-check` (templates da leitura com e sem links) e `npm run lang-check`.

**Ao vivo (Foundry 14, Playwright com sessão própria `-s`, como "QA GM" e "QA1"; arena temporária, sem mexer no mundo em uso):**

9. Enviar ao chat um ritual com Discente e Verdadeiro: o cartão mostra os 4 blocos e os custos; com a regra de PD ligada, mostra PD; com a de PE, PE.
10. Enviar "só a forma que estou lendo" e o sussurro ao Mestre: outro usuário não vê o sussurro.
11. No chat, clicar em **Pasmo** dentro do cartão abre o Grimório na condição e rola ao bloco de efeitos (conferir o elemento visível e com o destaque).
12. Dentro da leitura de um ritual, clicar em uma condição, ler, voltar: volta ao mesmo ritual e à mesma forma.
13. Não pode regredir: cartão "recebe a condição" (GR-43), enrichers, "Veja também" e a ficha com o botão "Ler no Grimório".
14. Identificar as mensagens de teste por autor + `op-gr-card` ao limpar (nunca "a última mensagem": [[grimoire-implementation]]).

## 7. Fases e pronto

- **Fase 1 (GR-70 a 75, 82):** cartão completo; pronto quando 1 a 5, 8, 9 e 10 passam.
- **Fase 2 (GR-76 a 81):** links no corpo e no chat, com rolagem e Voltar; pronto quando 6 a 8 e 11 a 13 passam e a varredura (7) não mostra falso positivo sem tratamento.

Registro das mudanças e do que foi verificado ao vivo vai no fim deste arquivo quando as fases forem feitas; depois a spec é arquivada em `docs/arquivo/`.

## 8. Registro

**Fase 1 (26/10/2026), feita:** `module/helpers/grimoire-chat.mjs` (novo, puro: `chatCardBlocks`, `chatCardHtml`, `formCostLabel`, `paragraphs`, `stripLeadingName`), `#sendChat` e `#chatCard` em `grimoire-app.mjs`, item "Só a forma que estou lendo" no menu de envio (só ritual), CSS `.op-gr-card-*` em `grimoire.css`, chaves `op.grimoire.chat.*` e `op.grimoire.sendForm` em pt-BR e en. Testes: `tests/unit/grimoire-chat.test.mjs` (16).
**Ajustes em relação ao texto da spec:** a nota "Requer Nº círculo / afinidade" some quando o texto da forma já diz isso (o livro repete); condição tira o nome que abre o texto ("Pasmo. …"); perícia mostra só Descrição (o item não tem atributo-base nem "exige treino" no índice).
**Verificado:** `npm test` 1.571 testes (os 16 novos e os de tradução passam), `lang-check` e `render-check` verdes. Ao vivo (Foundry 14, Playwright como QA1, regra PD ligada): cartão de Cicatrização com Dados + Básico 1 PD + Discente 3 PD (+2) + Verdadeiro 10 PD (+9); "só a forma" devolve Dados + Básico; condição Pasmo (Regra, Descrição, Veja também) enviada ao Mestre com `whisper` só para os 3 Mestres; poder Ataque Especial (Custo 2 PE, Ativação, Efeito inteiro); aparência vista na barra de chat.
**Não coberto:** Discente/Verdadeiro **recolhidos** (`<details>`) ao vivo (nenhum texto do teste passou de 400 caracteres; só o teste unitário); perícia e maldição ao vivo; ver o cartão como outro jogador; clique em "Abrir no Grimório".
**Falhas que já existiam e não são desta mudança:** 4 testes de contagem do compêndio (`grimoire-data` 330 poderes → 346; `grimoire-rules` 136 requisitos → 152; `passive-effects` "mosh pit" sem classificação; marca `sah`) por causa de poderes novos nos pacotes.

**Fase 2 (26/10/2026), feita:** `module/helpers/grimoire-mentions.mjs` (novo, puro: `buildMentionMatcher`, `splitMentions`, `linkedHtml`, `LINK_STOPWORDS`), `grimoireLinkHtml` com `inline`, `title` e `section` (condição vai a `effects`), links no corpo da leitura (`#linkifyReading` em `grimoire-app.mjs`, todas as abas) e no texto do cartão do chat (`linker` em `chatCardHtml`), rolagem com destaque (`#revealSection`: bloco que começa por "Efeitos", senão a regra curta da condição), pilha "Voltar" de até 20 itens (botão "Voltar a X" e `Alt+←`; `push: true` no ouvinte `.op-gr-link`; zerada ao fechar, ao escolher na lista e ao trocar de aba), dica com a regra ao passar o mouse, CSS `.op-gr-link.is-inline` e `.op-gr-flash`, chave `op.grimoire.historyBack`. Testes: `tests/unit/grimoire-mentions.test.mjs` (20, com varredura nos textos reais).
**Ajustes:** o teto da varredura é 25 links por item (a spec dizia 12; Milagre Ionizante lista 20 condições reais); "Veja também" (chips) ficou como estava; os links de condição de cartões do sistema (GR-43) e do botão na ficha também rolam até Efeitos; `LINK_STOPWORDS` começa vazia (a varredura não achou falso positivo de poder/ritual).
**Verificado:** `npm test` 1.590 testes, `lang-check`, `render-check`. Ao vivo (QA1): Milagre Ionizante com 20 condições linkadas no texto; clicar em "pasmo" abre a condição, rola e destaca a regra, com "Voltar a Milagre Ionizante"; Voltar e `Alt+←` voltam ao ritual; cartão no chat com 20 links e clique no link do chat abrindo o Grimório em Pasmo.
**Não coberto:** bloco "Efeitos" explícito (nenhuma condição do livro tem; só o caso da regra curta foi visto); o `title` ao passar o mouse; aparência do tema pergaminho; links vistos por outro jogador; poder e perícia como alvo do link ao vivo (só unitário).
