// Trilhas do Arquivos Secretos (Ordem Paranormal RPG), transcritas das páginas dos PDFs e conferidas contra a imagem
// de cada página. "[d]" marca o símbolo de dado do livro (vira @DisplayDice). Texto fiel ao livro, inclusive os
// erros de digitação dele ("nessas perícia"). Fonte: D:\[LIVROS]\[RPG]\[ORDEM-PARANORMAL]\Ordem Paranormal RPG - Arquivos Secretos\
//
// pack = compêndio das habilidades; classe = pasta da trilha em `paths` (null = trilha geral, sem classe);
// act/cost = ativação e custo em PE de cada habilidade (interlúdio = ativação em branco).

export const SOURCE_ROOT = "D:\\[LIVROS]\\[RPG]\\[ORDEM-PARANORMAL]\\Ordem Paranormal RPG - Arquivos Secretos";

export const TRAILS = [
	{
		name: "Granadeiro Blaster",
		slug: "granadeiro-blaster",
		pack: "pathSpecialist",
		classe: "Especialista",
		icon: "systems/ordemparanormal/media/icons/paths/granadeiro-blaster.svg",
		book: { issue: 4, page: 69, pdfPage: 69, file: "Arquivos Secretos - 04\\Revista\\Arquivos-Secretos-04-v1-1.pdf", heading: "Trilha de Especialista: Granadeiro Blaster" },
		intro:
			"Quem pensa que nerds não podem ser assustadores ainda não conheceu um nerd de explosivos como você. Quando se trata de enfrentar o paranormal, poder de fogo nunca é o suficiente: granadas, explosivos, bombas, um pouco de pólvora e nitroglicerina ou qualquer outro agente explosivo é mais eficiente quando está nas suas mãos.",
		abilities: [
			{
				nex: 10,
				name: "Meus Bebês",
				act: "passive",
				cost: 0,
				text: "Se quer um trabalho bem feito, faça você mesmo. Você recebe treinamento em Profissão (químico), se já for treinado nessas perícia, recebe +5 nela. Além disso, começa a missão com 1 explosivo autoral (não conta para o seu limite de itens). O número de explosivos autorais no começo da missão aumenta em +1 para cada outra habilidade desta trilha que adquirir. Explosivos autorais são explosivos fabricados por você e você pode produzir mais deles com as regras de Fabricação em Campo (SaH, p. 94). Explosivos autorais são considerados 1 categoria menor (mínimo 0).",
			},
			{
				nex: 40,
				name: "O Calor do Momento",
				act: "default",
				cost: 2,
				text: "Não se pode estar preparado para tudo. Quando a hora “H” chegar, o improviso virá à calhar. Uma vez por cena, você pode gastar uma ação padrão e 2 PE, mais 2 PE por categoria do explosivo escolhido, para criar um explosivo autoral. Se não usá-lo, ele vai explodir no fim da cena de um jeito ou de outro. Além disso, você consegue usar granadas 40mm como se fossem granadas arremessáveis.",
			},
			{
				nex: 65,
				name: "Fogo Amigo",
				act: "passive",
				cost: 0,
				text: "É bom que quem te acompanhe tenha assinado um termo de condições à respeito de seus comportamentos explosivos. Você recebe o poder Perito em Explosivos (OPRPG, p. 30). Se já o tiver, ou o adquirir novamente (é permitido uma única vez), você aumenta em +2 o valor adicionado para resistir aos seus explosivos e a quantidade de alvos que pode excluir dos seus efeitos. Além disso, a medida da área afetada pelos seus explosivos aumenta em +6m. Por exemplo, uma granada passa a afetar um raio de 12m enquanto uma mina antipessoal passa a afetar um cone de 12m.",
			},
			{
				nex: 99,
				name: "Memória Muscular",
				act: "passive",
				cost: 0,
				text: "Suas criações agem quase como uma extensão do seu corpo ou de quem as use. Você e qualquer aliado adjacente podem sacar qualquer explosivo autoral em seu inventário como uma ação livre, e você pode gastar 4 PE para usar um explosivo autoral como uma ação de movimento (mesmo em um lança-granadas). Além disso, seus explosivos autorais causam o dobro dos dados de dano.",
			},
		],
	},
	{
		name: "Criptologista do Oculto",
		slug: "criptologista-do-oculto",
		pack: "pathOccultist",
		classe: "Ocultista",
		icon: "systems/ordemparanormal/media/icons/paths/criptologista-do-oculto.webp",
		book: { issue: 5, page: 58, pdfPage: 58, file: "Arquivos Secretos - 05\\Revista\\Arquivos-Secretos-05-v1.1.pdf", heading: "Nova Trilha de Ocultista: Criptologista do Oculto" },
		intro:
			"Você estuda tentando compreender as linguagens utilizadas para se comunicar com o Outro Lado. Mesmo desconfiando que não haja uma solução concreta, você analisa os padrões, desenvolve técnicas e ensina aos seus aliados maneiras de aprimorar suas súplicas ao paranormal.",
		abilities: [
			{
				nex: 10,
				name: "Método Intuitivo",
				act: "passive",
				cost: 0,
				text: "Você recebe o poder Criar Selo (OPRPG, p. 33). Se recebê-lo novamente, dobra a quantidade máxima de selos criados ao mesmo tempo. Você pode criar 2 selos com uma ação de interlúdio, em vez de apenas 1. O número de selos que você pode criar em uma ação de interlúdio aumenta em +1 para cada outra habilidade desta trilha que adquirir.",
			},
			{
				nex: 40,
				name: "Caligrafia Eficiente",
				act: "passive",
				cost: 0,
				text: "Selos feitos por você são mais fáceis de usar. O teste para usar o Selo de um ritual que o usuário não conhece muda para Ocultismo (DT 10 + custo em PE do ritual). Além disso, você recebe +5 em testes para identificar rituais.",
			},
			{
				nex: 65,
				name: "Decifrar à Distância",
				act: "passive",
				cost: 0,
				text: "Quando usa um Selo Paranormal, você não precisa estar empunhando-o nem precisa lê-lo em voz alta. Basta poder lê-lo, mesmo que apenas mentalmente, mas o Selo precisa estar, no máximo, em alcance curto de você. Além disso, você recebe +5 em testes para extrair alguma informação das “linguagens” do Outro Lado como Sigilos ou Sinais.",
			},
			{
				nex: 99,
				name: "Selo Supremo",
				act: "passive",
				cost: 0,
				text: "Selos feitos por você dispensam testes de Ocultismo para serem usados. Além disso, os rituais dos seus Selos sofrem as seguintes alterações:\n\n• Se o ritual pede testes de resistência, a DT aumenta em +5;\n\n• Se o ritual causa dano, a rolagem de dano aumenta em +3 dados extras do mesmo tipo;\n\n• Se o ritual for usado em forma avançada (discente ou verdadeira), o usuário do Selo não precisa pagar o custo adicional em pontos de esforço da forma avançada.",
			},
		],
	},
	{
		name: "Maledictólogo",
		slug: "maledictologo",
		pack: "pathOccultist",
		classe: "Ocultista",
		icon: "systems/ordemparanormal/media/icons/paths/maledictologo.webp",
		book: { issue: 1, page: 45, pdfPage: 45, file: "Arquivos Secretos - 01\\Revista\\Arquivos-Secretos-01-v1-2.pdf", heading: "Trilha de Ocultista: Maledictólogo" },
		intro: "",
		abilities: [
			{
				nex: 10,
				name: "Identificação Macabra",
				act: "passive",
				cost: 0,
				text: "Compreender o paranormal fica cada vez mais prático com o tempo. Quando faz um teste para identificar item amaldiçoado ou identificar ritual, você pode gastar 1 PE para receber +1d10 neste teste. Além disso, sofre apenas –[d] para identificar itens amaldiçoados como uma ação completa.",
			},
			{
				nex: 40,
				name: "Compreensão de Maldições",
				act: "",
				cost: 3,
				text: "Você pode gastar uma ação de interlúdio e 3 PE para fazer leituras e rituais de identificação em um item amaldiçoado. Após isso, faça um teste de Ocultismo (DT 10 +5 por categoria do item). Se falhar, você perde 2d4+2 SAN e não pode tentar novamente com o mesmo item.\n\nSe passar e o item amaldiçoado contiver um ritual, você perde 1d4+1 SAN, aprende o ritual e o item é consumido. Esse ritual não conta no seu limite de rituais.\n\nSe passar e o item amaldiçoado não contiver um ritual, você perde 1d4+1 SAN e pode transferir as maldições para outro item ou para um símbolo marcado em seu corpo ou no corpo de um aliado adjacente, como uma tatuagem, e o item amaldiçoado original é consumido.\n\nA pessoa tatuada pode usufruir das maldições como se estivesse usando o item, mas a mesma pessoa não pode ter mais do que uma tatuagem desse tipo. Você pode destruir esse símbolo em seu corpo gastando uma ação de interlúdio.",
			},
			{
				nex: 65,
				name: "Reproduzir Maldição",
				act: "",
				cost: 3,
				text: "Sua determinação em usar o Outro Lado contra ele mesmo é maior do que seu medo de enlouquecer. Você pode gastar uma ação de interlúdio e 3 PE para memorizar uma maldição de item com a qual já tenha lidado (por exemplo, um item que já estudou ou usou, ou mesmo um do qual já foi alvo).\n\nUma vez que tenha memorizado uma maldição, pode gastar uma ação de interlúdio e 3 PE para aplicá-la a um novo item. Para isso, faça um teste de Ocultismo (DT 10 +5 por categoria do item). Se falhar, você perde 2d8+2 SAN. Se passar, você perde 1d8+1 SAN e o novo item recebe a maldição que você havia memorizado até o fim da missão. Maldições aumentam categorias de itens, e nenhum item pode ter categoria maior do que IV.",
			},
			{
				nex: 99,
				name: "Maldição Suprema",
				act: "passive",
				cost: 0,
				text: "A loucura não o impede de fazer o impensável. Ao usar a habilidade Reproduzir Maldição, você considera o item três categorias efetivas a menos. Por exemplo, um item de categoria IV é considerado de categoria I, permitindo que você aplique maldições até ele voltar à categoria IV.",
			},
		],
	},
	{
		name: "Performático",
		slug: "performatico",
		pack: "pathFighter",
		classe: null,
		general: true,
		icon: "systems/ordemparanormal/media/icons/paths/perfomatico.webp",
		book: { issue: 3, page: 119, pdfPage: 119, file: "Arquivos Secretos - 03\\Revista\\Arquivos-Secretos-3-v1-1.pdf", heading: "Nova Trilha: Combatente Performático" },
		intro:
			"Você gosta de glamour, ritmo e trabalhar em sinergia com a sua trupe durante conflitos. Uma luta é uma performance violentamente cativante e colaborativa, digna de ser observada por uma plateia.",
		note: {
			title: "Regra opcional: Trilha Geral",
			text: "Fazendo uma experiência ousada, combatente performático é a primeira trilha pensada como trilha geral. Ou seja, ela foi feita visualizando combatentes, especialistas e ocultistas (mais especificamente os ocultistas que gostam de ir pro combate em curto alcance). Em termos de regras, ela pertence às três classes e pode ser escolhida por qualquer uma delas (o nome muda para especialista performático ou ocultista performático). Ficamos no aguardo de feedbacks sobre o experimento.",
		},
		abilities: [
			{
				nex: 10,
				name: "Ensaio",
				act: "",
				cost: 0,
				text: "Você sabe que a prática leva à perfeição em qualquer contexto. Você recebe uma nova opção de ação de interlúdio: ensaiar combate. Quando fizer ela, você recebe +1 na margem de ameaça de seus ataques até o início da próxima cena de interlúdio. Esse bônus aumenta para +2 em NEX 40%, para +3 em NEX 65% e +4 em NEX 99%. Você só pode ensaiar uma vez por cena. Outros personagens podem gastar uma ação de interlúdio para ensaiar com você, recebendo o mesmo bônus pela mesma duração.",
			},
			{
				nex: 40,
				name: "Frase de Efeito",
				act: "free",
				cost: 2,
				text: "Você tem uma frase de efeito que ilustra perfeitamente os momentos de maior performance. Quando você ou um aliado em alcance curto obter um acerto crítico, você pode gastar 2 PE para exclamar sua grande frase e mudar o multiplicador de crítico do ataque. Se o multiplicador for menor que sua Presença, ele aumenta em +2. Se for maior ou igual a sua Presença, ele aumenta em +1.",
			},
			{
				nex: 65,
				name: "Mosh Pit",
				act: "passive",
				cost: 0,
				text: "Conforme a música fica mais pesada, o clima fica cada vez mais violento. Quando está flanqueando um alvo, você e todos os seus aliados flanqueando ou adjacentes ao mesmo alvo recebem +1d6 nas rolagens de dano contra ele para cada aliado cercando-o (até o limite de +5d6). Por exemplo, se você está flanqueando o inimigo com um aliado e há mais dois aliados adjacentes ao inimigo, todos vocês recebem +4d6 nas rolagens de dano contra este inimigo.",
			},
			{
				nex: 99,
				name: "Ritmo Contagiante",
				act: "passive",
				cost: 0,
				text: "Você e todos os membros da sua equipe já sabem de cor as suas coreografias icônicas, seu ritmo se torna contagiante e inevitável. No início de uma cena de combate, você e todos os aliados em alcance médio recebem +5 na Defesa até o fim do combate. Sempre que você obter um acerto crítico, esse bônus aumenta em +1 (até o limite total de +10 na Defesa).",
			},
		],
	},
];

/** Nome completo da habilidade como nos demais compêndios: "NEX 10% - Meus Bebês". */
export const abilityName = (a) => `NEX ${a.nex}% - ${a.name}`;
