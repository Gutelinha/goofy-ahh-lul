// Gera o instalador e o .zip para compartilhar. Só entra o que está na lista: dados/ e cache/ (pessoais) ficam de fora.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  compilar,
  compilarDesinstalador,
  compilarInstalador,
  DESINSTALAR,
  EXE,
} from './lancador/compilar.mjs';

const RAIZ = import.meta.dirname;
const NOME_DA_PASTA = 'goofy ahh lul';
const ENTRAM_NO_PACOTE = ['LEIA-ME.txt', 'package.json', 'server.mjs', 'lib', 'public'];
const TAR = path.join(process.env.SystemRoot, 'System32', 'tar.exe');
const MEGABYTE = 1024 * 1024;

const saida = process.argv[2] ?? path.join(os.homedir(), 'Downloads');
const zip = path.join(saida, 'goofy-ahh-lul.zip');
const instalador = path.join(saida, 'goofy-ahh-lul-setup.exe');

const zipar = (destino, pasta, nomes) => execFileSync(TAR, ['-a', '-cf', destino, '-C', pasta, ...nomes]);

// O Node vai junto, com a licença dele, para a pessoa não precisar instalar nada.
async function incluirNode(pasta) {
  const resposta = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`);
  if (!resposta.ok) throw new Error(`não baixei a licença do Node: ${resposta.status}`);
  fs.mkdirSync(pasta);
  fs.copyFileSync(process.execPath, path.join(pasta, 'node.exe'));
  fs.writeFileSync(path.join(pasta, 'LICENSE'), await resposta.text());
}

async function montarPrograma(pasta) {
  for (const nome of ENTRAM_NO_PACOTE) {
    fs.cpSync(path.join(RAIZ, nome), path.join(pasta, nome), { recursive: true });
  }
  compilar(path.join(pasta, EXE));
  await incluirNode(path.join(pasta, 'node'));
}

const temporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'lolsup-'));
try {
  const programa = path.join(temporaria, NOME_DA_PASTA);
  await montarPrograma(programa);
  for (const arquivo of [zip, instalador]) fs.rmSync(arquivo, { force: true });
  zipar(zip, temporaria, [NOME_DA_PASTA]);

  // O desinstalador só faz sentido na versão instalada, por isso entra depois do .zip.
  compilarDesinstalador(path.join(programa, DESINSTALAR));
  const pacote = path.join(temporaria, 'programa.zip');
  zipar(pacote, programa, fs.readdirSync(programa));
  compilarInstalador(instalador, pacote);

  for (const arquivo of [instalador, zip]) {
    console.log(arquivo, `${(fs.statSync(arquivo).size / MEGABYTE).toFixed(0)} MB`);
  }
} finally {
  fs.rmSync(temporaria, { recursive: true, force: true });
}
