# Imprime Fácil

Aplicativo desktop para Windows que monta **várias cópias de uma imagem por folha**, no **tamanho exato em centímetros**, e gera um **PDF pronto para impressão** — aproveitando o máximo do papel e sem perder qualidade.

Ideal para cartões de agradecimento, etiquetas, tags, cartões de visita, adesivos e fotos pequenas.

## Funcionalidades

- **Tamanho exato** — defina largura × altura em cm (com trava de proporção) ou use os atalhos (5×5, 10×10, 9×5, 10×15…).
- **Quantidade livre** — informe quantas cópias quer; o app distribui nas folhas necessárias e oferece *“Completar a última folha”* quando sobra espaço.
- **Aproveitamento máximo do papel** — testa folha em retrato e paisagem e, se permitido, gira parte das cópias para caber mais (ex.: 12 cartões 9×5 cm em uma A4).
- **Qualidade de impressão preservada** — JPEG e PNG são embutidos no PDF com os bytes originais, **sem recompressão**. A imagem é armazenada uma única vez no PDF, então o arquivo fica pequeno mesmo com muitas cópias.
- **Indicador de qualidade** — mostra o DPI efetivo no tamanho escolhido (≥ 300 DPI = excelente) e avisa quando a imagem pode sair borrada.
- **Encaixe configurável** — quando a proporção difere da imagem: *preencher (corta)*, *encaixar inteira* ou *esticar*.
- **Papéis** — A4, A3, A5, Carta, Ofício, Foto 10×15 e 13×18, com margem e espaçamento ajustáveis.
- **Marcas de corte** nas margens da folha.
- **Pré-visualização** de todas as folhas em tempo real.
- **Arrastar e soltar** imagens (JPG, PNG, WEBP, BMP, GIF, AVIF). JPEGs com rotação EXIF são corrigidos automaticamente.
- Lembra as últimas configurações usadas.

## Como usar

1. Abra a imagem (botão **Escolher imagem…** ou arraste para a janela).
2. Defina o **tamanho** de cada cópia e a **quantidade**.
3. Ajuste papel, margem e espaçamento, se necessário.
4. Clique em **Gerar PDF** e salve.
5. Ao imprimir, escolha **“Tamanho real” / “100%”** — nunca “Ajustar à página”, senão as medidas mudam.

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

### Gerar o executável

```bash
npm run dist
```

O executável portátil é criado em `dist/ImprimeFacil.exe` (arquivo único, ~100 MB, não precisa de instalação).
Na primeira execução do build, o electron-builder baixa automaticamente as ferramentas necessárias (Electron, NSIS, 7-Zip).

### Scripts disponíveis

| Comando | Descrição |
| --- | --- |
| `npm start` | Abre o app em modo de desenvolvimento |
| `npm run dist` | Gera o executável portátil em `dist/` |

## Estrutura do projeto

```
├── main.js            # Processo principal do Electron: janela, diálogos de abrir/salvar
├── preload.js         # Ponte segura (contextBridge) entre a interface e o processo principal
├── pdf.js             # Geração do PDF com pdf-lib (posicionamento, recorte, rotação, marcas de corte)
├── renderer/
│   ├── index.html     # Estrutura da interface
│   ├── styles.css     # Estilos
│   ├── layout.js      # Algoritmo de distribuição das cópias na folha (medidas em mm)
│   └── app.js         # Lógica da interface, carregamento da imagem, pré-visualização
├── build/
│   ├── icon.ico       # Ícone do executável
│   └── icon.png       # Ícone da janela
└── package.json       # Dependências, scripts e configuração do electron-builder
```

### Como funciona

1. **Layout** (`renderer/layout.js`): para cada orientação de folha, monta um bloco principal de cópias e preenche as sobras (à direita e abaixo) com cópias giradas. Entre os arranjos possíveis escolhe o que usa **menos folhas**, depois o que tem **menos cópias giradas** e depois o que tem **mais cópias por folha**. O conjunto é centralizado na folha.
2. **PDF** (`pdf.js`): recebe o layout calculado (em mm) e desenha cada cópia com `pdf-lib`, aplicando recorte (*clip*) e rotação via matriz de transformação. As marcas de corte só são desenhadas onde a linha até a margem não atravessa outra cópia.
3. **Segurança**: a interface roda com `contextIsolation`, `sandbox` e sem `nodeIntegration`; o acesso a arquivos passa apenas pelo `preload.js`.

## Problemas comuns

- **Aviso do Windows SmartScreen ao abrir o `.exe`** — o executável não é assinado digitalmente. Clique em **Mais informações → Executar assim mesmo**.
- **O `.exe` demora alguns segundos para abrir** — é normal no formato portátil, que se extrai a cada execução.
- **`npm start` diz que o Electron não foi instalado** — versões recentes do npm podem bloquear scripts de instalação. Rode `node node_modules/electron/install.js` para baixar o binário do Electron.
- **As medidas impressas saíram diferentes** — confira se a impressão está em **Tamanho real / 100%**.

## Licença

ISC
