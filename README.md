<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca/voither-fina-escuro.svg">
    <img src="docs/marca/voither-fina.svg" alt="Voither" width="240">
  </picture>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/marca/sema-logo-escuro.svg">
    <img src="docs/marca/sema-logo.svg" alt="Voither Sema" width="340">
  </picture>
</p>

<h1 align="center">Voither Sema · análise da linguagem ao longo das consultas</h1>

<p align="center">
  <img alt="Em produção" src="https://img.shields.io/badge/status-em%20produ%C3%A7%C3%A3o-7945AB?style=flat-square">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers%20%C2%B7%20Agents%20SDK%20%C2%B7%20Containers-7945AB?style=flat-square">
  <img alt="Análise da linguagem" src="https://img.shields.io/badge/an%C3%A1lise-ASL%20%C2%B7%20EDLP%20%C2%B7%20VDLP%20%C2%B7%20GEM-7945AB?style=flat-square">
</p>

---

O **Sema** mostra o que a **fala** do paciente diz ao longo das consultas. Ele lê as análises linguísticas de cada consulta e as transforma em painéis, linhas do tempo, grafos em movimento e uma **Leitura do caso** escrita por um agente, com os referenciais clínicos que sustentam cada observação.

O ponto de partida é uma ideia da semiologia: a forma como a pessoa fala (o que retoma, o que evita, como encadeia os assuntos, com que afeto) é um dado clínico tão observável quanto um sinal físico. O Sema não produz essas análises. Ele é a superfície onde elas ficam legíveis, comparáveis entre consultas e rastreáveis até o arquivo de origem.

É uma ferramenta do médico. O paciente vê, na página dele, uma versão própria, preparada aqui, sem a rastreabilidade técnica e sem as hipóteses diagnósticas.

Este repositório é o worker `wls` (WorkerLinguisticSurface), em Cloudflare Workers e TypeScript.

## Sumário

- [Na Voither](#na-voither)
- [As análises](#as-análises)
- [O que o Sema mostra](#o-que-o-sema-mostra)
- [Arquitetura](#arquitetura)
- [De onde vêm os dados](#de-onde-vêm-os-dados)
- [LeituraAgent](#leituraagent)
- [Rastreabilidade de cada leitura](#rastreabilidade-de-cada-leitura)
- [LinguagemAgent](#linguagemagent)
- [Temas ao longo das consultas](#temas-ao-longo-das-consultas)
- [Referenciais](#referenciais)
- [Versão para o paciente](#versão-para-o-paciente)
- [Exportação em PDF](#exportação-em-pdf)
- [Pontos de acesso](#pontos-de-acesso)
- [Ligações com a plataforma](#ligações-com-a-plataforma)
- [Segurança e privacidade](#segurança-e-privacidade)
- [Identidade visual](#identidade-visual)
- [Recursos e dados](#recursos-e-dados)
- [Tecnologia](#tecnologia)
- [Comandos](#comandos)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Sobre esta cópia pública](#sobre-esta-cópia-pública)
- [Autoria](#autoria)

## Na Voither

A **Voither** é a plataforma. Cada módulo dela tem um nome, um ícone e uma cor. Este repositório é o **Voither Sema** (Worker `wls`).

| | Módulo | Papel | Cor | Código público |
|---|---|---|---|---|
| <img src="docs/marca/praticien.svg" alt="" height="22"> | Voither Praticien | médico | esmeralda `#00764F` | [StagePraticien](https://github.com/myselfgus/StagePraticien) |
| <img src="docs/marca/utente.svg" alt="" height="22"> | Voither Utente | paciente | safira `#3A58C3` | [WorkerPatientAgent](https://github.com/myselfgus/WorkerPatientAgent) |
| <img src="docs/marca/kalender.svg" alt="" height="22"> | Voither Kalender | agenda | água-marinha `#008399` | [StageSchedular](https://github.com/myselfgus/StageSchedular) |
| <img src="docs/marca/ambiance.svg" alt="" height="22"> | Voither Ambiance | consulta | rubi `#AF283D` | [StageAmbiance](https://github.com/myselfgus/StageAmbiance), [WorkerScribeMeetings](https://github.com/myselfgus/WorkerScribeMeetings) |
| <img src="docs/marca/sema.svg" alt="" height="22"> | **Voither Sema** | linguagem | ametista `#7945AB` | [StageSemiolex](https://github.com/myselfgus/StageSemiolex) |
| <img src="docs/marca/apotheca.svg" alt="" height="22"> | Voither Apotheca | prescrição | topázio `#AB7306` | [apotheca](https://github.com/myselfgus/apotheca) |
| <img src="docs/marca/ward.svg" alt="" height="22"> | Voither Ward | gestão | cornalina `#B64E10` | — |
| <img src="docs/marca/polypress.svg" alt="" height="22"> | Voither Polypress | mídia | turmalina `#A8347F` | [WorkerMultimodalMedia](https://github.com/myselfgus/WorkerMultimodalMedia) |

Infraestrutura comum aos módulos: [WorkerDevelopWorker](https://github.com/myselfgus/WorkerDevelopWorker), [UsersAccessEntrance](https://github.com/myselfgus/UsersAccessEntrance), [TrainingNewTrainees](https://github.com/myselfgus/TrainingNewTrainees), [LinguisticClinicalCorpus](https://github.com/myselfgus/LinguisticClinicalCorpus), [StageRTT](https://github.com/myselfgus/StageRTT), [StageMCP](https://github.com/myselfgus/StageMCP).

### Com quem este serviço conversa

```mermaid
flowchart LR
  n_wls(["Voither Sema<br/>wls"]):::sema
  n_uae["UAE<br/>uae"]
  n_tnt["TNT<br/>tnt"]
  n_wai_bucket["wai-bucket"]
  n_dr_doctor["Voither Praticien<br/>dr-doctor"]:::praticien
  n_wsk["PatientAgent<br/>wsk"]:::utente
  n_wls -->|"fetch"| n_uae
  n_wls -->|"TntRpc"| n_tnt
  n_wls -->|"WaiRPC"| n_wai_bucket
  n_dr_doctor -->|"WlsRPC"| n_wls
  n_wsk -->|"WlsRPC"| n_wls
  classDef praticien stroke:#00764F,stroke-width:2px
  classDef utente stroke:#3A58C3,stroke-width:2px
  classDef sema stroke:#7945AB,stroke-width:2px
  style n_wls stroke-width:4px
```

As setas vêm das ligações de serviço declaradas no `wrangler.jsonc` deste repositório e dos outros repositórios públicos da Voither. O rótulo da seta é o ponto de entrada chamado (`fetch` quando a chamada é HTTP).

## As análises

O Sema lê cinco tipos de análise, cada uma um arquivo JSON por consulta.

| Sigla | Nome | O que descreve |
|---|---|---|
| **ASL** | Análise Sistêmica Linguística | a consulta vez de fala por vez de fala: coerência e coesão, percurso dos temas, afeto, domínios e síntese |
| **EDLP** | Estudo Dimensional da Linguagem e Pensamento | 27 indicadores em quatro conjuntos (afetivo, cognitivo, linguístico, referencial), cada um com três origens: calculado, vindo da ASL e pontuado |
| **VDLP** | dimensões da linguagem e do pensamento, formato anterior | interpretação integrada, padrão dominante e cada dimensão comparada com o esperado |
| **GEM** | grafo de eventos da consulta | eventos, agrupamentos por tema, ligações, fluxos e caminhos |
| **LAS e EDL** | Leitura da linguagem e Estudo Dimensional, formato anterior | leitura por consulta e leitura longitudinal |

Os formatos mais novos (ASL nova e EDLP) e os anteriores (ASL, VDLP e GEM juntos; LAS e EDL) convivem. O Sema reconhece cada um pela forma do arquivo e pelo nome, e diz na tela quando uma consulta não tem determinada análise e por quê.

## O que o Sema mostra

| Superfície | Endereço | O que o médico vê |
|---|---|---|
| **Início** | `/wls` | escolha do paciente com busca, linha do tempo das consultas, Leitura do caso com o andamento ao vivo da geração, e os cartões de cada consulta |
| **ASL** | `/asl` | Visão, Percurso, Afeto, Domínios, Referenciais e Ao longo das consultas |
| **EDLP** | `/edlp` | Visão dos quatro conjuntos, De onde vem (origens, indicadores, conjuntos, grafo), Conjuntos, Linha da consulta, Temas e Ao longo das consultas |
| **Painel** | `/` | visão geral, eventos, agrupamentos, fluxos e caminhos, evolução e leitura, com todas as consultas do paciente |
| **Grafo em movimento** | `/grafo` | o desenho dos eventos e estados ao longo de uma consulta, passo a passo, com um roteiro em texto |

As cores das três origens dos indicadores foram validadas quanto ao contraste no tema claro e no escuro, e sempre vêm com símbolo e nome, nunca só com cor. Um paciente fictício de exemplo acompanha o código, para que as páginas possam ser vistas sem dados reais.

## Arquitetura

```mermaid
flowchart LR
  subgraph entradas[Entradas]
    web[Páginas]
    mcp[MCP<br/>com o painel como app]
    rpc[WlsRPC<br/>outros workers]
    cron[Cron<br/>a cada 2 horas]
  end

  subgraph worker[worker wls]
    rotas[Rotas e API]
    la[LeituraAgent<br/>um por paciente · SQLite]
    lg[LinguagemAgent<br/>um por paciente]
    tex[LatexContainer<br/>TeX Live]
    est[Páginas estáticas<br/>D3]
  end

  subgraph fora[Voither e modelos]
    uae[UAE]
    wai[Pastas dos pacientes<br/>somente leitura]
    tnt[TNT<br/>agente de decisão]
    am[(Agent Memory<br/>wls-patients)]
    gem{{Gemini pelo AI Gateway}}
  end

  web --> uae
  web --> rotas
  mcp --> rotas
  rpc --> rotas
  cron --> lg
  rotas --> est
  rotas --> wai
  rotas --> la
  rotas --> lg
  rotas --> tex
  la --> gem
  la --> wai
  lg --> am
  lg --> tnt
  lg --> gem
```

| Recurso | Uso |
|---|---|
| Durable Object `LeituraAgent` (SQLite) | leituras geradas e o registro completo de cada geração |
| Durable Object `LinguagemAgent` | memória linguística do paciente e respostas a outros agentes |
| Container `LatexContainer` | TeX Live completo para compilar os PDFs (até 3 instâncias) |
| Agent Memory `wls-patients` | um perfil por paciente |
| Assets | páginas, D3 e as fontes dos PDFs; todo pedido passa pelo worker antes |
| Cron | a cada 2 horas, confere os pacientes com análise e grava na memória o que for novo |

## De onde vêm os dados

O Sema **não escreve** nas análises. Ele lê a pasta de cada paciente por um serviço de leitura; a única gravação é o PDF exportado.

```
patients/{slug}/
└── AAAA-MM-DD_n/                  uma pasta por consulta
    ├── asl-vdlp-gem/              ASL, VDLP e GEM (formato anterior), LAS e EDL
    └── wls/
        ├── asl-nova.json          ASL no formato novo
        ├── edlp.json              EDLP
        └── *.pdf                  documentos exportados
```

```mermaid
flowchart LR
  t[Transcrição da consulta] --> a[Análises linguísticas<br/>feitas fora daqui]
  a --> p[(Pasta da consulta)]
  p --> s[Sema lê e confere a forma]
  s --> v[Painéis e linha do tempo]
  s --> l[Leitura do caso]
  s --> m[Memória linguística]
  s --> x[PDF]
  s --> u[Versão para o paciente]
```

O painel no formato anterior só inclui as consultas que têm os três arquivos (ASL, VDLP e GEM). Cada arquivo lido vem acompanhado do SHA-256 dos seus bytes, que é o que permite saber depois se algo mudou.

## LeituraAgent

Um agente por paciente escreve a **Leitura do caso** e a aba **Frameworks e hipóteses** a partir de todas as análises de todas as consultas. A geração usa o modelo mais forte disponível, com raciocínio extenso e sem limite de tamanho de resposta, pelo AI Gateway, onde a chave do provedor fica guardada.

A leitura só é refeita quando precisa: quando ainda não existe, quando os arquivos de origem mudaram ou quando o médico pede.

```mermaid
stateDiagram-v2
  [*] --> SemLeitura
  SemLeitura --> Gerando: iniciar
  Gerando --> Pronta: modelo concluiu
  Gerando --> Erro: falha, 3 reinícios ou 30 min sem terminar
  Erro --> Gerando: iniciar de novo
  Pronta --> Pronta: iniciar, arquivos iguais (nada a fazer)
  Pronta --> Gerando: arquivos mudaram ou forçar
  Pronta --> Complemento: quadros dos referenciais
  Complemento --> Pronta
```

```mermaid
sequenceDiagram
  participant P as Página
  participant W as Worker
  participant L as LeituraAgent
  participant B as Pastas do paciente
  participant G as Modelo
  P->>W: POST /api/leitura?p=paciente
  W->>L: iniciar(forcar?)
  L->>B: lê todos os JSON e calcula o SHA-256 de cada um
  alt arquivos iguais aos da última leitura pronta
    L-->>P: leitura pronta, sem gerar
  else mudaram ou não há leitura
    L->>L: registra a geração (arquivos, hashes, modelo)
    L-)G: instruções + análises
    loop enquanto gera
      P->>W: GET /api/leitura/progresso
      W-->>P: texto e resumo do raciocínio até aqui
    end
    G-->>L: leitura
    L->>L: grava o resultado, o consumo e a duração
    L-)G: complemento: quadros dos referenciais
  end
```

O **complemento** é uma segunda chamada, feita depois da leitura: os quadros dos referenciais, num molde fixo que o modelo só preenche, e a mudança na fala e nos assuntos ao longo das consultas.

A página mostra se a leitura pronta está **desatualizada**, comparando os arquivos de agora com os que a originaram, e lista quais mudaram.

## Rastreabilidade de cada leitura

Cada geração fica registrada no SQLite do agente, com tudo o que é preciso para auditar de onde veio o texto.

| Campo | O que guarda |
|---|---|
| arquivos lidos | a chave de cada arquivo e o SHA-256 dos bytes |
| instruções | SHA-256 das instruções usadas |
| entrada | SHA-256 do material enviado ao modelo |
| modelo, provedor e gateway | quem respondeu e por onde |
| identificador do log | a entrada correspondente no AI Gateway |
| consumo | os tokens informados pelo modelo |
| término | o motivo de término devolvido pelo modelo |
| resposta bruta | o que o modelo devolveu, antes de qualquer tratamento |
| duração e tentativas | quanto levou e quantas vezes recomeçou |

O histórico completo das gerações de um paciente fica disponível na página e na API.

## LinguagemAgent

Outros agentes da plataforma (o agente do paciente, o do médico) precisam perguntar sobre as análises sem ler os arquivos inteiros. O LinguagemAgent, um por paciente, cuida disso. Ele não gera análise nenhuma: guarda na memória do paciente o que cada arquivo diz e responde.

- **Memória.** Uma sessão por arquivo e uma para a Leitura do caso. Quando o arquivo muda (SHA-256 diferente), a sessão é apagada e regravada.
- **Perguntas.** Um modelo de decisão, vindo do [TNT](https://github.com/myselfgus/TrainingNewTrainees), escolhe de onde a resposta sai.

```mermaid
flowchart TD
  q[Pergunta de outro agente] --> dec{Modelo de decisão:<br/>a memória basta?}
  dec -->|sim| mem[Resposta direto da memória]
  dec -->|não| forte[Modelo com raciocínio extenso<br/>recebe a memória e o material]
  mem --> r([Resposta])
  forte --> r
  cron[Cron a cada 2 horas] --> sync[Confere os arquivos<br/>grava os novos, regrava os alterados]
  sync --> am[(Agent Memory)]
  am --> mem
  am --> forte
```

## Temas ao longo das consultas

Um mesmo assunto costuma voltar em consultas diferentes com outro nome. Para ligar esses retornos, o Sema compara os agrupamentos de consultas seguidas por semelhança de significado: cada agrupamento vira um vetor (nome mais o resumo dos eventos dele) e dois são ligados quando a semelhança passa de um limiar e um é o mais parecido do outro.

O limiar (0,785) foi calibrado nos dados de uso: os cossenos entre agrupamentos do mesmo paciente ficam entre 0,62 e 0,85. Nada aqui é escrito por modelo de linguagem; os nomes são os que já estão nas análises, e a espessura da linha na tela mostra o quanto a semelhança passa do limiar.

## Referenciais

As leituras trazem, para cada referencial, o que ele é, o resultado, o que significa e por quê:

- **RDoC** (Research Domain Criteria)
- **HiTOP** (Hierarchical Taxonomy of Psychopathology)
- **Big Five**
- **PERMA**
- **WHODAS 2.0** (Organização Mundial da Saúde)
- **Teoria de redes** em psicopatologia, usando os agrupamentos, as ligações e os fluxos do grafo da consulta
- Hipóteses diagnósticas e prognóstico, na Leitura do caso

As hipóteses são apoio ao raciocínio do médico, que é quem conclui.

## Versão para o paciente

A página do paciente, no [Utente](https://github.com/myselfgus/StageUsager), mostra a seção "Seu caso" pedindo os dados aqui a cada abertura. Duas funções preparam essa versão, e nenhuma delas usa modelo: tudo vem dos arquivos e do roteiro.

| Função | O que entrega | O que fica de fora |
|---|---|---|
| `grafoParaPaciente` | o roteiro do grafo em movimento de cada consulta e o que o desenho usa (eventos, temas, ligações, fluxos, caminhos) | o passo "O que foi dito", as falas literais (entra o resumo do momento) e a série ao longo das consultas |
| `linguagemParaPaciente` | a síntese da ASL, cada domínio com o que significa e por quê, e a VDLP como leitura | citações, cálculos e evidências textuais |

## Exportação em PDF

O médico escolhe as consultas e, em grupos, o que entra: Leitura do caso, as vistas da ASL, as vistas do EDLP e a série ao longo das consultas; e, para cada grupo, textos, gráficos, trechos da fala e a explicação de cada medida.

```mermaid
flowchart LR
  esc[Escolha de consultas e seções] --> dados[Mesmos dados das páginas]
  dados --> tex[Documento LaTeX<br/>capa, seções, gráficos em TikZ]
  tex --> fontes[Fontes da página<br/>enviadas junto]
  fontes --> cont[LatexContainer<br/>LuaLaTeX, 3 passagens]
  cont -->|ok| pdf[PDF<br/>guardado na pasta do paciente]
  cont -->|erro| log[422 com o fim do log]
  tex --> baixar[Baixar o .tex]
```

Os gráficos do PDF são desenhados em TikZ a partir das mesmas linhas que a página usa, com as mesmas fontes e cores, para o documento impresso e a tela dizerem a mesma coisa. O container usa a imagem oficial do TeX Live, fixada pelo digest. Como a imagem não traz servidor HTTP, o worker a inicia com um servidor pequeno de compilação.

## Pontos de acesso

### API das páginas

| Rota | O que devolve ou faz |
|---|---|
| `GET /api/pacientes` | pacientes; com `analisados=1`, só os que têm análise |
| `GET /api/wls?p=` | resumo das consultas para o Início |
| `GET /api/consulta?p=&c=` | os arquivos de uma consulta, com o SHA-256 de cada um |
| `GET /api/painel?p=` | linhas do painel de todas as consultas completas |
| `GET /api/asl?p=`, `/api/edlp?p=`, `/api/las?p=` | as análises de cada tipo, em ordem de data |
| `GET /api/temas?p=` | temas ligados entre consultas |
| `GET /api/linguagem?p=` | medidas da fala ao longo das consultas |
| `GET /api/roteiro?p=` | roteiro do grafo em movimento |
| `GET /api/leitura?p=` | estado da leitura; com `conferir=1`, se está desatualizada |
| `POST /api/leitura?p=` | inicia a geração; `forcar=1` refaz mesmo sem mudança |
| `GET /api/leitura/progresso`, `/api/leitura/historico` | andamento ao vivo e histórico das gerações |
| `GET` e `POST /api/memoria`, `POST /api/perguntar` | memória linguística e perguntas |
| `POST /api/exportar`, `/api/exportar-wls` | PDF ou `.tex` |
| `GET /health`, `/api/latex/saude` | verificação de funcionamento |

### RPC para outros workers (`WlsRPC`)

| Método | Para quê |
|---|---|
| `listarPacientes`, `listarConsultas`, `lerConsulta` | navegar pelas análises |
| `painelPaciente`, `painelHtml`, `linkPainel` | o painel, como dados, como página pronta ou como endereço |
| `leitura`, `gerarLeitura`, `progressoLeitura`, `historicoLeitura` | Leitura do caso |
| `perguntar`, `recordar`, `memoria`, `resumoMemoria`, `sincronizarMemoria` | LinguagemAgent |
| `las` | leitura no formato anterior |
| `grafoParaPaciente`, `linguagemParaPaciente` | versão para o paciente |
| `exportar` | PDF ou `.tex` |

### MCP

O servidor MCP (Streamable HTTP, sem estado) dá a um assistente as mesmas leituras.

| Ferramenta | O que faz |
|---|---|
| `wls_pacientes`, `wls_consultas` | acham o paciente e as consultas |
| `wls_consulta` | os arquivos de uma consulta, com o SHA-256 de cada um |
| `wls_paciente` | linhas do painel de todas as consultas |
| `wls_leitura` | Leitura do caso, com a rastreabilidade |
| `wls_perguntar`, `wls_memoria` | LinguagemAgent |
| `wls_painel` | abre o painel dentro da conversa, como MCP App |

## Ligações com a plataforma

| Serviço | Relação |
|---|---|
| [UAE](https://github.com/myselfgus/UsersAccessEntrance) | entrada e sessão das páginas |
| Pastas dos pacientes | leitura das análises e gravação do PDF exportado |
| [TNT](https://github.com/myselfgus/TrainingNewTrainees) | agente de decisão do LinguagemAgent |
| [Praticien](https://github.com/myselfgus/StagePraticien) | o agente do médico consulta o painel e a leitura |
| [Utente](https://github.com/myselfgus/StageUsager) | "Seu caso" na página do paciente |
| [WSK](https://github.com/myselfgus/WorkerPatientAgent) | o agente do paciente pergunta ao LinguagemAgent |
| [WTM](https://github.com/myselfgus/WorkerTranscribeMeeting) | origem das transcrições que alimentam as análises |

## Segurança e privacidade

- **Páginas e API** só respondem com a sessão do responsável, conferida no UAE a cada pedido. Os arquivos estáticos também passam por essa conferência.
- **Somente leitura.** O Sema não altera as análises; a única gravação é o PDF exportado.
- **Versão para o paciente** é montada aqui, por funções próprias, e não por filtro na página.
- **Rastreabilidade.** Cada leitura aponta para os arquivos exatos que a originaram.
- **Registros** de funcionamento não levam conteúdo clínico.

Este repositório não contém dados de pacientes. O paciente de exemplo é fictício.

## Identidade visual

<p align="center"><img src="docs/marca/sema.svg" alt="Símbolo do Sema" width="96"></p>

A marca é um **theta** em traço, sinal clássico da semiologia, ao lado do nome Sema. A cor é a **ametista** (`#7945AB`), sobre branco e zinco, com um filete fino como fio de seção. A valência aparece em terracota e azul, com cinza no meio.

| Tipografia | Uso |
|---|---|
| Commissioner 300 | títulos |
| Nunito Sans | texto |
| Mulish | subtítulos |
| Lexend | rótulos |
| Familjen Grotesk | números tabulares |

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/marca/modulos-escuro.svg"><img src="docs/marca/modulos.svg" alt="Módulos da Voither: Praticien, Utente, Kalender, Ambiance, Sema, Apotheca, Ward e Polypress" width="520"></picture></p>

## Recursos e dados

Onde este Worker guarda dados e o que ele usa da Cloudflare, lido do `wrangler.jsonc`.

```mermaid
flowchart LR
  W(["Worker<br/>wls"])
  W --- r1{{"Durable Object<br/>LeituraAgent"}}
  W --- r2{{"Durable Object<br/>LatexContainer"}}
  W --- r3{{"Durable Object<br/>LinguagemAgent"}}
  W --- r4["Workers AI"]
  W --- r5["Agent Memory"]
  W --- r6["Containers"]
  W --- r7["Arquivos estáticos"]
  W --- r8["Cron"]
```

| Recurso | Nome | Binding |
|---|---|---|
| Durable Object | `LeituraAgent` | `LEITURA` |
| Durable Object | `LatexContainer` | `LATEX` |
| Durable Object | `LinguagemAgent` | `LINGUAGEM` |
| Workers AI | — | — |
| Agent Memory | — | — |
| Containers | — | — |
| Arquivos estáticos | — | — |
| Cron | — | — |

## Tecnologia

| Camada | Escolha |
|---|---|
| Execução | Cloudflare Workers, TypeScript |
| Agentes | Agents SDK, Durable Objects com SQLite |
| Modelos | Gemini pelo AI Gateway (leitura, respostas e embeddings) |
| Memória | Agent Memory |
| Documentos | LaTeX e TikZ, compilados com LuaLaTeX num Container |
| Páginas | HTML e D3, sem framework |
| Assistentes | MCP e MCP Apps |

Fontes (SIL Open Font License) e D3 mantêm as suas próprias licenças, indicadas nos arquivos.

## Comandos

| Comando | O que roda |
|---|---|
| `npm run build` | `node scripts/build.mjs` |
| `npm run types` | `wrangler types` |
| `npm run check` | `npm run build && tsc --noEmit` |
| `npm run dev` | `npm run build && wrangler dev` |
| `npm run deploy` | `npm run build && wrangler deploy` |

Nesta cópia, os endereços e identificadores do `wrangler.jsonc` são exemplos. Para publicar, é preciso trocar pelos da própria conta Cloudflare.

## Estrutura do repositório

```
src/
  index.ts            rotas, API e cron
  rpc.ts              WlsRPC
  mcp.ts              servidor MCP e app do painel
  acesso.ts           entrada pelo UAE
  bucket.ts           leitura das pastas dos pacientes
  asl.ts, edlp.ts     análises no formato novo
  las.ts              LAS e EDL
  dados.ts            linhas do painel no formato anterior
  wls.ts              resumo das consultas para o Início
  temas.ts            temas ligados entre consultas
  embedding.ts        vetores de significado
  linguagem.ts        medidas da fala ao longo das consultas
  roteiro.ts          roteiro do grafo em movimento
  leitura.ts          LeituraAgent
  quadros.ts          complemento: quadros dos referenciais
  agente.ts           acesso ao LeituraAgent
  memoria.ts          LinguagemAgent
  paciente.ts         versão para a página do paciente
  painel.ts           painel como página pronta e como MCP App
  latex.ts, latexLas.ts, latexWls.ts   documentos em LaTeX
  latexContainer.ts   container de compilação
  exportar.ts         exportação
public/               páginas, exemplo fictício, D3 e fontes dos PDFs
painel-original/      painel de referência com exemplos fictícios
scripts/              build e PDF de exemplo
docs/marca/           identidade visual
```

## Sobre esta cópia pública

- **Estado do código:** igual ao da fonte em 04/12/2026 (commit `2d2da49` da fonte).
- **O que muda em relação à fonte:** 9 arquivos, em que endereços e identificadores de implantação foram trocados por exemplos. Os outros arquivos de código são idênticos, um a um.
- **O que não vem:** as notas internas de desenvolvimento e o histórico de commits, que ficam na fonte.
- **Uso:** público para leitura; todos os direitos reservados. Veja [LICENSE](LICENSE).

## Autoria

Criado e mantido por **Gustavo Mendes e Silva** (IREAJE). Os métodos de análise (ASL, EDLP, VDLP e GEM) são de autoria do mesmo autor. Contato: doctor@drgustavomendes.com.

<p align="center"><img src="docs/marca/sema.svg" alt="" width="28"><br><sub>Sema</sub></p>
