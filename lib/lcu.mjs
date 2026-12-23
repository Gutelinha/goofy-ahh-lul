// API local do cliente do LoL. So le o necessario; a unica escrita e a pagina de runas, a pedido.
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

// O instalador da Riot anota onde o LoL foi instalado; os caminhos comuns ficam de reserva.
export function pastaInstalada(yaml) { return /^product_install_full_path:\s*"?([^"\r\n]+)"?/m.exec(yaml)?.[1].trim() ?? null; }
function pastas() {
  let achada = null;
  try { achada = pastaInstalada(fs.readFileSync(path.join(process.env.ProgramData ?? 'C:/ProgramData', 'Riot Games/Metadata/league_of_legends.live/league_of_legends.live.product_settings.yaml'), 'utf8')); } catch { }
  return [process.env.LOL_DIR, achada, 'C:/Riot Games/League of Legends', 'D:/Riot Games/League of Legends'].filter(Boolean);
}
export const PREFIXO = 'Dicas: ';
const NOSSAS = [PREFIXO, 'Suporte: ']; // o segundo e das versoes antigas

export function pedir(rota, metodo = 'GET', corpo, espera = 4000) {
  let lock;
  for (const p of pastas()) { try { lock = fs.readFileSync(path.join(p, 'lockfile'), 'utf8').split(':'); break; } catch { } }
  if (!lock) return Promise.reject(new Error('cliente do LoL fechado'));
  const dados = corpo === undefined ? null : JSON.stringify(corpo);
  return new Promise((ok, falha) => {
    const r = https.request({
      host: '127.0.0.1', port: lock[2], path: rota, method: metodo, timeout: espera,
      rejectUnauthorized: false, // certificado proprio do cliente, so em 127.0.0.1
      headers: {
        Authorization: 'Basic ' + Buffer.from('riot:' + lock[3]).toString('base64'),
        ...(dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {}),
      },
    }, res => {
      let b = ''; res.setEncoding('utf8');
      res.on('data', d => b += d);
      res.on('end', () => {
        let j = null; try { j = b ? JSON.parse(b) : null; } catch { }
        res.statusCode < 300 ? ok(j) : falha(Object.assign(new Error(j?.message || 'cliente respondeu ' + res.statusCode), { status: res.statusCode }));
      });
    });
    r.on('timeout', () => r.destroy(new Error('cliente nao respondeu')));
    r.on('error', e => falha(e.code === 'ECONNREFUSED' ? new Error('cliente do LoL fechado') : e));
    r.end(dados ?? undefined);
  });
}

const POS = { top: 'top', jungle: 'jungle', middle: 'mid', bottom: 'adc', utility: 'support' };

// Reduz a sessao a campeoes e posicoes. Nomes e ids de jogador nunca saem daqui.
export function resumirSessao(s) {
  const acoes = (s.actions ?? []).flat();
  const bans = new Set([...(s.bans?.myTeamBans ?? []), ...(s.bans?.theirTeamBans ?? []),
    ...acoes.filter(a => a.type === 'ban' && a.completed).map(a => a.championId)].filter(id => id > 0));
  const travado = new Set(acoes.filter(a => a.type === 'pick' && a.completed).map(a => a.actorCellId));
  const slot = p => ({ id: p.championId > 0 ? p.championId : (p.championPickIntent > 0 ? p.championPickIntent : 0),
    pos: POS[(p.assignedPosition ?? '').toLowerCase()] ?? null, travado: travado.has(p.cellId), eu: p.cellId === s.localPlayerCellId });
  return { aliados: (s.myTeam ?? []).map(slot), inimigos: (s.theirTeam ?? []).map(slot).filter(p => p.id), bans: [...bans], banindo: acoes.some(a => a.type === 'ban' && !a.completed) };
}

export async function estado() {
  try {
    const fase = await pedir('/lol-gameflow/v1/gameflow-phase');
    if (fase !== 'ChampSelect') return { conectado: true, fase };
    return { conectado: true, fase, ...resumirSessao(await pedir('/lol-champ-select/v1/session')) };
  } catch (e) { return { conectado: false, fase: null, motivo: e.message }; }
}

export const idioma = async () => (await pedir('/riotclient/region-locale')).locale;

export async function perfil() {
  const [m, c] = await Promise.all([pedir('/lol-champion-mastery/v1/local-player/champion-mastery'), pedir('/lol-champions/v1/owned-champions-minimal')]);
  return { maestria: Object.fromEntries(m.map(x => [x.championId, x.championPoints])),
    disponiveis: c.filter(x => x.ownership?.owned || x.freeToPlay).map(x => x.id) };
}

// Troca so a pagina criada por esta ferramenta; as paginas do jogador nao sao tocadas.
export async function aplicarRunas({ nome, principal, secundaria, perks }, req = pedir) {
  const minhas = (await req('/lol-perks/v1/pages')).filter(p => p.isDeletable && NOSSAS.some(n => p.name?.startsWith(n)));
  const corpo = { name: PREFIXO + nome, primaryStyleId: principal, subStyleId: secundaria, selectedPerkIds: perks, current: true };
  if (minhas.length) {
    await req('/lol-perks/v1/pages/' + minhas[0].id, 'PUT', { ...minhas[0], ...corpo });
    await req('/lol-perks/v1/currentpage', 'PUT', minhas[0].id);
    return { acao: 'atualizada' };
  }
  const inv = await req('/lol-perks/v1/inventory');
  if (!inv.canAddCustomPage) throw new Error('Sem espaço para mais uma página de runas. Apague uma no cliente e tente de novo.');
  await req('/lol-perks/v1/pages', 'POST', corpo);
  return { acao: 'criada' };
}
