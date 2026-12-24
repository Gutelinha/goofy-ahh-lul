// Gera os programas com o compilador C# que ja vem no Windows. "npm run exe" cria o "goofy ahh lul.exe" aqui na pasta.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const AQUI = import.meta.dirname, RAIZ = path.join(AQUI, '..');
export const EXE = 'goofy ahh lul.exe', DESINSTALAR = 'desinstalar.exe';
function csc(fonte, destino, titulo, extras = []) {
  const versao = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).version, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'goofy-exe-')), info = path.join(tmp, 'info.cs');
  try {
    fs.writeFileSync(info, `using System.Reflection;\n[assembly: AssemblyTitle("${titulo}")]\n[assembly: AssemblyProduct("goofy ahh lul")]\n[assembly: AssemblyDescription("Ajuda na selecao de campeoes do League of Legends")]\n[assembly: AssemblyVersion("${versao}.0")]\n[assembly: AssemblyFileVersion("${versao}.0")]\n`);
    execFileSync(path.join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'), ['/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001',
      '/r:System.Windows.Forms.dll,System.Drawing.dll,System.Core.dll,Microsoft.CSharp.dll,System.IO.Compression.dll', '/win32manifest:' + path.join(AQUI, 'programa.manifest'),
      '/win32icon:' + path.join(AQUI, 'logo.ico'), '/resource:' + path.join(AQUI, 'logo.ico') + ',logo.ico', ...extras, '/out:' + destino, path.join(AQUI, fonte), info], { stdio: ['ignore', 'inherit', 'inherit'] });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return destino;
}
export const compilar = (destino = path.join(RAIZ, EXE)) => csc('lancador.cs', destino, 'goofy ahh lul');
export const compilarDesinstalador = destino => csc('instalador.cs', destino, 'Desinstalar goofy ahh lul');
export const compilarInstalador = (destino, pacote) => csc('instalador.cs', destino, 'Instalar goofy ahh lul', ['/resource:' + pacote + ',programa.zip']);
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) console.log(compilar());
