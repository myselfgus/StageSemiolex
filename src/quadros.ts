/**
 * Complemento da Leitura do caso: os quadros dos referenciais (molde fixo, preenchido pelo
 * modelo) e a mudança na fala e nos assuntos ao longo das consultas. É uma chamada ao modelo
 * separada da Leitura, feita depois dela.
 */
export interface Molde {
  id: string; nome: string;
  /** Explicação fixa do referencial, mostrada ao leitor. */
  o_que_e: string;
  /** Cinco posições da escala (nivel 0 a 4). Sem escala: as linhas são só texto. */
  escala: string[] | null;
  itens: { nome: string; o_que_e: string }[];
}

const NIVEL = ["muito baixo", "baixo", "médio", "alto", "muito alto"];

export const MOLDES: Molde[] = [
  { id: "rdoc", nome: "RDoC",
    o_que_e: "Research Domain Criteria, do Instituto Nacional de Saúde Mental dos Estados Unidos. Em vez de diagnósticos, descreve o funcionamento por sistemas: como a pessoa lida com ameaça e perda, com prazer e motivação, com o pensamento, com os outros, com o nível de ativação e com o movimento.",
    escala: ["não aparece", "aparece pouco", "moderado", "aparece muito", "central"],
    itens: [
      { nome: "Valência negativa", o_que_e: "Respostas a ameaça, perda e frustração: medo, ansiedade, tristeza." },
      { nome: "Valência positiva", o_que_e: "Prazer, motivação e busca de recompensa." },
      { nome: "Sistemas cognitivos", o_que_e: "Atenção, memória, linguagem e controle do pensamento." },
      { nome: "Processos sociais", o_que_e: "Vínculo, comunicação e percepção de si e dos outros." },
      { nome: "Ativação e regulação", o_que_e: "Energia, sono e nível de alerta." },
      { nome: "Sensório-motor", o_que_e: "Movimento, ação e hábitos motores." },
    ] },
  { id: "hitop", nome: "HiTOP",
    o_que_e: "Hierarchical Taxonomy of Psychopathology. Organiza o sofrimento psíquico em espectros contínuos, em vez de categorias separadas: cada pessoa tem mais ou menos de cada um.",
    escala: ["ausente", "leve", "moderado", "marcado", "muito marcado"],
    itens: [
      { nome: "Internalizante", o_que_e: "Ansiedade, tristeza, medo, culpa." },
      { nome: "Somatoforme", o_que_e: "Sofrimento que aparece como queixa no corpo." },
      { nome: "Transtorno do pensamento", o_que_e: "Ideias e percepções incomuns." },
      { nome: "Desinibição", o_que_e: "Impulsividade e dificuldade de frear." },
      { nome: "Antagonismo", o_que_e: "Hostilidade e conflito com os outros." },
      { nome: "Desapego", o_que_e: "Afastamento e pouca expressão de afeto." },
    ] },
  { id: "big5", nome: "Big Five",
    o_que_e: "Modelo dos cinco grandes traços de personalidade, o mais usado em pesquisa. Descreve tendências estáveis do jeito de ser; não é diagnóstico.",
    escala: NIVEL,
    itens: [
      { nome: "Neuroticismo", o_que_e: "Tendência a sentir emoções negativas com intensidade." },
      { nome: "Extroversão", o_que_e: "Busca de contato, conversa e estímulo." },
      { nome: "Abertura", o_que_e: "Interesse por ideias, reflexão e novidade." },
      { nome: "Amabilidade", o_que_e: "Cooperação e cuidado com o outro." },
      { nome: "Conscienciosidade", o_que_e: "Organização, disciplina e persistência." },
    ] },
  { id: "perma", nome: "PERMA",
    o_que_e: "Modelo de bem-estar de Martin Seligman. Olha para o que sustenta uma vida boa, não para sintomas.",
    escala: NIVEL,
    itens: [
      { nome: "Emoção positiva", o_que_e: "Alegria, alívio, gratidão, tranquilidade." },
      { nome: "Engajamento", o_que_e: "Envolver-se a fundo em atividades." },
      { nome: "Relações", o_que_e: "Vínculos que apoiam." },
      { nome: "Sentido", o_que_e: "Sentir que a vida tem propósito." },
      { nome: "Realização", o_que_e: "Alcançar metas e perceber-se capaz." },
    ] },
  { id: "whodas", nome: "WHODAS 2.0",
    o_que_e: "Instrumento da Organização Mundial da Saúde que avalia o funcionamento no dia a dia em seis áreas.",
    escala: ["nenhuma dificuldade", "dificuldade leve", "moderada", "grave", "extrema"],
    itens: [
      { nome: "Cognição", o_que_e: "Compreender, concentrar-se e comunicar-se." },
      { nome: "Mobilidade", o_que_e: "Locomover-se e sair de casa." },
      { nome: "Autocuidado", o_que_e: "Sono, alimentação, higiene." },
      { nome: "Relações com as pessoas", o_que_e: "Conviver e manter vínculos." },
      { nome: "Atividades de vida", o_que_e: "Casa, trabalho e estudo." },
      { nome: "Participação", o_que_e: "Vida social e na comunidade." },
    ] },
  { id: "redes", nome: "Teoria de redes",
    o_que_e: "Abordagem em que o sofrimento não vem de uma causa única: estados e sintomas se mantêm uns aos outros por ligações. Importa quais pontos são centrais e onde uma mudança se espalha.",
    escala: null,
    itens: [
      { nome: "Pontos centrais", o_que_e: "Os temas a que mais coisas se ligam." },
      { nome: "Ligações que mantêm o sofrimento", o_que_e: "O que alimenta o quê." },
      { nome: "Pontes", o_que_e: "Temas que ligam áreas diferentes da vida." },
      { nome: "Onde uma mudança teria mais efeito", o_que_e: "O ponto de onde a melhora se espalha." },
    ] },
];

const moldeTexto = MOLDES.map((m, i) => `${i + 1}. ${m.nome} — ${m.escala ? `nivel de 0 a 4: ${m.escala.map((e, k) => `${k} = ${e}`).join("; ")}` : "sem escala: nivel -1 e tendencia \"não se aplica\""}. Linhas, nesta ordem: ${m.itens.map((it) => `${it.nome} (${it.o_que_e.replace(/\.$/, "")})`).join("; ")}.`).join("\n");

export const INSTRUCOES_COMPL = `Você completa a aba "Leitura do caso" de um painel com as análises ASL, VDLP e GEM das consultas de um paciente. A Leitura do caso é o documento que o paciente recebe. Você escreve duas partes dela: os quadros dos referenciais e a mudança na fala e nos assuntos.

Você recebe, para cada consulta (da mais antiga para a mais recente), os JSON que existirem dela:
- ASL (Análise Sistêmica Linguística): contagens e descrições da fala do paciente em oito domínios (estrutura das frases, vocabulário e emoções, coesão e coerência, atos de fala, tempos verbais, fluência, densidade, marcas de ênfase), com a leitura de cada domínio e a síntese da consulta.
- VDLP: quinze dimensões numéricas calculadas a partir da ASL.
- GEM: grafo de eventos, clusters (temas), fluxos e caminhos emergenáveis.
- LAS e EDL, quando houver: a leitura da fala em oito domínios e as dimensões em quatro grupos.
- ASL_NOVA (a ASL no formato novo): a consulta vez de fala por vez de fala (percurso), oito domínios (morfossintaxe, semântica, pragmática, coerência e coesão, complexidade, fluência, consistência, predição) com leitura e evidências, e a síntese com os referenciais RDoC, HiTOP, Big Five, PERMA, WHODAS 2.0 e rede.
- EDLP (Estudo Dimensional da Linguagem e Pensamento): 27 indicadores em quatro conjuntos (afetivo, cognitivo, linguístico, referencial/relacional/metalinguístico), de três origens (calculado no texto, trazido da ASL, pontuado no EDLP), e a série ao longo das consultas.
Há pacientes só com a ASL nova e o EDLP.
E, no fim, a Leitura do caso já escrita. Mantenha a coerência com ela e não a repita.

Leia tudo antes de escrever.

Como escrever:
- Português do Brasil, em terceira pessoa, falando do paciente pelo primeiro nome.
- Linguagem comum, direta e literal, que o próprio paciente entenda. Sem metáforas, sem vocabulário inventado, sem jargão: se um termo técnico for necessário, diga o que ele quer dizer.
- Não justifique com dados: não cite valores, siglas de dimensão (v1, v9), identificadores, nomes de métrica, nem falas para provar o que diz. O material serve para você compreender; o leitor recebe a conclusão, em texto corrido e coeso.
- Não marque de qual consulta veio cada coisa. Quando a ordem no tempo importar, diga em palavras ("nas primeiras consultas", "na última").
- Não invente fatos. Se o material não sustenta algo, não escreva.

"quadros": exatamente seis, um para cada referencial, nesta ordem, com exatamente as linhas indicadas, na ordem indicada. O painel já mostra ao leitor o que cada referencial e cada linha são; você só situa o paciente.
${moldeTexto}
Em cada quadro:
- "referencial": o nome.
- "linhas": uma para cada linha do molde. "item": o nome da linha, igual ao do molde. "nivel": o número da posição do paciente hoje na escala do referencial, considerando todas as consultas e dando mais peso às mais recentes; use -1 quando o material não permite estimar. "tendencia": "sobe", "desce", "estável" ou "oscila", conforme o nível mudou da primeira à última consulta; "não se aplica" quando há uma só consulta, quando nivel é -1 ou quando o referencial não tem escala. "leitura": uma ou duas frases curtas dizendo como isso aparece na vida e na fala deste paciente.
- "sintese": uma ou duas frases: o que esse referencial ajuda a entender sobre o paciente.

"fala": o que mudou no jeito de falar ao longo das consultas, a partir dos domínios da ASL (de quem e de que tempo ele fala, palavras de emoção, certeza e dúvida, como liga as ideias, fluência, tamanho e construção das frases, pedidos e expressão direta de sentimento).
- "texto": de dois a quatro parágrafos que contem essa mudança e o que ela quer dizer na prática.
- "mudancas": de três a sete itens, os que mais importam. "aspecto": nome comum do que mudou (por exemplo "Falar de si", "Falar do futuro", "Certeza no que diz"). "antes": como era nas primeiras consultas, em poucas palavras. "depois": como está nas últimas. "na_pratica": uma frase dizendo o que essa mudança quer dizer na vida dele.
Com uma só consulta, descreva como a fala é: deixe "antes" vazio e ponha a descrição em "depois".

"temas": o que mudou nos assuntos ao longo das consultas, a partir dos assuntos da ASL e dos clusters, fluxos e caminhos do GEM: o que saiu de cena, o que entrou, o que voltou com outro nome, o que passou de problema a recurso.
- "texto": de um a três parágrafos.
- "mudancas": de três a seis itens. "tema": o assunto, em palavras comuns. "percurso": como ele apareceu e mudou ao longo das consultas, em uma ou duas frases. "na_pratica": o que isso quer dizer na prática.`;

const TEXTOS = { type: "ARRAY", items: { type: "STRING" } };
export const ESQUEMA_COMPL = {
  type: "OBJECT",
  properties: {
    quadros: { type: "ARRAY", items: { type: "OBJECT", properties: {
      referencial: { type: "STRING" }, sintese: { type: "STRING" },
      linhas: { type: "ARRAY", items: { type: "OBJECT", properties: { item: { type: "STRING" }, nivel: { type: "INTEGER" }, tendencia: { type: "STRING", enum: ["sobe", "desce", "estável", "oscila", "não se aplica"] }, leitura: { type: "STRING" } }, required: ["item", "nivel", "tendencia", "leitura"] } },
    }, required: ["referencial", "linhas", "sintese"] } },
    fala: { type: "OBJECT", properties: { texto: TEXTOS, mudancas: { type: "ARRAY", items: { type: "OBJECT", properties: { aspecto: { type: "STRING" }, antes: { type: "STRING" }, depois: { type: "STRING" }, na_pratica: { type: "STRING" } }, required: ["aspecto", "antes", "depois", "na_pratica"] } } }, required: ["texto", "mudancas"] },
    temas: { type: "OBJECT", properties: { texto: TEXTOS, mudancas: { type: "ARRAY", items: { type: "OBJECT", properties: { tema: { type: "STRING" }, percurso: { type: "STRING" }, na_pratica: { type: "STRING" } }, required: ["tema", "percurso", "na_pratica"] } } }, required: ["texto", "mudancas"] },
  },
  required: ["quadros", "fala", "temas"],
};
/** includeThoughts: os resumos do raciocínio chegam pelo stream desde o começo e mantêm a conexão aberta (sem eles, o gateway devolve 524). */
export const GERACAO_COMPL = { responseMimeType: "application/json", responseSchema: ESQUEMA_COMPL, thinkingConfig: { thinkingLevel: "high", includeThoughts: true } };

export interface Complemento {
  quadros: { referencial: string; sintese: string; linhas: { item: string; nivel: number; tendencia: string; leitura: string }[] }[];
  fala: { texto: string[]; mudancas: { aspecto: string; antes: string; depois: string; na_pratica: string }[] };
  temas: { texto: string[]; mudancas: { tema: string; percurso: string; na_pratica: string }[] };
}
export interface RegistroComplemento {
  id: string; leitura_id: string; status: "gerando" | "pronta" | "erro"; criada_em: string; concluida_em: string | null;
  modelo: string; log_id: string | null; uso: unknown; duracao_ms: number | null; conteudo: Complemento | null; erro: string | null;
}
