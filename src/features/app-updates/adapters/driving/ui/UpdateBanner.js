// Adaptador de entrada (UI): versão atual no cabeçalho e aviso discreto de "nova versão pronta".
// A verificação e o download acontecem em segundo plano, sem nada na tela: o aviso só
// aparece quando a versão já foi baixada e conferida.

/** Se o app ainda estiver aberto depois disso, o instalador não rodou (ex.: o antivírus removeu o arquivo baixado). */
export const INSTALL_TIMEOUT_MS = 20_000;
export const INSTALL_FAILED_MESSAGE = 'Não foi possível reiniciar agora. A versão nova será instalada quando você fechar o app.';

/** Texto do aviso. As imagens abertas não são guardadas entre aberturas do app. */
export function readyMessage({ imageCount }) {
  const base = 'O app fecha e abre de novo sozinho. Suas preferências ficam salvas';
  if (!imageCount) return `${base}.`;
  return imageCount === 1
    ? `${base}; a imagem aberta precisará ser escolhida de novo.`
    : `${base}; as imagens abertas precisarão ser escolhidas de novo.`;
}

/** O aviso aparece para uma versão pronta que não foi dispensada ("Depois") nesta sessão. */
export function bannerVersion(status, dismissed) {
  return status?.state === 'ready' && !dismissed.has(status.version) ? status.version : null;
}

/**
 * @param {{
 *   doc: Document,
 *   updates: import('../../driven/IpcAppUpdates.js').IpcAppUpdates,
 *   setTimer?: (task: () => void, ms: number) => unknown,
 * }} deps
 */
export function mountUpdateBanner({ doc, updates, setTimer = globalThis.setTimeout }) {
  const $ = (id) => doc.getElementById(id);
  const dismissed = new Set();
  let status = null;
  let imageCount = 0;
  let notice = ''; // recusa de "Atualizar agora" (ex.: trabalho em andamento)
  let installing = false;

  // inscreve antes de pedir a situação: um aviso que chegue no meio do caminho não se perde
  updates.onStatusChanged((next) => {
    if (next?.version !== status?.version) {
      notice = '';
      installing = false; // outra versão ficou pronta: o aviso recomeça
    }
    status = next;
    paint();
  });
  updates.status().then((initial) => {
    if (initial?.currentVersion) {
      $('appVersion').textContent = `v${initial.currentVersion}`;
      $('appVersion').hidden = false;
    }
    if (status === null && initial?.state) status = initial; // um evento recebido antes é mais novo
    paint();
  }, (error) => console.error(error));

  $('utLater').addEventListener('click', () => {
    if (status?.version) dismissed.add(status.version); // será instalada ao fechar o app
    notice = '';
    paint();
  });

  $('utInstall').addEventListener('click', async () => {
    if (installing) return;
    installing = true;
    notice = '';
    paint();
    let result;
    try {
      result = await updates.installNow();
    } catch (error) {
      result = { status: 'error', message: `Erro inesperado: ${error?.message ?? error}` };
    }
    if (result?.status === 'installing') {
      // o app fecha, instala e abre de novo; se continuar aberto, libera o aviso (da mesma versão)
      const clicked = status?.version;
      setTimer(() => {
        if (!installing || status?.version !== clicked) return;
        installing = false;
        notice = INSTALL_FAILED_MESSAGE;
        paint();
      }, INSTALL_TIMEOUT_MS);
      return;
    }
    installing = false;
    notice = result?.message ?? 'Não foi possível atualizar agora.';
    paint();
  });

  function paint() {
    const version = bannerVersion(status, dismissed);
    $('updateToast').hidden = version === null;
    if (version === null) return;
    $('utTitle').textContent = `Nova versão pronta (v${version})`;
    $('utText').textContent = installing ? 'Atualizando…' : notice || readyMessage({ imageCount });
    $('utText').classList.toggle('notice', Boolean(notice));
    $('utInstall').disabled = installing;
    $('utLater').disabled = installing;
  }

  function render(view) {
    const count = view.items?.length ?? 0;
    if (imageCount === count) return;
    imageCount = count;
    paint();
  }

  return { render };
}
