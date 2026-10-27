# Spec: trilhas (descrição, poder ao subir de nível, poder ao chegar na ficha)

Status: **etapas 1 e 2 implementadas e testadas em 26/10/2026** (seções 7 e 8). A seção 0 foi validada ao vivo antes de implementar. Sobra só o que a seção 8 lista como pendente.

## 0. O que já existe (o pedido é, em boa parte, ajuste fino)

Ler antes de mexer, para não refazer o que está pronto:

| Pedido | Já existe? | Onde |
|---|---|---|
| Trilha concede o poder ao subir de nível | **Sim.** Todo `updateActor` que muda Nível/Estágio chama `syncPathAbilities` | `module/helpers/level-progression.mjs` (`registerLevelProgressionHooks`) |
| Poder novo aparece na tela de subir de nível | **Sim.** Seção "Habilidades" da tela de recompensa, com ícone, resumo e link | `level-up-screen.mjs` + `newAbilitiesBetween` |
| Trilha que chega na ficha busca o nível e concede o que cabe | **Sim.** `createItem` de uma `path` chama `syncPathAbilities`, que concede tudo com `nível da habilidade <= nível do agente` | `level-progression.mjs` (`syncPathAbilitiesNow`) |
| Descer de nível tira o que ficou bloqueado; tirar a trilha tira o que ela concedeu | **Sim** | `syncPathAbilitiesNow` (remove `granted.level > nivel`), `removeGranted` |
| Descrição da trilha | **Parcial.** O item `path` tem `description`, mas é um bloco único com a trilha **e** o texto das 4 habilidades dentro | compêndio `paths` |

O que falta (e é o escopo real deste spec) está nas seções 2 a 4: **escolher a trilha na própria tela de nível**, **mostrar a descrição**, **avisar o jogador quando a trilha chega na ficha de alguém já em nível alto**, e **fechar as arestas** (trilhas sem habilidades, variantes, texto cortado).

Regras de nível: Nível N = NEX N×5% (nível 20 = NEX 99%). Habilidades de trilha chegam nos níveis **2, 8, 13 e 20** (NEX 10/40/65/99). Sobrevivente usa **Estágio** (2 e 4 para as trilhas Durão/Esotérico/Esperto etc.). O nome da habilidade carrega o gatilho ("NEX 40% - Estrategista", "Estágio 2 - Durão"), lido por `abilityUnlockLevel`.

## 1. Descrição das trilhas

### 1.1 Requisito
Cada trilha precisa de uma descrição **curta e própria** (2 a 3 linhas, a "vocação" da trilha) separada do texto das habilidades, para ser mostrada:
- na escolha da trilha (seção 2),
- no cartão "Trilha recebida" (seção 3),
- no cabeçalho da seção de habilidades da tela de nível.

Hoje o `description` do item `path` junta tudo (a frase de abertura + "NEX 10% - ...", "NEX 40% - ..."). Mostrar isso inteiro no seletor é ruim e duplica o que já está nas habilidades.

### 1.2 Proposta de dados
- Manter `system.description` (texto do livro) como está.
- Acrescentar ao item `path` o campo **`system.tagline`** (string, texto puro, até ~220 caracteres): a descrição curta usada nas telas. Para as trilhas do livro, a `tagline` é a **frase de abertura da própria descrição** (tudo antes do primeiro "NEX 10% -"), extraída por script e conferida à mão; não reescrever com palavras próprias onde o livro já tem a frase.
- Fallback: se `tagline` estiver vazio, usar a descrição cortada no primeiro "NEX <n>% -" (função pura nova, testável), nunca o bloco inteiro.
- Migração: nenhuma de ficha (o campo é opcional); só rodar o script nos 33 itens do compêndio e regenerar o pack (`npm run packs:pack`).

### 1.3 Catálogo (33 trilhas jogáveis + 4 de Arquivos Secretos)

Habilidades sempre nos níveis 2 / 8 / 13 / 20 (NEX 10 / 40 / 65 / 99), exceto onde indicado. Descrição = resumo da abertura do texto no compêndio.

| Classe | Trilha | Fonte | Vocação (resumo) | Habilidades (NEX 10 → 99) |
|---|---|---|---|---|
| Combatente | Aniquilador | Livro | Abate alvos com eficiência e velocidade; vive para a arma favorita | A Favorita → Técnica Secreta → Técnica Sublime → Máquina de Matar |
| Combatente | Comandante de Campo | Livro | Coordena e potencializa os aliados em combate | Inspirar Confiança → Estrategista → Brecha na Guarda → Oficial Comandante |
| Combatente | Guerreiro | Livro | O corpo como arma; golpes corpo a corpo tão fortes quanto uma bala | Técnica Letal → Revidar → Força Opressora → Potência Máxima |
| Combatente | Operações Especiais | Livro | Combatente calculista, antevê o inimigo e se posiciona | Iniciativa Aprimorada → Ataque Extra → Surto de Adrenalina → Sempre Alerta |
| Combatente | Tropa de Choque | Livro | Resistente; coloca-se entre os aliados e o perigo | Casca Grossa → Cai Dentro → Duro de Matar → Inquebrável |
| Combatente | Agente Secreto | Sobrevivendo ao Horror | Operador discreto de governo, trabalha só ou em grupo pequeno | Carteirada → O Sorriso → Método Investigativo → Multifacetado |
| Combatente | Caçador | Sobrevivendo ao Horror | Deixou de ser presa; estuda e caça predadores sobrenaturais | Rastrear o Paranormal → Estudar Fraquezas → Atacar das Sombras → Estudar a Presa |
| Combatente | Monstruoso (Conhecimento / Energia / Morte / Sangue) | Sobrevivendo ao Horror | Combatente que abre o próprio corpo às Entidades; um elemento por trilha | Ser Amaldiçoado → Ser Macabro → Ser Assustador → Ser Aterrorizante (cada um com o elemento entre parênteses) |
| Especialista | Atirador de Elite | Livro | Neutraliza ameaças de longe; arma como ferramenta de precisão | Mira de Elite → Disparo Letal → Disparo Impactante → Atirar para Matar |
| Especialista | Infiltrador | Livro | Neutraliza alvos desprevenidos sem alarde; supera barreiras | Ataque Furtivo → Gatuno → Assassinar → Sombra Fugaz |
| Especialista | Médico de Campo | Livro | Primeiros socorros e emergência no campo de batalha (exige perícia treinada, ver texto) | Paramédico → Equipe de Trauma → Resgate → Reanimação |
| Especialista | Negociador | Livro | Diplomata; influencia por lábia ou intimidação | Eloquência → Discurso Motivador → Eu Conheço um Cara → Truque de Mestre |
| Especialista | Técnico | Livro | Manutenção, reparo e improviso de equipamento; sabota o do inimigo | Inventário Otimizado → Remendão → Improvisar → Preparado para Tudo |
| Especialista | Bibliotecário | Sobrevivendo ao Horror | O conhecimento acumulado como solução para situações desesperadas | Conhecimento Prático → Leitor Contumaz → Rato de Biblioteca → A Força do Saber |
| Especialista | Muambeiro | Sobrevivendo ao Horror | Produz ou encontra o item certo em qualquer ocasião | Mascate → Fabricação Própria → Laboratório de Campo → Achado Conveniente |
| Especialista | Perseverante | Sobrevivendo ao Horror | O sobrevivente: espírito para perseverar onde os outros caíram | Soluções Improvisadas → Fuga Obstinada → Determinação Inquestionável → Só Mais um Passo... |
| Ocultista | Conduíte | Livro | Amplia e acelera rituais; no fim interfere nos de outros ocultistas | Ampliar Ritual → Acelerar Ritual → Anular Ritual **ou** Mesclar Elemento → Canalizar o Medo |
| Ocultista | Flagelador | Livro | Transforma dor (própria e do inimigo) em poder ritual | Poder do Flagelo → Abraçar a Dor → Absorver Agonia → Medo Tangível |
| Ocultista | Graduado | Livro | Conjurador versátil; conhece mais rituais e os torna mais difíceis de resistir | Saber Ampliado → Grimório Ritualístico → Rituais Eficientes → Conhecendo o Medo |
| Ocultista | Intuitivo | Livro | Mente preparada para resistir ao Outro Lado e ampliar a capacidade paranormal | Mente Sã → Presença Poderosa → Inabalável → Presença do Medo |
| Ocultista | Lâmina Paranormal | Livro | Mescla conjuração e combate; o paranormal como arma | Lâmina Maldita → Gladiador Paranormal → Conjuração Marcial (ou Variante) → Lâmina do Medo |
| Ocultista | Exorcista | Sobrevivendo ao Horror | Fé como escudo e palavras como espada contra o paranormal | Revelação do Mal → Poder da Fé → Parareligiosidade → Chagas da Resistência |
| Ocultista | Parapsicólogo | Sobrevivendo ao Horror | Ex-acadêmico desprezado que persegue a verdade sobre a psique e o paranormal | Terapia → Palavras-chave → Reprogramação Mental → A Sanidade Está Lá Fora |
| Ocultista | Possuído | Sobrevivendo ao Horror | Escolhido pelo Outro Lado; usa pontos de possessão (PP) | Poder Não Desejado → As Sombras Dentro de Mim → Ele Me Ensina → Tornamo-nos Um |
| Sobrevivente | Durão | Sobrevivendo ao Horror | Resistente, defende a si e aos outros | habilidades por **Estágio** (2 e 4) |
| Sobrevivente | Esotérico | Sobrevivendo ao Horror | Ligado ao espiritual ou com sexto sentido para o paranormal | habilidades por **Estágio** (2 e 4) |
| Sobrevivente | Esperto | Sobrevivendo ao Horror | Estudante/técnico/engenheiro: conhecimento, inteligência e persuasão | habilidades por **Estágio** (2 e 4) |
| Especialista | Granadeiro Blaster | Arquivos Secretos #04, p. 69 | Especialista de explosivos ("nerd de explosivos"); texto no PDF, **não** em `regras/` nem no compêndio | Meus Bebês (10%) → O Calor do Momento (40%) → Fogo Amigo (65%) → Memória Muscular (99%) |
| Ocultista | Criptologista do Oculto | Arquivos Secretos #05, p. 58 | Estuda as "linguagens" do Outro Lado; trabalha com Selos Paranormais | Método Intuitivo (10%) → Caligrafia Eficiente (40%) → Decifrar à Distância (65%) → Selo Supremo (99%) |
| Ocultista | Maledictólogo | Arquivos Secretos #01, p. 45 | Identifica, reproduz e transfere maldições de itens | Identificação Macabra (10%) → Compreensão de Maldições (40%) → Reproduzir Maldição (65%) → Maldição Suprema (99%) |
| **Trilha geral** (as 3 classes) | Performático | Arquivos Secretos #03, p. 119 | Regra opcional: "trilha geral", escolhível por Combatente, Especialista ou Ocultista (o nome vira "Especialista Performático" etc.). Habilidades: Ensaio (10%), Frase de Efeito (40%), e as de 65% e 99% (lidas no PDF; conferir) | a transcrever |

As `tagline`s finais saem da frase de abertura do compêndio (1.2); a coluna "Vocação" acima é só um guia do que deve aparecer.

## 2. Ao subir de nível: poder da trilha na tela de nível

### 2.1 Comportamento atual (mantém)
Subiu Nível/Estágio → `newAbilitiesBetween(actor, from, to)` lista as habilidades de trilha com `from < nível <= to` (também as de classe do Sobrevivente) e a ficha recebe as mesmas via `syncPathAbilities`. Pular vários níveis de uma vez mostra todas. Descer de nível não abre tela.

### 2.2 Mudanças

**R2.1 Escolher a trilha na própria tela.** Quando o agente chega ao nível 2 (NEX 10%) **sem item `path`** na ficha, a tela de nível ganha a seção **"Escolha sua trilha"**:
- lista só as trilhas da **classe** do personagem (Combatente / Especialista / Ocultista; Sobrevivente: as 3 do Sobrevivente), com `tagline`, fonte (Livro / Sobrevivendo ao Horror) e as 4 habilidades em linha pequena;
- ao escolher, cria o item `path` na ficha (compêndio `paths`), o que dispara o fluxo normal (`createItem` → `syncPathAbilities`) e a tela atualiza a seção "Habilidades" com o poder do nível;
- se o jogador fechar sem escolher, o botão "Escolher trilha" fica na ficha e reabre o mesmo seletor (como "Escolher perícias" já faz). **Não** bloquear a subida de nível.
- Trilhas com pré-requisito (Médico de Campo exige perícia treinada) mostram o aviso e ficam marcadas, não escondidas; a decisão é do Mestre/jogador (não bloquear).

**R2.2 Descrição da trilha no cabeçalho das habilidades.** Acima da lista, uma linha com o nome da trilha e a `tagline`.

**R2.3 Texto completo da habilidade.** Hoje o resumo corta em 170 caracteres. Manter o corte na tela, mas o nome já é link (`content-link`); acrescentar um "ver mais" que expande o texto inteiro no próprio cartão, sem abrir a ficha.

**R2.4 Variantes.** Conduíte (NEX 65%: *Anular Ritual* e *Mesclar Elemento - troca Anular Ritual*) e Lâmina Paranormal (*Conjuração Marcial* e *Conjuração Marcial - Variante*) têm duas habilidades no mesmo nível. Hoje as duas são concedidas e as duas listadas. Decisão D2.

**R2.5 Custo na unidade certa.** Texto de habilidade que cita PE: sem Sanidade o sistema troca PE por PD na tela (`costUnit`). Conferir se o resumo da habilidade respeita isso; se não, só avisar (não reescrever o texto do livro).

### 2.3 Pontos de código
- `level-up-screen.mjs`: nova seção + botão (padrão de `addTrainingButton`/`addGrimoireButton`).
- `level-up-rules.mjs`: funções puras novas: `needsPathChoice(actor)` (nível >= 2, sem `path`, classe conhecida), `pathsForClass(classKey, index)`, `taglineOf(pathData)`.
- `level-progression.mjs`: sem mudança de regra; só exportar a lista de habilidades por trilha (já existe `pathAbilityEntries`) para o seletor mostrar as 4 linhas.

## 3. Trilha que chega na ficha: ler o nível e conceder o que cabe

### 3.1 Comportamento atual (mantém)
`createItem` de `path` (ou `class`) por usuário humano → `syncPathAbilities`: pega `nível = actor.system._progress ?? nivel.value`, concede todas as habilidades da trilha com `level <= nível` (comparando pelo nome, sem duplicar, em fila por ator para evitar corrida), e remove as `granted` com `level > nível`. Tirar a trilha remove o que ela concedeu (`removeGranted`). Há migração única que aplicou isso às fichas antigas.

### 3.2 Mudanças

**R3.1 Cartão "Trilha recebida".** Hoje, arrastar a trilha para uma ficha já em nível alto (ex.: nível 8, 2 habilidades) concede em silêncio. Passar a mostrar ao dono o mesmo estilo de cartão da tela de nível, enxuto: nome da trilha, `tagline`, e a lista **das habilidades que acabaram de ser concedidas** (as realmente criadas, não as do índice), mais uma linha "Próxima: <nome> no nível <n>" (ou "Trilha completa"). Quem vê: dono; Mestre só se ele criou e não há jogador dono conectado (reaproveitar `shouldShowLevelUp`).
- Não mostrar o cartão quando a trilha é criada no nível 1 (nada concedido ainda) nem durante criação em massa/migração (`opAutoGrant`).
- Se a trilha for criada **junto** com o nível subindo (R2.1), a tela de nível já cobre; não abrir dois cartões. Regra: o seletor da tela de nível suprime o cartão por uma opção de criação (`opFromLevelUp: true`).

**R3.2 Retorno de `syncPathAbilities`.** Fazer a função devolver `{ granted: Item[], removed: string[] }` (hoje devolve só a promessa). É o que alimenta o cartão e os testes.

**R3.3 Habilidade apagada à mão.** Hoje, se o jogador apagar uma habilidade concedida e depois subir de nível, ela **volta** (a concessão compara por nome e a ficha não a tem). Decisão D3.

**R3.4 Trilha sem habilidades cadastradas.** As 4 trilhas de Arquivos Secretos e qualquer trilha homebrew não têm habilidades no compêndio. Hoje não acontece nada. Mostrar no cartão: "Esta trilha não tem habilidades cadastradas. Consulte <fonte/página>" (a página já está na descrição) e avisar o Mestre uma vez no chat. Não inventar habilidade.

**R3.5 Trocar de trilha.** Singleton continua valendo (já bloqueia 2 trilhas). Trocar = apagar a trilha antiga (remove as `granted` dela) e adicionar a nova (concede pelo nível atual). Sem regra nova; só teste (seção 4).

**R3.6 Sobrevivente.** Mesmo caminho, mas o gatilho é o Estágio (`_progress`); o cartão diz "Estágio" em vez de "Nível".

### 3.3 Pontos de código
- `level-progression.mjs`: `syncPathAbilitiesNow` retorna o que criou/removeu; hook `createItem` repassa para o cartão.
- Novo `path-received-card.mjs` (HTML puro + show, no estilo de `level-up-screen.mjs`; reutiliza `css/level-up-screen.css`).
- Lang: chaves novas em `pt-BR.json` e `en.json` (`op.path.*`); rodar `npm run lang-check`.

## 4. Testes (a feature só fecha com tudo verde)

**Unitários (`npm test`, estender `level-progression.test.mjs` e `level-up-rules.test.mjs`):**
1. `abilityUnlockLevel` para todos os 30+ nomes reais do catálogo (a tabela da seção 1.3 vira fixture): nível 2/8/13/20 e estágio 2/4.
2. `taglineOf` corta no primeiro "NEX <n>% -"; fallback com `tagline` vazio; descrição sem "NEX" (Caçador, Bibliotecário...) fica inteira.
3. `needsPathChoice`: nível 1 não; nível 2 sem trilha sim; com trilha não; classe desconhecida não.
4. `pathsForClass`: só da classe pedida; Monstruoso aparece como 4 opções.
5. `shouldShowLevelUp` para o cartão "Trilha recebida" (dono, Mestre com/sem jogador).

**Ao vivo (mundo `nova-ordem`, **só na arena temporária** "ZZ arena (teste automático)"; ver `foundry-live-world-in-use`):**
1. Estender `level-up-live-test.mjs` (`runLevelUpTests`): para as 33 trilhas, criar a ficha **já em nível 8, 13 e 20**, adicionar a trilha e conferir que as habilidades concedidas = as do catálogo com `level <= nível`, sem duplicata; descer de nível remove; subir devolve.
2. Escolha na tela: ficha de Combatente sem trilha 1 → 2, abrir a tela, escolher "Guerreiro", conferir item `path` criado + "Técnica Letal" na ficha e na tela; repetir com Especialista, Ocultista, Sobrevivente (estágio 2).
3. Cartão "Trilha recebida": arrastar trilha para ficha nível 13 → cartão lista 3 habilidades e "Próxima: ... no nível 20"; nível 20 → "Trilha completa"; nível 1 → sem cartão.
4. Trilha de Arquivos Secretos → aviso "sem habilidades cadastradas", nada criado, sem erro de JS.
5. Conduíte e Lâmina no nível 13: comportamento de D2.
6. Console sem erros; limpar as fichas "ZZ ..." no fim.

## 5. Decisões em aberto

- **D1 Escolha de trilha na tela de nível:** obrigatória para fechar a tela, ou opcional com botão depois? *Recomendação: opcional* (o jogador pode querer pensar com o Mestre; igual às perícias).
- **D2 Variantes (Conduíte NEX 65%, Lâmina NEX 65%):** conceder as duas (hoje), ou o jogador escolhe uma na tela? *Recomendação: o jogador escolhe uma* ("Mesclar Elemento" **troca** "Anular Ritual", pelo próprio nome); implementar como par exclusivo na seção de escolhas.
- **D3 Habilidade apagada à mão volta a ser concedida?** *Recomendação: não voltar* (marcar em `flags.ordem-v2-classic.revoked` quando o dono apaga uma `granted`, e o sync pula essas); o Mestre pode restaurar por um botão "Reconceder habilidades da trilha".
- **D4 Arquivos Secretos:** `regras/` cobre só o Livro de Regras v1.3 e o Sobrevivendo ao Horror; as 4 trilhas estão nos PDFs em `D:\[LIVROS]\[RPG]\[ORDEM-PARANORMAL]\Ordem Paranormal RPG - Arquivos Secretos\` (#01 p.45, #03 p.119, #04 p.69, #05 p.58). *Recomendação:* transcrever as 4 para `regras/12-arquivos-secretos/` (com fonte e página, como no resto de `regras/`), conferir contra a imagem da página (a revista é em 2 colunas e a extração de texto embaralha) e só então criar as habilidades no compêndio. Performático exige decidir como uma trilha vira "geral" (classe do item `path` e `pathsForClass`).
- **D5 `tagline`:** usar a frase de abertura do livro (recomendado, fiel) ou textos curtos novos?

## 6. Limites desta spec

- Li o código e os compêndios (`_source`), mas **não rodei** o fluxo no Foundry nesta sessão; o "já existe" da seção 0 vem da leitura (`level-progression.mjs`, `level-up-screen.mjs`) e de `docs/arquivo/spec-tela-de-nivel.md`, que registra a bateria ao vivo anterior (33 trilhas × níveis 2–20).
- Relatório anterior (`docs/relatorio-trilhas-combate.md`) lembra que, fora Técnica Letal, as habilidades de trilha são **texto** (não automatizam efeito). Este spec não muda isso: concede e mostra, não calcula.
- O servidor local está no ar (terminal "foundry server"); nenhuma ficha foi alterada.

## 7. Implementação (etapa 1, 26/10/2026)

Decisões tomadas com as recomendações: D1 opcional, D2 jogador escolhe (padrão = versão do livro), D3 não volta, D5 frase do livro, D7 Arquivos Secretos em etapa 2.

**Feito**
- `module/helpers/path-rules.mjs` (regras puras): `taglineOf`, `prerequisiteOf`, `displayAbilityName`, `pathClassKey`, `actorClassKey`, `needsPathChoice`, `pathsForClass`, variantes (`EXCLUSIVE_GROUPS`, `excludedVariants`, `variantOf`), `isRevoked`, `nextAbility`.
- `module/helpers/path-screens.mjs`: seletor "Escolha sua trilha" e cartão "Trilha recebida" (com "ver mais" e botão de troca de variante). Hook `createItem` abre o cartão para o dono (ou para o Mestre sem jogador dono conectado).
- `level-progression.mjs`: `syncPathAbilities` devolve `{granted, removed}`; concede só a versão escolhida das variantes; não devolve habilidade apagada à mão (`flags.ordem-v2-classic.revoked` na trilha); `chooseVariant`, `resetRevokedAbilities`, `pathReceivedInfo`.
- Tela de nível: nome sem prefixo "NEX 40% -", linha com a descrição da trilha, "ver mais", botão "Trocar por …", botão "Escolher trilha" e aviso quando falta trilha.
- Textos `op.path.*` em pt-BR e en; CSS em `css/level-up-screen.css`.

**Diferenças em relação ao texto das seções 1 a 3**
- Não foi criado o campo `system.tagline` nos compêndios: a descrição curta é **derivada** da frase de abertura do livro (`taglineOf`), sem mexer nos packs nem migrar nada. Se quiser um texto diferente do livro numa trilha, aí sim vira campo.
- O seletor abre pelo botão "Escolher trilha" da **tela de nível** (e por `game.system.paths.choose(actor)`). **Não** haverá botão na ficha: a ficha já tem o botão que abre a pasta do compêndio, de onde o jogador arrasta a trilha (decisão do Geh); o cartão "Trilha recebida" abre nesse caso também.
- Escolher a trilha fecha o seletor e abre o cartão "Trilha recebida" (em vez de atualizar a tela de nível no lugar).
- O "botão do Mestre para reconceder" é a chamada `await game.system.paths.resetRevoked(actor)` (sem botão na interface ainda).
- Opção interna `opNoCard` na criação do item suprime o cartão (usada pelos testes).
- Fichas que já tinham as duas versões (Conduíte/Lâmina) continuam com as duas; a regra nova só vale para concessões novas.

**Testes**
- `npm test`: `tests/unit/trilhas.test.mjs` (23 testes: descrição curta das 29 trilhas, nomes, classes, escolha, variantes, HTML do seletor e do cartão, chaves de tradução) + os existentes: 1542 passam.
- Ao vivo: `module/macros/path-live-test.mjs` → `runPathTests()` (grupos `concessao`, `escolha`, `cartao`, `variantes`, `revogada`, `sem-habilidades`, `troca`). Última rodada: concessão 120/120 (30 trilhas × 4 passos, incl. Sobrevivente), escolha + variantes + sem-habilidades + troca 58/58, cartão + revogada 12/12, sem fichas sobrando. Regressão `runLevelUpTests` em 7 trilhas (Guerreiro, Conduíte, Lâmina, Durão, Possuído, Médico de Campo, Monstruoso - Sangue): 118/118. Lint, `lang-check` e `render-check` ok.
- Não rodei `runLevelUpTests` nas 33 trilhas inteiras nesta etapa.

**Etapa 2**: feita (seção 8). Nada pendente de interface.

## 8. Etapa 2: trilhas do Arquivos Secretos (26/10/2026)

**Decisões:** D4 transcrever (feito), D6 Performático é **trilha geral** (aparece para Combatente, Especialista e Ocultista, nunca para o Sobrevivente), D7 incluído nesta etapa.

**Fonte e conferência:** as 4 trilhas estão cada uma numa página dos PDFs em `D:\[LIVROS]\[RPG]\[ORDEM-PARANORMAL]\Ordem Paranormal RPG - Arquivos Secretos\`: Granadeiro Blaster (#04, p. 69), Criptologista do Oculto (#05, p. 58), Maledictólogo (#01, p. 45), Performático (#03, p. 119, "Combatente Performático"). Renderizei cada página em imagem e li o texto contra a imagem (a extração em duas colunas sai embaralhada, então a imagem é a referência). Texto fiel ao livro, inclusive os erros de digitação dele ("nessas perícia").

**O que foi gerado** (`tools/arquivos-secretos/content.mjs` é a fonte; `build.mjs` gera o resto e é idempotente):
- `regras/12-arquivos-secretos/` (INDICE + 4 arquivos, com fonte e página); citado em `regras/INDICE.md`, `LEIA-ME.md` e `AGENTS.md`.
- `packs/_source`: pastas "Arquivos Secretos" > trilha em `pathSpecialist`, `pathOccultist` e `pathFighter` (o Performático fica em `pathFighter` por ser a pasta já ligada ao código de concessão, mas vale para as três classes), 16 habilidades (`NEX 10% - ...`) e a descrição dos 4 itens de trilha (deixaram de dizer "veja a página").
- Compêndios **vivos**: aplicados pelo mundo (GM) por upsert idempotente: 7 pastas, 16 habilidades, 4 descrições; uma segunda aplicação não alterou nada. As habilidades **não** levam a marca `source` (o projeto reserva a marca ao Sobrevivendo ao Horror; há teste que exige Arquivos Secretos sem marca).
- Nenhuma mudança de código de concessão foi necessária: a pasta com o nome da trilha já bastava, e `pathsForClass` já tratava trilha sem classe como geral.

**Classificação dos passivos** (`passive-effects-rules.mjs`): as 11 habilidades passivas entraram como "sem efeito de ficha" com motivo (item, dano, ação, rituais, condicional). Nenhuma ganhou efeito automático: são texto, como a maioria das trilhas.

**Testes**
- `npm test`: 1571 passam (13 novos em `trilhas.test.mjs`: 4 trilhas × texto conferido com a transcrição, item sem "veja o livro", números-chave, Performático geral, classe de cada trilha). Ajustei contagens de testes existentes que dependem do total do compêndio (poderes 330→346, trilha 110→126, requisitos 136→152).
- Ao vivo: concessão 4 passos em 36 casos (inclui as 4 do Arquivos Secretos e o Performático nas 3 classes), escolha pelo seletor (inclui Granadeiro, Maledictólogo e Performático), tela de nível nas 3 trilhas novas (57 passos). Tudo verde, sem fichas sobrando.

**Limites e pendências**
- `npm run packs:check` acusa 3 compêndios compilados desatualizados no repositório (`pathFighter`, `pathOccultist`, `pathSpecialist`; os compilados são ignorados pelo git). Não rodei `npm run packs:pack` para não recompilar os 27 compêndios sem necessidade; rodar quando for empacotar.
- Na Biblioteca/Grimório as 16 habilidades aparecem como fonte "Livro de Regras" (o Grimório só conhece Livro e Sobrevivendo ao Horror), como já acontece com as origens do Arquivos Secretos.
- A frase de abertura do Maledictólogo não existe no livro; o seletor mostra só as habilidades dele.
- Botões descartados (decisão do Geh): o da ficha para escolher trilha (arrastar da pasta do compêndio já serve) e o do Mestre para reconceder habilidades apagadas (apagar a trilha da ficha e arrastar de novo concede tudo pelo nível; `game.system.paths.resetRevoked(actor)` continua existindo para uso em console).
