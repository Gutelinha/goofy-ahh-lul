// Nomes e imagens de campeões, itens, feitiços e runas. Os nomes já saem prontos para o HTML.
import { estado } from './estado.js';
import { escapar } from './pagina.js';

const DATA_DRAGON = 'https://ddragon.leagueoflegends.com/cdn/';
const FRAGMENTOS = {
  5008: { nome: 'Força adaptativa', arquivo: 'AdaptiveForce' },
  5005: { nome: 'Velocidade de ataque', arquivo: 'AttackSpeed' },
  5007: { nome: 'Aceleração', arquivo: 'CDRScaling' },
  5010: { nome: 'Velocidade de movimento', arquivo: 'MovementSpeed' },
  5001: { nome: 'Vida por nível', arquivo: 'HealthScaling' },
  5011: { nome: 'Vida', arquivo: 'HealthPlus' },
  5013: { nome: 'Tenacidade', arquivo: 'Tenacity' },
};
export const SEM_IMAGEM = '<i></i>';

const imagem = (endereco, atributos = '') => `<img src="${DATA_DRAGON}${endereco}" alt="" ${atributos}>`;
const imagemDoPatch = endereco => imagem(`${estado.base.patch}/img/${endereco}`);

export const existeCampeao = id => !!estado.base.champs[id];
export const nomeDoCampeao = id => escapar(estado.base.champs[id]?.nome ?? '?');
export const retrato = id =>
  existeCampeao(id) ? imagemDoPatch(`champion/${estado.base.champs[id].chave}.png`) : '';
// Arte grande do campeão. Só a do Fiddlesticks tem o nome escrito de outro jeito no servidor da Riot.
export function arteDoCampeao(id) {
  const chave = estado.base.champs[id]?.chave;
  if (!chave) return '';
  const arquivo = chave === 'Fiddlesticks' ? 'FiddleSticks' : chave;
  return imagem(`img/champion/centered/${arquivo}_0.jpg`, 'class="arte"');
}

export const imagemDoItem = id => imagemDoPatch(`item/${Number(id)}.png`);
export const imagemDaHabilidade = arquivo => imagemDoPatch(`spell/${arquivo}`);

export const existeFeitico = id => !!estado.base.feiticos[id];
export const nomeDoFeitico = id => escapar(estado.base.feiticos[id]?.nome);
export const imagemDoFeitico = id => imagemDoPatch(`spell/${estado.base.feiticos[id]?.chave}.png`);

export const arvoreDeRunas = id => estado.base.runas.find(arvore => arvore.id === id);
export const nomeDaRuna = id => escapar(estado.runasPorId[id]?.name ?? FRAGMENTOS[id]?.nome);
export const imagemDaRuna = id => (estado.runasPorId[id] ? imagem(`img/${estado.runasPorId[id].icon}`) : '');
export const imagemDaArvore = id => {
  const icone = arvoreDeRunas(id)?.icon;
  return icone ? imagem(`img/${icone}`) : SEM_IMAGEM;
};
export const imagemDoFragmento = id =>
  FRAGMENTOS[id] ? imagem(`img/perk-images/StatMods/StatMods${FRAGMENTOS[id].arquivo}Icon.png`) : '';

export function indexarRunas(arvores) {
  const porId = {};
  for (const arvore of arvores) {
    porId[arvore.id] = arvore;
    for (const runa of arvore.slots.flatMap(linha => linha.runes)) porId[runa.id] = runa;
  }
  return porId;
}
