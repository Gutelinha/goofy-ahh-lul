// Abre a tela na hora da selecao e cuida do inicio junto com o Windows.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { pedir } from './lcu.mjs';

const RAIZ = path.join(import.meta.dirname, '..');
const EDGE = [process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)', process.env.ProgramFiles ?? 'C:/Program Files'].map(p => path.join(p, 'Microsoft/Edge/Application/msedge.exe'));
const soltar = (exe, args) => { const p = spawn(exe, args, { stdio: 'ignore', detached: true, windowsHide: false }); p.on('error', e => console.error('Não abri a tela:', e.message)); p.unref(); };

// Janela propria pelo Edge; sem ele, o navegador padrao.
export function abrirTela(url) {
  if (process.env.LOL_SUPORTE_TESTE) return console.log('TELA ' + url);
  const edge = EDGE.find(e => fs.existsSync(e));
  edge ? soltar(edge, ['--app=' + url, '--window-size=1280,1020', '--no-first-run']) : soltar(process.env.ComSpec ?? 'cmd.exe', ['/c', 'start', '', url]);
}

// So abre em Summoner's Rift.
export function deveAbrir(sessao, mapa) {
  const eu = sessao?.myTeam?.find(p => p.cellId === sessao.localPlayerCellId);
  return !!eu && (!mapa || mapa === 11);
}

export function vigiarSelecao(aoComecar, ms = 2000) {
  let avaliada = false, ocupado = false;
  return setInterval(async () => {
    if (ocupado) return; ocupado = true;
    try {
      if (await pedir('/lol-gameflow/v1/gameflow-phase') !== 'ChampSelect') avaliada = false;
      else if (!avaliada) {
        const [s, f] = await Promise.all([pedir('/lol-champ-select/v1/session'), pedir('/lol-gameflow/v1/session').catch(() => null)]);
        avaliada = true;
        if (deveAbrir(s, f?.gameData?.queue?.mapId ?? f?.map?.id)) aoComecar();
      }
    } catch { } finally { ocupado = false; }
  }, ms);
}

const noInicio = f => path.join(process.env.LOL_SUPORTE_INICIO ?? path.join(process.env.APPDATA ?? '', 'Microsoft/Windows/Start Menu/Programs/Startup'), f);
const ATALHO = () => noInicio('goofy ahh lul.lnk'), ANTIGO = () => noInicio('LoL Suporte.lnk'); // nome ate a versao 1.3
export const inicioLigado = () => fs.existsSync(ATALHO());
export async function definirInicio(ligar) {
  fs.rmSync(ANTIGO(), { force: true });
  if (!ligar) { fs.rmSync(ATALHO(), { force: true }); return { ligado: inicioLigado() }; }
  // conhost --headless roda o Node sem mostrar janela.
  const ps = '$a=(New-Object -ComObject WScript.Shell).CreateShortcut($env:L_ATALHO);$a.TargetPath="$env:SystemRoot\\System32\\conhost.exe";$a.Arguments="--headless `"$env:L_NODE`" server.mjs --segundo-plano";$a.WorkingDirectory=$env:L_PASTA;$a.Description="goofy ahh lul em segundo plano";$a.Save()';
  await new Promise((ok, falha) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 20000, env: { ...process.env, L_ATALHO: path.resolve(ATALHO()), L_NODE: process.execPath, L_PASTA: path.resolve(RAIZ) } }, e => e ? falha(new Error('O Windows não deixou criar o atalho de início.')) : ok()));
  return { ligado: inicioLigado() };
}
