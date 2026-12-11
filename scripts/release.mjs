#!/usr/bin/env node
/**
 * Publica a versão do package.json como GitHub Release, de onde o app instalado baixa
 * as atualizações (electron-updater, provedor GitHub, repositório público).
 *
 * Pré-requisitos: `npm run dist` já feito, tag `vX.Y.Z` criada no commit atual, árvore
 * limpa e `gh` autenticado com permissão de escrita. Uso: `npm run release`.
 *
 * Envia o instalador, o `.blockmap` (download diferencial) e o `latest.yml` (versão +
 * SHA-512 que o app confere antes de instalar). A release não pode ser rascunho nem
 * pré-lançamento: o app só enxerga a última release publicada.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Primeira versão com o atualizador: quem tem ela (ou mais nova) recebe as próximas sozinho. */
const FIRST_AUTO_UPDATE_VERSION = '1.3.0';

const root = join(import.meta.dirname, '..');
const run = (cmd, args, opts = {}) => (execFileSync(cmd, args, { cwd: root, encoding: 'utf8', ...opts }) ?? '').trim();
const quiet = { stdio: ['ignore', 'pipe', 'ignore'] };
const fail = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const tag = `v${version}`;
const [publish] = pkg.build.publish;
const repo = `${publish.owner}/${publish.repo}`;
const RELEASE_BRANCH = 'main';
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasLine = (text, line) => new RegExp(`^\\s*${escapeRegExp(line)}\\s*$`, 'm').test(text);

// 0. Só versões finais: a release sai como --latest e o app ignora pré-lançamentos.
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`A versão ${version} não é final (X.Y.Z).`);

// 1. Código: árvore limpa e tag no commit atual.
if (run('git', ['status', '--porcelain'])) fail('Há alterações não commitadas.');
const head = run('git', ['rev-parse', 'HEAD']);
let tagged;
try {
  tagged = run('git', ['rev-list', '-n', '1', tag], quiet);
} catch {
  fail(`A tag ${tag} não existe. Crie com: git tag -a ${tag} -m "Imprime Fácil ${tag}"`);
}
if (tagged !== head) fail(`A tag ${tag} não aponta para o commit atual.`);
const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
if (branch !== RELEASE_BRANCH) fail(`Publique a partir da ${RELEASE_BRANCH} (agora: ${branch}). A release vira a versão de todo mundo.`);

// 2. O `gh` precisa poder escrever no repositório (um GH_TOKEN só de leitura no ambiente tem prioridade e quebraria isto).
let canPush = 'false';
try {
  canPush = run('gh', ['api', `repos/${repo}`, '--jq', '.permissions.push'], quiet);
} catch {
  // tratado abaixo
}
if (canPush !== 'true') fail(`O gh não tem permissão de escrita em ${repo}. Rode "gh auth status".`);
try {
  run('gh', ['release', 'view', tag, '--repo', repo], quiet);
  fail(`A release ${tag} já existe em ${repo}.`);
} catch {
  // não existe: segue
}

// 3. Artefatos gerados pelo `npm run dist`.
const dir = join(root, 'release', version);
const installer = `imprime-facil-${version}-setup.exe`;
const files = [installer, `${installer}.blockmap`, 'latest.yml'].map((name) => join(dir, name));
for (const file of files) if (!existsSync(file)) fail(`Arquivo não encontrado: ${file}. Rode "npm run dist" antes.`);

const latest = readFileSync(join(dir, 'latest.yml'), 'utf8');
if (!hasLine(latest, `version: ${version}`)) fail('latest.yml é de outra versão. Rode "npm run dist" de novo.');
if (!hasLine(latest, `path: ${installer}`)) fail(`latest.yml não aponta para ${installer}.`);
// o build precisa ser deste commit: um instalador de antes de uma correção teria a mesma versão
const builtAt = Date.parse(/^releaseDate:\s*'?([^'\n]+)'?\s*$/m.exec(latest)?.[1] ?? '');
const committedAt = Number(run('git', ['log', '-1', '--format=%ct', 'HEAD'])) * 1000;
if (!(builtAt >= committedAt)) fail('O instalador é de antes do último commit. Rode "npm run dist" de novo.');
const installerBytes = readFileSync(files[0]);
const sha512 = createHash('sha512').update(installerBytes).digest('base64');
if (!latest.includes(`sha512: ${sha512}`)) fail('O SHA-512 do latest.yml não confere com o instalador. Rode "npm run dist" de novo.');
const sha256 = createHash('sha256').update(installerBytes).digest('hex');

// 4. O app instalado procura as releases neste repositório.
const updateConfig = join(dir, 'win-unpacked', 'resources', 'app-update.yml');
if (!existsSync(updateConfig)) fail(`Arquivo não encontrado: ${updateConfig}. Rode "npm run dist" antes.`);
const feed = readFileSync(updateConfig, 'utf8');
for (const line of ['provider: github', `owner: ${publish.owner}`, `repo: ${publish.repo}`]) {
  if (!hasLine(feed, line)) fail(`app-update.yml não tem "${line}": confira build.publish no package.json.`);
}
// sem certificado, um publisherName faria o app recusar todas as atualizações (assinatura não confere)
if (/^\s*publisherName\s*:/m.test(feed)) fail('app-update.yml tem publisherName, mas o instalador não é assinado: tire o publisherName.');

// 5. Notas: a seção da versão no CHANGELOG.md.
const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
const sections = changelog.split(/^## /m).slice(1);
const index = sections.findIndex((part) => part.startsWith(`[${version}]`));
if (index < 0) fail(`CHANGELOG.md não tem a seção [${version}].`);
const body = sections[index].split('\n').slice(1).join('\n').split(/^\[[^\]]+\]:\s/m)[0].trim();
if (!body) fail(`A seção [${version}] do CHANGELOG.md está vazia.`);
// versão anterior = a seção logo abaixo desta
const previous = sections.slice(index + 1).map((part) => /^\[(\d+\.\d+\.\d+)\]/.exec(part)?.[1]).find(Boolean);
const notes = [
  body,
  '## Instalação e atualização',
  `Baixe **\`${installer}\`** abaixo e execute. O instalador não pede administrador nem faz perguntas: instala, cria os atalhos na Área de Trabalho e no Menu Iniciar e abre o app. Requisitos: Windows 10/11 (64 bits).`,
  `Quem já tem a versão ${FIRST_AUTO_UPDATE_VERSION} ou mais nova recebe esta atualização sozinho: o app baixa em segundo plano e instala ao fechar (ou na hora, em **Atualizar agora**). As preferências são mantidas.`,
  `Vindo do **\`ImprimeFacil.exe\` portátil** (versão 1.2.0 ou anterior)? Instale uma vez pelo \`${installer}\` e depois apague o \`ImprimeFacil.exe\` antigo e os atalhos que você criou para ele (o instalador cria os atalhos **Imprime Fácil**), para não ficar com dois ícones. As preferências continuam.`,
  '> O instalador não é assinado digitalmente. Se o Windows mostrar um aviso azul, clique em **Mais informações → Executar assim mesmo**.',
  `SHA-256 do instalador: \`${sha256}\``,
  ...(previous ? [`**Changelog completo:** https://github.com/${repo}/compare/v${previous}...${tag}`] : []),
].join('\n\n');

// 6. Publica: envia código e tag, e cria a release (não rascunho, para o app enxergar).
run('git', ['push', 'origin', 'HEAD', tag], { stdio: 'inherit' });
const tmp = mkdtempSync(join(tmpdir(), 'imprime-facil-release-'));
try {
  const notesFile = join(tmp, 'notes.md');
  writeFileSync(notesFile, notes);
  run('gh', ['release', 'create', tag, ...files, '--repo', repo, '--verify-tag', '--latest', '--title', `Imprime Fácil ${tag}`, '--notes-file', notesFile],
    { stdio: 'inherit' });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`✔ ${tag} publicada em https://github.com/${repo}/releases/tag/${tag}`);
