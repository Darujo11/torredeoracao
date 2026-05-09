// Devocionais diários — selecionados deterministicamente pelo dia do ano.
export interface Devotional {
  title: string;
  verse: string;
  reference: string;
  body: string[]; // parágrafos
}

export const DEVOTIONALS: Devotional[] = [
  {
    title: "Sentinelas que não se calam",
    verse: "Sobre os teus muros, ó Jerusalém, pus atalaias que todo o dia e toda a noite jamais se calarão.",
    reference: "Isaías 62:6",
    body: [
      "Há um chamado antigo que ressoa até hoje: o Senhor procura sentinelas. Não soldados que lutam apenas com armas, mas vigias que oram sem cessar sobre as muralhas das cidades, das famílias, das igrejas.",
      "Ser sentinela é assumir uma posição de fé. É olhar para o horizonte enquanto a maioria dorme. É confiar que cada minuto de oração é tijolo no muro espiritual que o inimigo não atravessa.",
      "Hoje, ao reservar seu turno, lembre-se: você não está só. Antes de você alguém orou, depois de você alguém orará. Você é elo de uma corrente que atravessa a noite.",
      "Que sua oração seja simples e sincera. Não precisa de palavras bonitas — precisa de coração inteiro.",
      "Reflita: Que muralha o Senhor te chamou para guardar nesta estação?",
    ],
  },
  {
    title: "A oração que não cessa",
    verse: "Orai sem cessar.",
    reference: "1 Tessalonicenses 5:17",
    body: [
      "Paulo não escreveu uma sugestão, mas uma forma de viver. Orar sem cessar não é estar de joelhos o dia todo — é manter o coração conectado, como uma chama acesa no canto da casa.",
      "Cada respiração pode ser oração. Cada decisão, um diálogo. Cada agradecimento, um culto.",
      "A vigília de 24h da Torre é um espelho disso: a igreja inteira respirando junto, em turnos, formando um único fôlego que não se interrompe.",
      "Quando você reserva quinze minutos, está dizendo ao mundo invisível: aqui há gente acordada.",
      "Reflita: O que tem te impedido de manter o coração em conversa contínua com Deus?",
    ],
  },
  {
    title: "Vigiar antes de cair",
    verse: "Vigiai e orai, para que não entreis em tentação.",
    reference: "Mateus 26:41",
    body: [
      "Jesus disse isso no Getsêmani, na noite mais pesada. Os discípulos estavam cansados. O Mestre estava em agonia. E ainda assim, Ele insistia: vigiem.",
      "Vigiar é escolher estar desperto antes que a queda chegue. É colocar oração onde ainda não há crise.",
      "Quantas batalhas teriam sido evitadas se tivéssemos orado antes? A oração preventiva é mais barata que a oração de socorro.",
      "Hoje, ore por aquilo que ainda não aconteceu. Por aquele jovem antes da escolha errada. Por aquele casamento antes da fissura. Por aquela cidade antes da tempestade.",
      "Reflita: Por quem você precisa vigiar hoje, antes que seja tarde?",
    ],
  },
  {
    title: "A casa que o Senhor edifica",
    verse: "Se o Senhor não edificar a casa, em vão trabalham os que a edificam.",
    reference: "Salmos 127:1",
    body: [
      "Há esforço humano que dá frutos, e há esforço humano que evapora. A diferença está em quem coloca a primeira pedra.",
      "Antes de construir qualquer coisa — um ministério, um relacionamento, um sonho — pergunte: foi Ele quem mandou erguer?",
      "A oração é o lugar onde reconhecemos que não somos os donos da obra. Somos pedreiros chamados, não arquitetos da própria glória.",
      "Quando o Senhor edifica, o muro fica. Quando somos nós, o muro cai na primeira chuva.",
      "Reflita: Que parte da sua vida você tem tentado edificar sozinho?",
    ],
  },
  {
    title: "Buscar enquanto se acha",
    verse: "Buscai ao Senhor enquanto se pode achar, invocai-o enquanto está perto.",
    reference: "Isaías 55:6",
    body: [
      "Há temporadas de céu aberto. Momentos em que o Espírito sopra perto, em que o coração se inflama com facilidade.",
      "Esses momentos não duram para sempre — não porque Deus se afasta, mas porque a vida endurece, distrai, embota.",
      "Quando você sente o chamado para orar, não adie. Quando o desejo de buscar surge, não negocie com ele. Atenda enquanto está perto.",
      "Sua presença na Torre hoje é resposta a esse chamado. Você ouviu — e veio.",
      "Reflita: Há algo que o Senhor tem sussurrado e você tem adiado?",
    ],
  },
  {
    title: "Oração que sobe como incenso",
    verse: "Sua oração subiu como incenso diante do Senhor.",
    reference: "Apocalipse 5:8",
    body: [
      "No céu, suas orações têm peso, cheiro, valor. Não são palavras perdidas no ar — são incenso guardado em taças de ouro.",
      "Talvez você ore e sinta que nada acontece. Continue. O céu está coletando.",
      "Cada pedido por aquele filho, cada lágrima por aquela cidade, cada sussurro de socorro está sendo preservado diante do trono.",
      "O que parece silêncio aqui é fragrância lá em cima.",
      "Reflita: Que oração antiga você precisa renovar hoje, confiando que ela ainda está diante do trono?",
    ],
  },
  {
    title: "Misericórdias da manhã",
    verse: "As misericórdias do Senhor se renovam a cada manhã.",
    reference: "Lamentações 3:23",
    body: [
      "Jeremias escreveu isso em meio às ruínas de Jerusalém. Tudo havia caído. E ainda assim ele enxergou: amanhã haverá manhã, e na manhã haverá misericórdia nova.",
      "Você não precisa carregar o ontem como peso. As falhas de hoje não definem a oração de amanhã.",
      "Cada novo dia é um convite para começar outra vez — com fôlego novo, com fé renovada, com perdão fresco.",
      "Se você falhou em orar ontem, ore hoje. Se ontem foi seco, hoje pode ser fonte.",
      "Reflita: Que peso de ontem você precisa entregar para receber a misericórdia de hoje?",
    ],
  },
  {
    title: "O Pastor que basta",
    verse: "O Senhor é meu pastor, nada me faltará.",
    reference: "Salmos 23:1",
    body: [
      "Davi não disse 'nada me falta' — disse 'nada me faltará'. É declaração de futuro, é confiança que se estende.",
      "Ter o Senhor como pastor não significa não passar por vales. Significa não passar sozinho.",
      "Sua intercessão hoje é, em parte, isto: lembrar a outros que existe um Pastor que vai à frente, que conhece o caminho, que conta cada ovelha.",
      "E também é deixar-se pastorear. Não só orar pelos outros, mas ser ovelha simples diante d'Ele.",
      "Reflita: Em que área você tem agido como pastor de si mesmo, em vez de se deixar pastorear?",
    ],
  },
  {
    title: "A seara e os trabalhadores",
    verse: "A seara é grande, mas os trabalhadores são poucos. Rogai, pois, ao Senhor da seara.",
    reference: "Lucas 10:2",
    body: [
      "Jesus não disse 'recrutem trabalhadores'. Disse 'rogai'. A primeira resposta à falta de gente não é campanha — é oração.",
      "Quando você olha para os turnos vagos da Torre e sente o peso, esse peso é santo. É o mesmo peso que Jesus sentiu ao ver as multidões cansadas.",
      "Ore para que o Senhor levante mais sentinelas. Ore por nomes específicos. Ore para que os corações endurecidos da sua igreja se abram para a vigília.",
      "E, se possível, seja você um dos trabalhadores na hora vaga.",
      "Reflita: Por quais nomes você pode orar hoje, pedindo que o Senhor os chame para a Torre?",
    ],
  },
  {
    title: "Quando dois concordam",
    verse: "Se dois dentre vós concordarem na terra acerca de qualquer coisa que pedirem, ser-lhes-á feito.",
    reference: "Mateus 18:19",
    body: [
      "Há poder no acordo. Não no número, mas na unidade de coração.",
      "A Torre é, no fundo, um grande acordo: dezenas, centenas de pessoas dizendo amém ao mesmo Pai pelas mesmas coisas, em horários diferentes.",
      "Quando você ora, você não ora sozinho. Há outro intercessor que orou há quinze minutos. Há outro que orará daqui a quinze. E há o Espírito que costura tudo.",
      "Hoje, escolha alguém com quem concordar em oração. Mande uma mensagem. Combinem um pedido. Vejam o céu se mover.",
      "Reflita: Com quem o Espírito está te chamando para concordar em oração nesta semana?",
    ],
  },
  {
    title: "A oração do justo",
    verse: "Muito pode, por sua eficácia, a súplica do justo.",
    reference: "Tiago 5:16",
    body: [
      "Tiago não está falando de pessoas perfeitas. Está falando de pessoas inteiras — gente que decidiu andar com Deus de coração reto.",
      "Sua oração tem peso porque o Senhor olha para o coração antes de olhar para as palavras.",
      "Antes de orar pelos outros, deixe que o Espírito alinhe o que precisa ser alinhado em você. Confesse o que precisa ser confessado. Perdoe quem precisa ser perdoado.",
      "Oração eficaz começa em coração limpo.",
      "Reflita: Há algo que precisa ser acertado em você antes que sua oração suba com plena liberdade?",
    ],
  },
  {
    title: "O Espírito que intercede",
    verse: "O próprio Espírito intercede por nós com gemidos inexprimíveis.",
    reference: "Romanos 8:26",
    body: [
      "Há dias em que você não sabe o que orar. A vida pesa, as palavras somem, o coração só geme.",
      "Esses são os dias em que o Espírito ora por dentro de você. Ele traduz seu silêncio em palavras que o Pai entende.",
      "Você não precisa ser eloquente. Não precisa ter teologia perfeita. Precisa apenas estar diante d'Ele.",
      "Quando faltar palavras, fique. O Espírito completa.",
      "Reflita: Você consegue se permitir orar sem palavras hoje?",
    ],
  },
  {
    title: "Habitar no secreto",
    verse: "Aquele que habita no esconderijo do Altíssimo, à sombra do Onipotente descansará.",
    reference: "Salmos 91:1",
    body: [
      "Habitar é diferente de visitar. O salmista fala de morada, não de passagem.",
      "A Torre te ensina a habitar — voltar sempre, encontrar o mesmo lugar, conhecer o mesmo Pai.",
      "No esconderijo, o barulho do mundo perde força. As ameaças encolhem. A alma respira.",
      "Hoje, mais que pedir, descanse. Mais que falar, ouça. Habite.",
      "Reflita: Onde fica seu esconderijo com o Pai? Quando foi a última vez que você o visitou só para ficar?",
    ],
  },
  {
    title: "A fé que move muralhas",
    verse: "Em verdade vos digo que, se tiverdes fé como um grão de mostarda, direis a este monte: passa daqui para acolá, e há de passar.",
    reference: "Mateus 17:20",
    body: [
      "Jesus não falou de fé grande. Falou de fé pequena, do tamanho de uma semente. Mas viva.",
      "Talvez sua fé hoje seja minúscula. Tudo bem. Plante-a no terreno da oração e veja o que cresce.",
      "Os montes que parecem intransponíveis na sua vida — relacionamentos quebrados, vícios, finanças, doenças — não são maiores que a palavra do Pai.",
      "Aponte sua fé para o monte certo. E ore com a coragem de quem espera ver.",
      "Reflita: Que monte você precisa começar a chamar pelo nome em oração?",
    ],
  },
];

export function devotionalOfDay(date = new Date()): Devotional {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return DEVOTIONALS[dayOfYear % DEVOTIONALS.length];
}

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
