// Abre a tela na partida encontrada ou na seleção e cuida do início junto com o Windows.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { PARTIDA_ENCONTRADA, SELECAO } from './fases.mjs';
import { lerFase, pedir } from './lcu.mjs';

const RAIZ = path.join(import.meta.dirname, '..');
const SUMMONERS_RIFT = 11;

// ---------- Janela

const PASTAS_DE_PROGRAMAS = [
  process.env['ProgramFiles(x86)'] ?? 'C:/Program Files (x86)',
  process.env.ProgramFiles ?? 'C:/Program Files',
];
const CAMINHOS_DO_EDGE = PASTAS_DE_PROGRAMAS.map(pasta =>
  path.join(pasta, 'Microsoft/Edge/Application/msedge.exe'),
);

// O programa aberto continua vivo mesmo que o servidor feche.
function abrirPrograma(executavel, argumentos) {
  const processo = spawn(executavel, argumentos, { stdio: 'ignore', detached: true, windowsHide: false });
  processo.on('error', erro => console.error('Não abri a tela:', erro.message));
  processo.unref();
}

// Janela própria pelo Edge; sem ele, o navegador padrão.
export function abrirTela(url) {
  if (process.env.LOL_SUPORTE_TESTE) {
    console.log('TELA ' + url);
    return;
  }
  const edge = CAMINHOS_DO_EDGE.find(caminho => fs.existsSync(caminho));
  if (edge) abrirPrograma(edge, [`--app=${url}`, '--window-size=1280,1020', '--no-first-run']);
  else abrirPrograma(process.env.ComSpec ?? 'cmd.exe', ['/c', 'start', '', url]);
}

// ---------- Vigia da seleção

const ehRift = mapa => !mapa || mapa === SUMMONERS_RIFT;
export function deveAbrir(sessao, mapa) {
  const estouNoTime = !!sessao?.myTeam?.some(jogador => jogador.cellId === sessao.localPlayerCellId);
  return estouNoTime && ehRift(mapa);
}

async function querATela(fase, querNaPartida, requisitar) {
  const naSelecao = fase === SELECAO;
  const [selecao, jogo] = await Promise.all([
    naSelecao ? requisitar('/lol-champ-select/v1/session') : null,
    requisitar('/lol-gameflow/v1/session').catch(() => null),
  ]);
  const mapa = jogo?.gameData?.queue?.mapId ?? jogo?.map?.id;
  return naSelecao ? deveAbrir(selecao, mapa) : ehRift(mapa) && (await querNaPartida());
}

// Cada fase é avaliada uma vez. aoComecar devolve false quando outra janela ainda está abrindo: aí confere de novo no próximo passo.
// O aceite dura cerca de 10 s, por isso o intervalo curto; querNaPartida diz se a pessoa quer a tela já na partida encontrada.
export function vigiarSelecao(
  aoComecar,
  querNaPartida = async () => true,
  intervaloMs = 2000,
  requisitar = pedir,
) {
  let faseAvaliada = null;
  let ocupado = false;

  const conferir = async () => {
    const fase = await lerFase(requisitar);
    if (fase !== SELECAO && fase !== PARTIDA_ENCONTRADA) {
      faseAvaliada = null;
      return;
    }
    if (faseAvaliada === fase) return;
    const abrir = await querATela(fase, querNaPartida, requisitar);
    if (!abrir || aoComecar() !== false) faseAvaliada = fase;
  };

  return setInterval(async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      await conferir();
    } catch {
      // Cliente fechado ou ocupado: confere de novo no próximo passo.
    } finally {
      ocupado = false;
    }
  }, intervaloMs);
}

// ---------- Início com o Windows

const PASTA_INICIALIZAR =
  process.env.LOL_SUPORTE_INICIO ??
  path.join(process.env.APPDATA ?? '', 'Microsoft/Windows/Start Menu/Programs/Startup');
const ATALHO = path.join(PASTA_INICIALIZAR, 'goofy ahh lul.lnk');
const ATALHO_ANTIGO = path.join(PASTA_INICIALIZAR, 'LoL Suporte.lnk'); // nome até a versão 1.3

// Pelo programa, com o ícone perto do relógio; rodando pelo código sem ele, conhost --headless roda o Node sem mostrar janela.
const CRIAR_ATALHO = `
$atalho = (New-Object -ComObject WScript.Shell).CreateShortcut($env:GOOFY_ATALHO)
if ($env:GOOFY_PROGRAMA) {
  $atalho.TargetPath = $env:GOOFY_PROGRAMA
  $atalho.Arguments = "--segundo-plano"
} else {
  $atalho.TargetPath = "$env:SystemRoot\\System32\\conhost.exe"
  $atalho.Arguments = "--headless \`"$env:GOOFY_NODE\`" server.mjs --segundo-plano"
}
$atalho.WorkingDirectory = $env:GOOFY_PASTA
$atalho.Description = "goofy ahh lul em segundo plano"
$atalho.Save()`;

export const inicioLigado = () => fs.existsSync(ATALHO);

export async function definirInicio(ligar) {
  fs.rmSync(ATALHO_ANTIGO, { force: true });
  if (ligar) await criarAtalho();
  else fs.rmSync(ATALHO, { force: true });
  return { ligado: inicioLigado() };
}

async function criarAtalho() {
  const programa = path.join(RAIZ, 'goofy ahh lul.exe');
  const variaveis = {
    GOOFY_ATALHO: path.resolve(ATALHO),
    GOOFY_PROGRAMA: fs.existsSync(programa) ? path.resolve(programa) : '',
    GOOFY_NODE: process.execPath,
    GOOFY_PASTA: path.resolve(RAIZ),
  };
  const opcoes = { windowsHide: true, timeout: 20000, env: { ...process.env, ...variaveis } };
  try {
    await promisify(execFile)(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', CRIAR_ATALHO],
      opcoes,
    );
  } catch {
    throw new Error('O Windows não deixou criar o atalho de início.');
  }
}
