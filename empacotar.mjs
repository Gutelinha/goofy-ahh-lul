// Gera o .zip para compartilhar. So entra o que esta na lista: dados/ e cache/ (pessoais) ficam de fora.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const AQUI = import.meta.dirname, ENTRA = ['Abrir LoL Suporte.cmd', 'LEIA-ME.txt', 'package.json', 'server.mjs', 'lib', 'public'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lolsup-')), raiz = path.join(tmp, 'LoL Suporte');
const destino = path.join(process.argv[2] ?? path.join(os.homedir(), 'Downloads'), `LoL-Suporte-${JSON.parse(fs.readFileSync(path.join(AQUI, 'package.json'))).version}.zip`);
try {
  for (const f of ENTRA) fs.cpSync(path.join(AQUI, f), path.join(raiz, f), { recursive: true });
  fs.mkdirSync(path.join(raiz, 'node'));
  fs.copyFileSync(process.execPath, path.join(raiz, 'node', 'node.exe'));
  const lic = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`);
  if (!lic.ok) throw new Error('não baixei a licença do Node: ' + lic.status);
  fs.writeFileSync(path.join(raiz, 'node', 'LICENSE'), await lic.text());
  fs.rmSync(destino, { force: true });
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', destino, '-C', tmp, 'LoL Suporte']);
  console.log(destino, (fs.statSync(destino).size / 1048576).toFixed(0) + ' MB');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
