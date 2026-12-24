// Abre a tela na partida encontrada ou na selecao e cuida do inicio junto com o Windows.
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
const noRift = mapa => !mapa || mapa === 11;
export function deveAbrir(sessao, mapa) {
  const eu = sessao?.myTeam?.find(p => p.cellId === sessao.localPlayerCellId);
  return !!eu && noRift(mapa);
}

// Cada fase e avaliada uma vez. aoComecar devolve false quando outra janela ainda esta abrindo: ai confere de novo no proximo passo.
// O aceite dura cerca de 10 s, por isso o intervalo curto; naPartida diz se a pessoa quer a tela ja na partida encontrada.
export function vigiarSelecao(aoComecar, naPartida = async () => true, ms = 2000, req = pedir) {
  let avaliada = null, ocupado = false;
  return setInterval(async () => {
    if (ocupado) return; ocupado = true;
    try {
      const fase = await req('/lol-gameflow/v1/gameflow-phase');
      if (fase !== 'ChampSelect' && fase !== 'ReadyCheck') avaliada = null;
      else if (avaliada !== fase) {
        const selecao = fase === 'ChampSelect', [s, f] = await Promise.all([selecao ? req('/lol-champ-select/v1/session') : null, req('/lol-gameflow/v1/session').catch(() => null)]);
        const mapa = f?.gameData?.queue?.mapId ?? f?.map?.id, abre = selecao ? deveAbrir(s, mapa) : noRift(mapa) && await naPartida();
        if (!abre || aoComecar() !== false) avaliada = fase;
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
  // Pelo programa, com o icone perto do relogio; rodando pelo codigo sem ele, conhost --headless roda o Node sem mostrar janela.
  const exe = path.join(RAIZ, 'goofy ahh lul.exe');
  const ps = '$a=(New-Object -ComObject WScript.Shell).CreateShortcut($env:L_ATALHO);if($env:L_EXE){$a.TargetPath=$env:L_EXE;$a.Arguments="--segundo-plano"}else{$a.TargetPath="$env:SystemRoot\\System32\\conhost.exe";$a.Arguments="--headless `"$env:L_NODE`" server.mjs --segundo-plano"};$a.WorkingDirectory=$env:L_PASTA;$a.Description="goofy ahh lul em segundo plano";$a.Save()';
  await new Promise((ok, falha) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout: 20000, env: { ...process.env, L_ATALHO: path.resolve(ATALHO()), L_NODE: process.execPath, L_EXE: fs.existsSync(exe) ? path.resolve(exe) : '', L_PASTA: path.resolve(RAIZ) } }, e => e ? falha(new Error('O Windows não deixou criar o atalho de início.')) : ok()));
  return { ligado: inicioLigado() };
}
