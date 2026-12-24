// Gera o instalador e o .zip para compartilhar. So entra o que esta na lista: dados/ e cache/ (pessoais) ficam de fora.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { compilar, compilarDesinstalador, compilarInstalador, EXE, DESINSTALAR } from './lancador/compilar.mjs';

const AQUI = import.meta.dirname, ENTRA = ['LEIA-ME.txt', 'package.json', 'server.mjs', 'lib', 'public'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lolsup-')), raiz = path.join(tmp, 'goofy ahh lul'), saida = process.argv[2] ?? path.join(os.homedir(), 'Downloads');
const zip = path.join(saida, 'goofy-ahh-lul.zip'), instalador = path.join(saida, 'goofy-ahh-lul-setup.exe'), pacote = path.join(tmp, 'programa.zip');
const zipar = (destino, pasta, nomes) => execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', destino, '-C', pasta, ...nomes]);
try {
  for (const f of ENTRA) fs.cpSync(path.join(AQUI, f), path.join(raiz, f), { recursive: true });
  compilar(path.join(raiz, EXE));
  fs.mkdirSync(path.join(raiz, 'node'));
  fs.copyFileSync(process.execPath, path.join(raiz, 'node', 'node.exe'));
  const lic = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`);
  if (!lic.ok) throw new Error('não baixei a licença do Node: ' + lic.status);
  fs.writeFileSync(path.join(raiz, 'node', 'LICENSE'), await lic.text());
  for (const f of [zip, instalador]) fs.rmSync(f, { force: true });
  zipar(zip, tmp, ['goofy ahh lul']);
  // O desinstalador so faz sentido na versao instalada, por isso entra depois do .zip.
  compilarDesinstalador(path.join(raiz, DESINSTALAR));
  zipar(pacote, raiz, fs.readdirSync(raiz));
  compilarInstalador(instalador, pacote);
  for (const f of [instalador, zip]) console.log(f, (fs.statSync(f).size / 1048576).toFixed(0) + ' MB');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
