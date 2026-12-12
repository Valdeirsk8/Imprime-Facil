# Changelog

Todas as mudanças relevantes deste projeto. O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o versionamento segue [SemVer](https://semver.org/lang/pt-BR/).

A seção de cada versão vira as notas da release no GitHub (`npm run release`).

## [Não lançado]

## [1.4.0] - 2026-12-11

### Adicionado
- **Várias imagens no mesmo trabalho** ([#5](https://github.com/Valdeirsk8/Imprime-Facil/issues/5)): para chaveiros, adesivos ou bolas de Natal com a foto de cada aluno de uma turma.
  - Escolha várias imagens no diálogo ou arraste várias para a janela (até 100). **+ Adicionar imagens** acrescenta mais depois.
  - A quantidade vira **cópias de cada imagem**: 1 = uma de cada, 2 = duas de cada. As cópias da mesma imagem ficam juntas na folha, e o total aparece logo abaixo. A quantidade salva para uma imagem só não muda.
  - As imagens aparecem numa lista em ordem natural dos nomes (*2-Bruno* antes de *10-Ana*), com miniatura e o DPI das que podem sair borradas. O indicador geral mostra a de pior qualidade; um clique nele a seleciona.
  - No círculo, cada imagem tem a sua posição e o seu zoom. Passe de uma para outra com ◀ ▶, pela lista (setas, Home, End) ou clicando numa cópia da pré-visualização, que destaca as cópias da imagem selecionada.
  - Com imagens abertas, soltar novas na metade esquerda da janela troca todas; na metade direita, adiciona ao fim.
  - Remova uma imagem pelo × ou com Delete na lista, ou todas de uma vez (**Remover todas** pede confirmação).
  - Um arquivo que não abre não impede os outros: o app diz quais ficaram de fora.
  - O PDF e a impressão direta levam cada imagem uma única vez, na resolução original. O nome sugerido conta as imagens (ex.: `30-imagens_redondo_5cm_60un.pdf`).

### Alterado
- **Fotos grandes deixam a tela mais leve:** acima de 1600 px, a pré-visualização usa uma cópia reduzida da imagem. O PDF e a impressão continuam com a original.
- **Fotos de celular giradas (EXIF)** são gravadas de novo em JPEG de alta qualidade (95%) em vez de PNG. Uma foto de 3 MB não vira mais um PNG de 15 MB, e o PDF fica bem menor.
- "Completar a última folha" com várias imagens acrescenta a mesma quantidade de cada (só aparece quando cabe mais uma de cada).

### Para desenvolvedores
- Domínio: `ImageList` (lista, seleção, limite e ordem natural), `ImageAssignment` (`assignImages`: imagem de cada espaço, agrupada) e `ImagePreview` (tamanho e formato da prévia).
- `PrintJob` recebe `images[]`, cada uma com o seu enquadramento, e cada espaço do layout traz `imageIndex`. `PdfLibDocumentRenderer`, `SvgSheetMarkup` e `ElectronWebContentsPrinter` embutem cada imagem uma vez.
- Casos de uso `LoadSourceImages` (lote em ordem natural, três por vez, falhas isoladas) e `PickSourceImages`, que substitui `PickSourceImage`.
- `LoadSourceImage` devolve `{image, preview}` e decodifica uma vez só; a porta `ImageDecoder` passou a `open()` → `DecodedImage.encode()`.
- O diálogo de abrir aceita vários arquivos e devolve tokens. Os bytes vêm depois, pelo novo canal `source-image:read`, que só lê o que foi escolhido no último diálogo, uma vez cada.
- `activeWork.track` virou um `Proxy`: métodos não rastreados mantêm o `this` do objeto original (corrige o acesso a campos privados como `#picked`).
- O estado da interface guarda `images {entries, selectedId}` e `copiesPerImage`; `deriveView` calcula o arranjo com as imagens, o total de cópias e a pior qualidade.
- E2E: nova seção de várias imagens, com o diálogo de abrir substituído por arquivos reais no disco (token → leitura pelo IPC), zonas de soltar, seleção, ajuste por imagem, PDF, impressão, remoção e falhas parciais.

## [1.3.2] - 2026-12-11

### Para desenvolvedores
- **Teste ponta a ponta estável** ([#4](https://github.com/Valdeirsk8/Imprime-Facil/issues/4)): os testes de zoom pela roda do mouse falhavam sempre que a janela do teste ficava atrás de outra: o Chromium para de desenhar janelas encobertas e descarta a roda injetada.
  - O E2E desliga essa detecção (`CalculateNativeWinOcclusion`) só no teste; o app não muda.
  - A espera fixa de 150 ms antes de cada roda, que tentava contornar o mesmo problema, foi removida.
  - O `npm run dist` não precisa mais ser repetido até o teste passar.

## [1.3.1] - 2026-12-11

### Alterado
- **O app abre mais rápido** ([#3](https://github.com/Valdeirsk8/Imprime-Facil/issues/3)): a biblioteca de PDF só é carregada quando você gera o primeiro PDF, e a abertura fica cerca de 250 ms mais curta.

### Para desenvolvedores
- `PdfLibDocumentRenderer` carrega o `pdf-lib` com import dinâmico na primeira chamada de `render()`. Antes ele era importado no topo do processo principal, antes de `app.whenReady()`.
- Novo teste de regressão: importar o adaptador não carrega o `pdf-lib`.
- A investigação da [#3](https://github.com/Valdeirsk8/Imprime-Facil/issues/3) mostrou que a demora de ~13 s para abrir vinha do executável portátil (1.2.0 ou anterior), que descompacta o app inteiro em `%TEMP%` a cada abertura. O app instalado abre em cerca de 1 s.

## [1.3.0] - 2026-12-11

### Adicionado
- **Atualização automática** ([#2](https://github.com/Valdeirsk8/Imprime-Facil/issues/2)): o app procura uma versão nova 15 s depois de abrir e a cada 4 h, baixa em segundo plano e avisa quando ela está pronta.
  - **Atualizar agora:** o app fecha, instala e abre de novo, já na versão nova.
  - **Depois:** a versão nova é instalada em silêncio quando você fechar o app.
  - Nada interrompe o trabalho: enquanto um PDF está sendo gerado ou uma impressão está sendo enviada, **Atualizar agora** pede para aguardar. Sem internet, o app tenta de novo mais tarde, sem nada na tela.
  - O download é conferido (SHA-512) antes de instalar. Versões de teste e versões mais antigas nunca são instaladas.
- **Instalador para Windows** (`imprime-facil-1.3.0-setup.exe`) no lugar do executável portátil. Não pede administrador nem faz perguntas, e cria os atalhos na Área de Trabalho e no Menu Iniciar. O executável portátil não sabe se atualizar, por isso deixa de ser publicado.
- A **versão do app** aparece no cabeçalho, ao lado do nome.

### Alterado
- Abrir o app de novo com ele já aberto traz a janela existente para a frente, em vez de abrir uma segunda cópia.

### Para desenvolvedores
- Nova feature `app-updates` (domínio, aplicação e adaptadores):
  - `electron-updater` carregado só no app instalado; `npm start`, os testes e o E2E nunca o carregam;
  - registro em `%APPDATA%\Imprime Facil\logs\updates.log`;
  - desligue com `IMPRIME_FACIL_DISABLE_UPDATES=1`.
- `npm run dist` gera o instalador, o `.blockmap` e o `latest.yml` em `release/<versão>/`; `npm run release` publica a release a partir desta seção do changelog.
- 203 testes unitários e de integração (eram 149), com novos cenários ponta a ponta para o aviso de atualização.

## [1.2.0] - 2026-12-10

### Adicionado
- **Imprimir direto na impressora** ([#1](https://github.com/Valdeirsk8/Imprime-Facil/issues/1)), sem passar pelo PDF: botão **Imprimir…**, ao lado de **Gerar PDF**, ou o atalho **Ctrl+P**.
  - O app envia em **tamanho real (100%)**, sem margens extras e com a imagem na resolução original.
  - Escolha da impressora: a última usada já vem marcada; **Atualizar** encontra uma impressora ligada depois.
  - Resumo antes de imprimir (folhas, papel e orientação) e lembrete do papel a colocar na impressora.
  - Avisos quando a margem é pequena demais (menos de 4 mm) e quando a impressora não oferece o papel do trabalho.
  - **Preferências da impressora…** abre o driver para escolher papel fotográfico, adesivo ou a qualidade.
  - **Foto 10×15** é enviada como o papel fotográfico real (4×6 pol.), com as cópias no tamanho exato.

## [1.1.0] - 2026-12-05

### Adicionado
- **Formato da cópia:** **Retângulo** ou **Círculo** (adesivos redondos, mesmo a partir de uma foto retangular), com o tamanho virando o diâmetro.
- **Posição no círculo:** arraste a imagem e use o **zoom** para escolher o que aparece; **Centralizar** volta ao início.
- **Cantos arredondados** no retângulo, com o raio em milímetros.
- **Zoom na pré-visualização das folhas:** botões − / +, **Ctrl + roda do mouse** e **Ctrl + / − / 0**; com zoom, arraste a folha para navegar.

### Alterado
- O indicador de qualidade (DPI) considera o zoom dentro do círculo, e o nome sugerido do PDF indica o diâmetro.

## [1.0.0] - 2026-12-02

### Adicionado
- Primeira versão: várias cópias de uma imagem por folha, no tamanho exato em centímetros, em um PDF pronto para impressão.
- Aproveitamento máximo do papel (retrato, paisagem e cópias giradas), JPEG e PNG embutidos sem recompressão, indicador de qualidade (DPI), papéis A4, A3, A5, Carta, Ofício e Foto 10×15 / 13×18, marcas de corte, pré-visualização e arrastar e soltar.

[Não lançado]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.3.2...v1.4.0
[1.3.2]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Valdeirsk8/Imprime-Facil/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Valdeirsk8/Imprime-Facil/releases/tag/v1.0.0
