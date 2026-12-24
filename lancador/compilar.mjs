// Gera os programas com o compilador C# que já vem no Windows. "npm run exe" cria o "goofy ahh lul.exe" aqui na pasta.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PASTA = import.meta.dirname;
const RAIZ = path.join(PASTA, '..');
const COMPILADOR = path.join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
const ICONE = path.join(PASTA, 'logo.ico');
const REFERENCIAS = [
  'System.Windows.Forms.dll',
  'System.Drawing.dll',
  'System.Core.dll',
  'Microsoft.CSharp.dll',
  'System.IO.Compression.dll',
];
export const EXE = 'goofy ahh lul.exe';
export const DESINSTALAR = 'desinstalar.exe';

// O que aparece em Propriedades > Detalhes do .exe; o instalador também lê a versão daqui.
function descreverPrograma(titulo) {
  const { version } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  const atributos = {
    AssemblyTitle: titulo,
    AssemblyProduct: 'goofy ahh lul',
    AssemblyDescription: 'Ajuda na selecao de campeoes do League of Legends',
    AssemblyVersion: `${version}.0`,
    AssemblyFileVersion: `${version}.0`,
  };
  const linhas = Object.entries(atributos).map(([nome, valor]) => `[assembly: ${nome}("${valor}")]`);
  return ['using System.Reflection;', ...linhas, ''].join('\n');
}

function compilarFonte(fonte, destino, titulo, opcoes = []) {
  const temporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'goofy-exe-'));
  try {
    const descricao = path.join(temporaria, 'info.cs');
    fs.writeFileSync(descricao, descreverPrograma(titulo));
    const argumentos = [
      '/nologo',
      '/target:winexe',
      '/platform:anycpu',
      '/optimize+',
      '/codepage:65001',
      `/r:${REFERENCIAS.join(',')}`,
      `/win32manifest:${path.join(PASTA, 'programa.manifest')}`,
      `/win32icon:${ICONE}`,
      `/resource:${ICONE},logo.ico`,
      ...opcoes,
      `/out:${destino}`,
      path.join(PASTA, fonte),
      descricao,
    ];
    execFileSync(COMPILADOR, argumentos, { stdio: ['ignore', 'inherit', 'inherit'] });
  } finally {
    fs.rmSync(temporaria, { recursive: true, force: true });
  }
  return destino;
}

export const compilar = (destino = path.join(RAIZ, EXE)) =>
  compilarFonte('lancador.cs', destino, 'goofy ahh lul');
export const compilarDesinstalador = destino =>
  compilarFonte('instalador.cs', destino, 'Desinstalar goofy ahh lul');
export const compilarInstalador = (destino, pacote) =>
  compilarFonte('instalador.cs', destino, 'Instalar goofy ahh lul', [`/resource:${pacote},programa.zip`]);

const chamadoDireto = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (chamadoDireto) console.log(compilar());
