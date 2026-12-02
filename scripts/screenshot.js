// Gera a captura de tela usada no README (docs/screenshot.png).
// Usa uma imagem de exemplo desenhada na hora, sem dados reais.
//
// Uso: npm run screenshot
import { app } from 'electron';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../docs/screenshot.png', import.meta.url));
app.setPath('userData', join(mkdtempSync(join(tmpdir(), 'imprime-facil-shot-')), 'userData')); // preferências padrão

app.on('browser-window-created', (_event, win) => {
  win.webContents.once('did-finish-load', async () => {
    try {
      const js = (code) => win.webContents.executeJavaScript(code);
      await js(DROP_SAMPLE_IMAGE);
      await js(`new Promise((resolve) => {
        const ready = () => document.querySelectorAll('.cell img').length === 10
          && [...document.querySelectorAll('.cell img')].every((img) => img.complete);
        const tick = () => (ready() ? resolve() : setTimeout(tick, 50));
        tick();
      })`);
      await new Promise((r) => setTimeout(r, 400)); // termina de pintar
      mkdirSync(join(output, '..'), { recursive: true });
      writeFileSync(output, (await win.webContents.capturePage()).toPNG());
      console.log(`Captura salva em ${output}`);
      app.exit(0);
    } catch (error) {
      console.error(error);
      app.exit(1);
    }
  });
});

await import('../src/app/main/main.js');

// Cartão de agradecimento genérico (1200×1200 px), arrastado para a janela como JPEG.
const DROP_SAMPLE_IMAGE = `(async () => {
  const S = 1200;
  const c = new OffscreenCanvas(S, S);
  const g = c.getContext('2d');

  const bg = g.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#fbf3e9'); bg.addColorStop(1, '#f1dcc4');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);

  // manchas suaves
  for (const [x, y, r, a] of [[180, 220, 260, .18], [1020, 980, 320, .16], [1000, 180, 180, .12]]) {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(201,120,60,' + a + ')'); rg.addColorStop(1, 'rgba(201,120,60,0)');
    g.fillStyle = rg; g.fillRect(0, 0, S, S);
  }

  g.strokeStyle = '#b8743f'; g.lineWidth = 6; g.strokeRect(60, 60, S - 120, S - 120);
  g.lineWidth = 2; g.strokeRect(84, 84, S - 168, S - 168);

  // ramos de folhas
  const leaf = (x, y, ang, len) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(len / 2, -len / 4, len, 0); g.quadraticCurveTo(len / 2, len / 4, 0, 0);
    g.fillStyle = 'rgba(176,110,58,.55)'; g.fill(); g.restore();
  };
  const branch = (x0, y0, dir) => {
    g.strokeStyle = 'rgba(160,96,48,.7)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + dir * 140, y0 + 60, x0 + dir * 300, y0 + 20); g.stroke();
    for (let i = 1; i <= 6; i++) {
      const t = i / 7, x = x0 + dir * 300 * t, y = y0 + 40 * Math.sin(Math.PI * t);
      leaf(x, y, (dir > 0 ? -0.9 : -2.2) + (i % 2 ? 0 : 1.6), 70);
    }
  };
  branch(150, 200, 1); branch(1050, 1000, -1);

  // estrelinhas
  const star = (x, y, r) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r / 4 : r, a = (Math.PI / 4) * i;
      g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
    }
    g.closePath(); g.fillStyle = '#c98a4b'; g.fill();
  };
  [[300, 470, 22], [910, 430, 28], [860, 760, 18], [340, 820, 16], [600, 300, 14]].forEach((s) => star(...s));

  g.textAlign = 'center';
  g.fillStyle = '#5a3418';
  g.font = '600 150px Georgia, "Times New Roman", serif';
  g.fillText('Obrigado!', S / 2, 640);
  g.font = 'italic 54px Georgia, serif';
  g.fillStyle = '#7a4a26';
  g.fillText('pela sua compra', S / 2, 735);
  g.font = '600 34px "Segoe UI", sans-serif';
  g.fillStyle = '#a0623a';
  g.fillText('FEITO COM CARINHO', S / 2, 905);

  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  const file = new File([blob], 'cartao-obrigado.jpg', { type: 'image/jpeg' });
  const dt = new DataTransfer();
  dt.items.add(file);
  window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
})()`;
