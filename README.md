# Imprime Fácil

Aplicativo desktop para Windows que monta **várias cópias de uma imagem por folha**, no **tamanho exato em centímetros**, e gera um **PDF pronto para impressão** — aproveitando o máximo do papel e sem perder qualidade.

Ideal para cartões de agradecimento, etiquetas, tags, cartões de visita, adesivos e fotos pequenas.

**[⬇️ Baixar para Windows](https://github.com/Valdeirsk8/Imprime-Facil/releases/latest)** — executável portátil, não precisa instalar.

![Tela do Imprime Fácil: 10 cópias de um cartão 10×10 cm distribuídas em 3 folhas A4, com indicador de qualidade de 305 DPI](docs/screenshot.png)

## Funcionalidades

- **Tamanho exato** — defina largura × altura em cm (com trava de proporção) ou use os atalhos (5×5, 10×10, 9×5, 10×15…).
- **Formato da cópia** — retângulo (com ou sem **cantos arredondados**, raio em mm) ou **círculo**, ideal para adesivos redondos. No círculo, qualquer imagem (mesmo retangular) é recortada e você **arrasta para centralizar** e usa o **zoom** para ajustar o que aparece; o indicador de qualidade já considera o zoom.
- **Quantidade livre** — informe quantas cópias quer; o app distribui nas folhas necessárias e oferece *“Completar a última folha”* quando sobra espaço.
- **Aproveitamento máximo do papel** — testa folha em retrato e paisagem e, se permitido, gira parte das cópias para caber mais (ex.: 12 cartões 9×5 cm em uma A4).
- **Qualidade de impressão preservada** — JPEG e PNG são embutidos no PDF com os bytes originais, **sem recompressão**. A imagem é armazenada uma única vez no PDF, então o arquivo fica pequeno mesmo com muitas cópias.
- **Indicador de qualidade** — mostra o DPI efetivo no tamanho escolhido (≥ 300 DPI = excelente) e avisa quando a imagem pode sair borrada.
- **Encaixe configurável** — quando a proporção difere da imagem: *preencher (corta)*, *encaixar inteira* ou *esticar*.
- **Papéis** — A4, A3, A5, Carta, Ofício, Foto 10×15 e 13×18, com margem e espaçamento ajustáveis.
- **Marcas de corte** nas margens da folha.
- **Pré-visualização** de todas as folhas em tempo real, com **zoom** (botões, Ctrl + roda do mouse ou Ctrl +/−/0) para conferir os detalhes; com zoom, arraste a folha para navegar.
- **Arrastar e soltar** imagens (JPG, PNG, WEBP, BMP, GIF, AVIF). JPEGs com rotação EXIF são corrigidos automaticamente.
- Lembra as últimas configurações usadas.

## Como usar

1. Abra a imagem (botão **Escolher imagem…** ou arraste para a janela).
2. Escolha o **formato** (retângulo ou círculo) e, no círculo, ajuste a posição da imagem arrastando-a.
3. Defina o **tamanho** de cada cópia (no círculo, o diâmetro) e a **quantidade**.
4. Ajuste papel, margem e espaçamento, se necessário.
5. Clique em **Gerar PDF** e salve.
6. Ao imprimir, escolha **“Tamanho real” / “100%”** — nunca “Ajustar à página”, senão as medidas mudam.

> A margem padrão é de 5 mm. Se a sua impressora cortar a borda, aumente a margem.

## Tecnologias e dependências

| Pacote | Versão | Uso |
| --- | --- | --- |
| [Electron](https://www.electronjs.org/) | ^45.6 | Aplicação desktop (janela, diálogos, acesso a arquivos) |
| [pdf-lib](https://pdf-lib.js.org/) | ^1.17 | Geração do PDF (embute JPEG/PNG sem recompressão, recorte e rotação) |
| [electron-builder](https://www.electron.build/) | ^26.18 | Empacotamento do executável portátil para Windows |

Interface feita com HTML, CSS e JavaScript puros — sem frameworks nem bundler.

### Requisitos para desenvolvimento

- **Windows 10/11** (o build gera um `.exe` para Windows x64)
- **[Node.js](https://nodejs.org/)** — testado com a versão 24 (inclui o npm)
- **Git**

Quem só vai **usar** o app não precisa instalar nada: basta o `ImprimeFacil.exe`.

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
- **Ponta a ponta** (`scripts/e2e-smoke.js`) — abre a janela, arrasta imagens geradas na hora, confere a pré-visualização e salva o PDF pelo fluxo real (renderer → IPC → casos de uso). Apenas o diálogo “Salvar como” é substituído.

Os testes ficam ao lado do código que testam (`*.test.js`) e não entram no executável.

### Gerar o executável

```bash
npm run dist
```

Roda todos os testes e, se passarem, cria o executável portátil em `dist/ImprimeFacil.exe` (arquivo único, ~100 MB, não precisa de instalação).
Na primeira execução do build, o electron-builder baixa automaticamente as ferramentas necessárias (Electron, NSIS, 7-Zip).

### Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm start` | Abre o app em modo de desenvolvimento |
| `npm test` | Testes unitários e de integração |
| `npm run test:e2e` | Teste ponta a ponta no Electron |
| `npm run test:all` | Todos os testes |
| `npm run dist` | Testa e gera o executável portátil em `dist/` |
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
│   ├── source-image/             # Imagem de origem: abrir, detectar formato, corrigir EXIF, avaliar qualidade (DPI)
│   ├── sheet-layout/             # Distribuição das cópias nas folhas: papéis, tamanho da cópia, algoritmo de layout
│   └── print-export/             # Documento de impressão: posicionamento, marcas de corte, geração e gravação do PDF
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
| **source-image** | `SourceImage`, `ImageFormat`, `ExifOrientation`, `PrintQuality` | `LoadSourceImage`, `PickSourceImage` | `BrowserImageDecoder` (canvas), `ElectronImageFileDialog`, `IpcImageFilePicker`, `ImagePanel` (UI) |
| **sheet-layout** | `Paper`, `CopySize`, `LayoutPlanner` | `planSheetLayout` | `LayoutControls`, `SheetPreview` (UI) |
| **print-export** | `PrintJob`, `CopyPlacement`, `CutMarks`, `DocumentName` | `ExportPrintDocument`, `OpenExportedDocument` | `PdfLibDocumentRenderer`, `ElectronSaveDialog`, `NodeFileDocumentWriter`, `ElectronShellDocumentViewer`, IPC, `ExportPanel` (UI) |

### Como funciona

1. **Imagem** — JPEG (sem rotação EXIF) e PNG são mantidos byte a byte. Outros formatos, ou fotos com rotação EXIF, são convertidos para PNG (sem perda) já na orientação correta.
2. **Layout** (`LayoutPlanner`) — para cada orientação de folha, monta um bloco principal de cópias e preenche as sobras (à direita e abaixo) com cópias giradas. Entre os arranjos possíveis escolhe o que usa **menos folhas**, depois o que tem **menos cópias giradas** e depois o que tem **mais cópias por folha**. O conjunto é centralizado na folha.
3. **PDF** — `CopyPlacement` calcula, em mm, a matriz de transformação (incluindo a rotação), o recorte e a posição da imagem de cada cópia; `CutMarks` calcula os traços de corte, que só aparecem nas áreas livres e nunca sobre uma cópia. O adaptador `PdfLibDocumentRenderer` apenas converte isso em comandos PDF.
4. **Segurança** — a interface roda com `contextIsolation`, `sandbox` e sem `nodeIntegration`; o acesso ao sistema passa só pelo `preload.cjs`, e a interface só consegue abrir PDFs gerados na própria sessão.

### Tecnologias e módulos

- ES Modules em todo o projeto (`"type": "module"`), inclusive no processo principal do Electron e na interface — sem bundler.
- O preload é CommonJS (`preload.cjs`), exigência dos preloads em *sandbox*.

## Problemas comuns

- **Aviso do Windows SmartScreen ao abrir o `.exe`** — o executável não é assinado digitalmente. Clique em **Mais informações → Executar assim mesmo**.
- **O `.exe` demora alguns segundos para abrir** — é normal no formato portátil, que se extrai a cada execução.
- **`npm start` diz que o Electron não foi instalado** — versões recentes do npm podem bloquear scripts de instalação. Rode `node node_modules/electron/install.js` para baixar o binário do Electron.
- **As medidas impressas saíram diferentes** — confira se a impressão está em **Tamanho real / 100%**.

## Licença

ISC
