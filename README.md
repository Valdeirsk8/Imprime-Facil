# Imprime Fácil

Aplicativo desktop para Windows que monta **várias cópias de uma imagem por folha**, no **tamanho exato em centímetros**, e gera um **PDF pronto para impressão** ou **imprime direto na impressora** — aproveitando o máximo do papel e sem perder qualidade.

Ideal para cartões de agradecimento, etiquetas, tags, cartões de visita, adesivos e fotos pequenas. Também monta **várias imagens diferentes na mesma folha**, como chaveiros ou bolas de Natal com a foto de cada aluno de uma turma.

**[⬇️ Baixar para Windows](https://github.com/Valdeirsk8/Imprime-Facil/releases/latest)**: baixe o `imprime-facil-<versão>-setup.exe` e execute. O instalador não pede administrador, e depois disso o app **se atualiza sozinho**.

![Tela do Imprime Fácil: 10 cópias de um cartão 10×10 cm distribuídas em 3 folhas A4, com indicador de qualidade de 305 DPI](docs/screenshot.png)

## Funcionalidades

- **Tamanho exato** — defina largura × altura em cm (com trava de proporção) ou use os atalhos (5×5, 10×10, 9×5, 10×15…).
- **Formato da cópia** — retângulo (com ou sem **cantos arredondados**, raio em mm) ou **círculo**, ideal para adesivos redondos. No círculo, qualquer imagem (mesmo retangular) é recortada e você **arrasta para centralizar** e usa o **zoom** para ajustar o que aparece; o indicador de qualidade já considera o zoom.
- **Quantidade livre** — informe quantas cópias quer; o app distribui nas folhas necessárias e oferece *“Completar a última folha”* quando sobra espaço.
- **Várias imagens no mesmo trabalho** (até 100) — escolha várias no diálogo ou arraste várias para a janela. A quantidade passa a ser **cópias de cada imagem** (1 = uma de cada; 2 = duas de cada), e as cópias da mesma imagem ficam juntas na folha.
  - As imagens aparecem numa lista, em ordem natural dos nomes (*2-Bruno* antes de *10-Ana*), com o DPI de cada uma; o indicador geral mostra a de pior qualidade, e um clique nele a seleciona.
  - No círculo, **cada imagem tem o seu ajuste** (posição e zoom). Passe de uma para outra com ◀ ▶, pela lista ou clicando numa cópia da pré-visualização.
  - Com imagens abertas, soltar novas na metade esquerda da janela **troca** todas; na metade direita, **adiciona** ao fim da lista.
  - Remova uma imagem pelo × (ou Delete na lista) ou todas de uma vez. Um arquivo que não abre não impede os outros: o app diz quais ficaram de fora.
- **Aproveitamento máximo do papel** — testa folha em retrato e paisagem e, se permitido, gira parte das cópias para caber mais (ex.: 12 cartões 9×5 cm em uma A4).
- **Qualidade de impressão preservada** — JPEG e PNG são embutidos no PDF com os bytes originais, **sem recompressão**. A imagem é armazenada uma única vez no PDF, então o arquivo fica pequeno mesmo com muitas cópias. A exceção são fotos JPEG com rotação EXIF (fotos verticais de celular): elas são giradas e gravadas de novo em JPEG de alta qualidade (95%).
- **Indicador de qualidade** — mostra o DPI efetivo no tamanho escolhido (≥ 300 DPI = excelente) e avisa quando a imagem pode sair borrada.
- **Encaixe configurável** — quando a proporção difere da imagem: *preencher (corta)*, *encaixar inteira* ou *esticar*.
- **Papéis** — A4, A3, A5, Carta, Ofício, Foto 10×15 e 13×18, com margem e espaçamento ajustáveis.
- **Marcas de corte** nas margens da folha.
- **Imprimir direto na impressora** (botão **Imprimir…** ou **Ctrl+P**), sem passar pelo PDF. O app envia em **tamanho real (100%)**, sem margens extras e com a imagem na resolução original.
  - Escolha a impressora (a última usada vem marcada).
  - O app mostra quantas folhas vão sair e qual papel colocar, e avisa quando a margem é pequena ou quando a impressora não oferece aquele papel.
  - Em **Preferências da impressora…** dá para escolher papel fotográfico e qualidade.
  - **Foto 10×15** é enviada como o papel fotográfico real (4×6 pol.), e as cópias continuam no tamanho exato.
- **Pré-visualização** de todas as folhas em tempo real, com **zoom** (botões, Ctrl + roda do mouse ou Ctrl +/−/0) para conferir os detalhes; com zoom, arraste a folha para navegar.
- **Arrastar e soltar** imagens (JPG, PNG, WEBP, BMP, GIF, AVIF). JPEGs com rotação EXIF são corrigidos automaticamente.
- Lembra as últimas configurações usadas.
- **Atualização automática** — o app procura versões novas no GitHub (15 s depois de abrir e a cada 4 h), baixa em segundo plano e avisa quando a versão está pronta: **Atualizar agora** (fecha, instala e abre de novo) ou **Depois** (instala ao fechar o app). Nunca fecha no meio de um PDF ou de uma impressão.

## Como usar

1. Abra a imagem (botão **Escolher imagens…** ou arraste para a janela). Para várias imagens, selecione todas no diálogo (Ctrl+A ou Ctrl+clique) ou arraste todas juntas; depois, **+ Adicionar imagens** acrescenta mais.
2. Escolha o **formato** (retângulo ou círculo) e, no círculo, ajuste a posição da imagem arrastando-a.
3. Defina o **tamanho** de cada cópia (no círculo, o diâmetro) e a **quantidade** (com várias imagens, as **cópias de cada imagem**).
4. Ajuste papel, margem e espaçamento, se necessário.
5. Clique em **Gerar PDF** e salve, ou em **Imprimir…** para mandar direto para a impressora.
6. Se imprimir pelo PDF, escolha **“Tamanho real” / “100%”** — nunca “Ajustar à página”, senão as medidas mudam. Na impressão direta isso já é feito pelo app.

> A margem padrão é de 5 mm. Se a sua impressora cortar a borda, aumente a margem.

## Tecnologias e dependências

| Pacote | Versão | Uso |
| --- | --- | --- |
| [Electron](https://www.electronjs.org/) | ^45.6 | Aplicação desktop (janela, diálogos, acesso a arquivos) |
| [pdf-lib](https://pdf-lib.js.org/) | ^1.17 | Geração do PDF (embute JPEG/PNG sem recompressão, recorte e rotação) |
| [electron-updater](https://www.electron.build/auto-update) | ^6.8 | Atualização automática pelas GitHub Releases (confere o SHA-512 do download) |
| [electron-builder](https://www.electron.build/) | ^26.18 | Instalador para Windows (NSIS) e arquivos de atualização (`latest.yml`, `.blockmap`) |

Interface feita com HTML, CSS e JavaScript puros — sem frameworks nem bundler.

### Requisitos para desenvolvimento

- **Windows 10/11** (o build gera um `.exe` para Windows x64)
- **[Node.js](https://nodejs.org/)** — testado com a versão 24 (inclui o npm)
- **Git**

Quem só vai **usar** o app não precisa de nada disso: basta o instalador da [última release](https://github.com/Valdeirsk8/Imprime-Facil/releases/latest).

## Setup do projeto

```bash
# 1. Clonar o repositório
git clone https://github.com/Valdeirsk8/Imprime-Facil.git
cd Imprime-Facil

# 2. Instalar as dependências
npm install

# 3. Rodar em modo de desenvolvimento
npm start
```

### Testes

```bash
npm test           # testes unitários e de integração (node:test, sem dependências extras)
npm run test:e2e   # teste ponta a ponta: abre o app no Electron e gera um PDF real
npm run test:all   # os dois
```

- **Unitários** — regras de domínio (distribuição das cópias, marcas de corte, qualidade/DPI, EXIF…) e casos de uso com portas falsas (*fakes*).
- **Integração** — o adaptador `pdf-lib` gera um PDF de verdade, que é relido para conferir páginas, tamanho do papel e que o JPEG foi embutido **uma única vez e sem recompressão**.
- **Ponta a ponta** (`scripts/e2e-smoke.js`) — abre a janela, arrasta imagens geradas na hora, confere a pré-visualização e salva o PDF pelo fluxo real (renderer → IPC → casos de uso). Também abre o diálogo de impressão direta, com impressoras simuladas pelo próprio teste (nada é impresso), e consulta de verdade os papéis do driver *Microsoft Print to PDF*. Por fim, confere que a atualização automática fica desligada fora do instalador e simula o aviso de "nova versão pronta" (Atualizar agora recusado, Depois). Só o diálogo “Salvar como” e as impressoras são substituídos. O teste funciona mesmo com a janela atrás de outras, e você pode continuar usando o computador enquanto ele roda.
- **Atualização real** — não dá para automatizar sem publicar: antes de cada mudança no atualizador, instale o build, gere uma versão maior sem publicar, sirva a pasta `release/<versão maior>/` num servidor HTTP local e troque o `resources\app-update.yml` do app instalado por `provider: generic` + `url: http://127.0.0.1:<porta>/`. Confira os dois caminhos (Depois → fechar; Atualizar agora) e o `updates.log`.

Os testes ficam ao lado do código que testam (`*.test.js`) e não entram no executável.

### Gerar o executável

```bash
npm run dist
```

Roda todos os testes e, se passarem, cria em `release/<versão>/`:

- `imprime-facil-<versão>-setup.exe` — o instalador (~110 MB; por usuário, sem administrador, atalhos na Área de Trabalho e no Menu Iniciar);
- `imprime-facil-<versão>-setup.exe.blockmap` — permite baixar só o que mudou entre versões;
- `latest.yml` — versão e SHA-512 do instalador, lidos pelo app instalado para se atualizar.

> O `productName` no `package.json` é **`Imprime Facil`, sem acento, de propósito**: ele define a pasta das preferências (`%APPDATA%\Imprime Facil`). Mudá-lo faria todo mundo perder as preferências.

### Publicar uma versão

1. Atualize a versão no `package.json` e escreva a seção dela no `CHANGELOG.md` (ela vira as notas da release).
2. Commit e tag anotada: `git tag -a vX.Y.Z -m "Imprime Fácil vX.Y.Z"`.
3. `npm run dist` e depois `npm run release`.

O `npm run release` (`scripts/release.mjs`) confere a árvore limpa, a tag no commit atual, o `gh` com permissão de escrita, o `latest.yml` (versão, nome e SHA-512 do instalador) e o `app-update.yml` do build. Depois envia o código e a tag e cria a release com o instalador, o `.blockmap` e o `latest.yml`. A release nunca pode ser rascunho nem pré-lançamento, senão o app instalado não a enxerga.
Na primeira execução do build, o electron-builder baixa automaticamente as ferramentas necessárias (Electron, NSIS, 7-Zip).

### Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm start` | Abre o app em modo de desenvolvimento |
| `npm test` | Testes unitários e de integração |
| `npm run test:e2e` | Teste ponta a ponta no Electron |
| `npm run test:all` | Todos os testes |
| `npm run dist` | Testa e gera o instalador e os arquivos de atualização em `release/<versão>/` |
| `npm run release` | Publica a versão do `package.json` como GitHub Release (ver acima) |
| `npm run screenshot` | Atualiza a captura de tela do README (`docs/screenshot.png`) |

## Arquitetura

O código segue **DDD** (*Domain-Driven Design*) e **Arquitetura Hexagonal** (portas e adaptadores), organizado por **feature** (*feature first*): cada pasta em `src/features` é uma fatia completa do negócio, com suas próprias camadas.

```
src/
├── app/                          # Raízes de composição (onde tudo é conectado)
│   ├── main/                     # Processo principal do Electron: cria a janela e liga adaptadores aos casos de uso
│   ├── preload/                  # Ponte segura (contextBridge) entre interface e processo principal
│   └── renderer/                 # Interface: HTML/CSS, estado (store, preferências, view model) e montagem dos controles
├── features/
│   ├── source-image/             # Imagens de origem: abrir uma ou várias, detectar formato, corrigir EXIF, avaliar qualidade (DPI)
│   ├── sheet-layout/             # Distribuição das cópias nas folhas: papéis, tamanho da cópia, algoritmo de layout
│   ├── print-export/             # Documento de impressão: posicionamento, marcas de corte, PDF e impressão direta
│   └── app-updates/              # Atualização automática: verificar, baixar e instalar versões das GitHub Releases
└── shared/
    ├── domain/                   # Kernel compartilhado: unidades (mm/pt), modo de encaixe, DomainError
    └── __fixtures__/             # Imagens mínimas usadas nos testes
```

Dentro de cada feature:

```
features/<feature>/
├── domain/          # Regras de negócio puras: entidades, objetos de valor, serviços de domínio. Sem I/O, sem Electron.
├── application/     # Casos de uso + ports.js (interfaces que o caso de uso precisa do mundo externo)
├── adapters/
│   ├── driving/     # Adaptadores de entrada — chamam os casos de uso (ui/ na interface, ipc/ no processo principal)
│   ├── driven/      # Adaptadores de saída — implementam as portas (pdf-lib, diálogos do Electron, disco, canvas)
│   └── ipcChannels.js
└── index.js         # API pública da feature (somente domínio e aplicação)
```

**Regra de dependência:** `domain` não depende de nada externo; `application` depende só do domínio e das portas; `adapters` dependem das camadas internas — nunca o contrário. As implementações concretas são escolhidas apenas nas raízes de composição (`src/app/main/main.js` e `src/app/renderer/main.js`), o que permite testar os casos de uso com implementações falsas.

### Features

| Feature | Domínio | Casos de uso | Adaptadores |
| --- | --- | --- | --- |
| **source-image** | `SourceImage`, `ImageFormat`, `ExifOrientation`, `ImagePreview`, `ImageList`, `PrintQuality` | `LoadSourceImage`, `LoadSourceImages`, `PickSourceImages` | `BrowserImageDecoder` (canvas), `ElectronImageFileDialog`, `IpcImageFilePicker`, `ImagePanel` (UI) |
| **sheet-layout** | `Paper`, `CopySize`, `LayoutPlanner`, `ImageAssignment` | `planSheetLayout` | `LayoutControls`, `SheetPreview` (UI) |
| **print-export** | `PrintJob`, `CopyPlacement`, `CutMarks`, `DocumentName`, `PrintMedia`, `PrintOptions` | `ExportPrintDocument`, `OpenExportedDocument`, `ListPrinters`, `CheckPrinterPaper`, `PrintDocument`, `OpenPrinterPreferences` | `PdfLibDocumentRenderer`, `SvgSheetMarkup`, `ElectronWebContentsPrinter`, `ElectronPrinterCatalog`, `WindowsPrinterQuery`, `WindowsPrinterPreferences`, `ElectronSaveDialog`, `NodeFileDocumentWriter`, `ElectronShellDocumentViewer`, IPC, `ExportPanel` e `PrintDialog` (UI) |
| **app-updates** | `UpdateStatus`, `UpdatePolicy`, `UpdaterAvailability` | `KeepAppUpdated` | `ElectronAutoUpdater` (electron-updater), `ElectronUpdateStatusPublisher`, `FileUpdateLog`, `TimerScheduler`, `IpcAppUpdates`, IPC e `UpdateBanner` (UI) |

### Como funciona

1. **Imagem**
   - JPEG (sem rotação EXIF) e PNG são mantidos byte a byte.
   - JPEG com rotação EXIF é girado e gravado de novo em JPEG com qualidade 95%. Em PNG, uma foto de celular de 3 MB passaria de 15 MB, e o PDF ficaria lento e enorme.
   - Outros formatos (WEBP, AVIF, BMP, GIF) são convertidos para PNG (sem perda).
   - A imagem é decodificada uma única vez. Se o lado maior passa de 1600 px, a tela usa uma **prévia reduzida**: JPEG para fotos e WebP para PNG, que mantém a transparência. O PDF e a impressão direta usam sempre a imagem em resolução total.
   - **Várias imagens:** `LoadSourceImages` carrega um lote em ordem natural dos nomes, três por vez (fotos de celular ocupam ~48 MB cada enquanto decodificam), e um arquivo que falha não impede os outros. `ImageList` (domínio) guarda a lista, a seleção e o limite de 100.
   - **Leitura pelo diálogo:** o diálogo devolve só um *token* por arquivo; os bytes atravessam o IPC um arquivo por vez, quando chega a vez dele. A interface não consegue ler um caminho qualquer: só os escolhidos no último diálogo, uma vez cada.
2. **Layout** (`LayoutPlanner`) — para cada orientação de folha, monta um bloco principal de cópias e preenche as sobras (à direita e abaixo) com cópias giradas. Entre os arranjos possíveis escolhe o que usa **menos folhas**, depois o que tem **menos cópias giradas** e depois o que tem **mais cópias por folha**. O conjunto é centralizado na folha. Com várias imagens, `ImageAssignment` diz qual imagem vai em cada espaço, na ordem da folha: as cópias de cada imagem ficam agrupadas (A, A, B, B…).
3. **PDF** — `CopyPlacement` calcula, em mm, a matriz de transformação (incluindo a rotação), o recorte e a posição da imagem de cada cópia; `CutMarks` calcula os traços de corte, que só aparecem nas áreas livres e nunca sobre uma cópia. O adaptador `PdfLibDocumentRenderer` apenas converte isso em comandos PDF. Cada imagem é embutida uma única vez, com o seu próprio ajuste, e todas as cópias dela apontam para o mesmo objeto.
4. **Impressão direta**
   - **Desenho:** `SvgSheetMarkup` desenha as mesmas folhas em SVG (em mm), com a mesma geometria de `CopyPlacement` e `CutMarks`.
   - **Envio:** `ElectronWebContentsPrinter` carrega o SVG numa janela oculta e isolada, a partir de arquivos temporários com as imagens originais (`img-0.jpg`, `img-1.png`…), e chama `webContents.print` em modo silencioso. Usa escala 100%, sem margens, com o papel em retrato e a orientação à parte.
   - **Papel:** `PrintMedia` (domínio) escolhe o papel a pedir ao driver, conferindo a lista de papéis da impressora (`WindowsPrinterQuery`, via PowerShell e `System.Drawing.Printing`).
   - **Validação:** a abordagem foi validada num spike com medição em pixels e régua (issue #1).
5. **Atualização automática** (issue #2)
   - **Quando:** `KeepAppUpdated` procura 15 s depois de abrir e a cada 4 h (`UpdatePolicy`), nunca duas vezes ao mesmo tempo e não mais depois que uma versão fica pronta.
   - **Estados:** `UpdateStatus` (domínio) é a máquina de estados (procurando → baixando → pronta). Uma versão pronta não se perde por uma falha posterior, como ficar sem internet.
   - **Mecanismo:** `ElectronAutoUpdater` usa o `electron-updater` com as releases públicas do GitHub (`build.publish` → `app-update.yml`). Baixa em segundo plano, de forma diferencial pelo `.blockmap`, e confere o SHA-512 do `latest.yml`. Nunca instala pré-lançamento nem versão mais antiga.
   - **Quando o app não se atualiza:** fora do instalador (`npm start`, testes, E2E) ou com `IMPRIME_FACIL_DISABLE_UPDATES=1`. Nesses casos o `electron-updater` nem é carregado (`import()` dinâmico).
   - **Instalação:** "Atualizar agora" fecha, mostra a barra do instalador e reabre. "Depois" instala em silêncio ao fechar, sem reabrir.
   - **Sem interromper:** a raiz de composição conta os trabalhos em andamento (gerar PDF, imprimir, diálogos do Windows), e "Atualizar agora" espera eles terminarem.
   - **Uma instância:** o app roda em uma única instância, para que o instalador nunca encontre arquivos em uso.
6. **Segurança**
   - A interface roda com `contextIsolation`, `sandbox` e sem `nodeIntegration`.
   - O acesso ao sistema passa só pelo `preload.cjs`.
   - A interface só consegue abrir PDFs gerados na própria sessão.
   - Na impressão direta, o nome da impressora é sempre conferido contra a lista real no processo principal. Ele vai para o PowerShell por variável de ambiente e para o `rundll32` como argumento, nunca por um shell.
   - A janela de impressão não tem preload e tem uma CSP que não permite scripts.

### Tecnologias e módulos

- ES Modules em todo o projeto (`"type": "module"`), inclusive no processo principal do Electron e na interface — sem bundler.
- O preload é CommonJS (`preload.cjs`), exigência dos preloads em *sandbox*.
- Dependências pesadas ficam fora da abertura do app. O processo principal importa os adaptadores antes de criar a janela, então:
  - o `pdf-lib` só é carregado na primeira geração de PDF;
  - o `electron-updater` só é carregado na primeira verificação de atualização.

  Um teste garante que importar o adaptador de PDF não carrega o `pdf-lib`.

## Problemas comuns

- **Aviso do Windows SmartScreen ao abrir o instalador** — o instalador não é assinado digitalmente. Clique em **Mais informações → Executar assim mesmo**. As atualizações baixadas pelo próprio app não mostram esse aviso.
- **Vim do `ImprimeFacil.exe` portátil (1.2.0 ou anterior)**, ou **o app demora uns 13 s para abrir**:
  - O portátil não se atualiza e descompacta o app inteiro (~330 MB) em `%TEMP%` toda vez que abre. Instalado, o app abre em cerca de 1 s ([#3](https://github.com/Valdeirsk8/Imprime-Facil/issues/3)).
  - Instale uma vez pelo instalador (as preferências continuam) e apague o `ImprimeFacil.exe` antigo e os atalhos que você criou para ele (`ImprimeFacil.lnk`). Use o atalho **Imprime Fácil** criado pelo instalador.
- **A atualização não chega** — o registro fica em `%APPDATA%\Imprime Facil\logs\updates.log`. Sem internet, o app tenta de novo em 4 h. Para desligar a atualização automática (ex.: computadores gerenciados), defina a variável de ambiente `IMPRIME_FACIL_DISABLE_UPDATES=1`.
- **`npm start` diz que o Electron não foi instalado** — versões recentes do npm podem bloquear scripts de instalação. Rode `node node_modules/electron/install.js` para baixar o binário do Electron.
- **As medidas impressas saíram diferentes** — pelo PDF, confira se a impressão está em **Tamanho real / 100%**. Na impressão direta o app já envia em 100%.
- **"Esta impressora não oferece papel 10×15"** — o Windows costuma instalar a mesma impressora duas vezes: com o driver do fabricante e com um driver genérico (em geral com um código no nome, como `[0006D5]`). O driver genérico não tem papéis de foto. Escolha a outra versão ou gere o PDF.

## Licença

ISC
