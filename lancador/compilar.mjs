// Gera "goofy ahh lul.exe" com o compilador C# que ja vem no Windows. Uso: npm run exe
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const AQUI = import.meta.dirname, RAIZ = path.join(AQUI, '..');
export const EXE = 'goofy ahh lul.exe';
export function compilar(destino = path.join(RAIZ, EXE)) {
  const versao = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).version, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'goofy-exe-')), info = path.join(tmp, 'info.cs');
  try {
    fs.writeFileSync(info, `using System.Reflection;\n[assembly: AssemblyTitle("goofy ahh lul")]\n[assembly: AssemblyProduct("goofy ahh lul")]\n[assembly: AssemblyDescription("Ajuda na selecao de campeoes do League of Legends")]\n[assembly: AssemblyVersion("${versao}.0")]\n[assembly: AssemblyFileVersion("${versao}.0")]\n`);
    execFileSync(path.join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'), ['/nologo', '/target:winexe', '/platform:anycpu', '/optimize+', '/codepage:65001', '/r:System.Windows.Forms.dll,System.Drawing.dll',
      '/win32icon:' + path.join(AQUI, 'logo.ico'), '/resource:' + path.join(AQUI, 'logo.ico') + ',logo.ico', '/out:' + destino, path.join(AQUI, 'lancador.cs'), info], { stdio: ['ignore', 'inherit', 'inherit'] });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return destino;
}
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) console.log(compilar());
