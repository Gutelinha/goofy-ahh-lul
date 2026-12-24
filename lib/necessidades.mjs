// O que a comp inimiga pede da sua build: quais itens respondem a ela, quanto isso pesa e por quê.
import { AMEACAS } from './ameacas.mjs';
import { temEstilo } from './composicao.mjs';
import { CONTRA } from './conselhos.mjs';
import { somar } from './estatistica.mjs';
import { listarTresNomes } from './texto.mjs';

const CUTELO_NEGRO = 3071;
const MALDICAO_SANGUINARIA = 8010;
const PROTEGEM_ALIADO = [3190, 3109, 3157, 3107];

// O que cada inimigo tem de forte ou de fraco. Com comp.perfil (o que ele costuma comprar) vale o número; sem ele, a ficha do campeão.
function lerTracos(comp) {
  const { inimigos } = comp;
  const perfilDe = campeao => comp.perfil?.[campeao.id];
  const doMaior = atributo => (a, b) => (perfilDe(b)?.[atributo] ?? 0) - (perfilDe(a)?.[atributo] ?? 0);
  const naoEhSuporte = campeao => campeao !== comp.suporteInimigo;
  const alcanca = (campeao, atributo, minimo) => {
    const perfil = perfilDe(campeao);
    return perfil ? perfil[atributo] >= minimo : campeao.resistencia >= 3;
  };
  const ehFragil = campeao => {
    const perfil = perfilDe(campeao);
    return campeao.resistencia <= 1 && (!perfil || (perfil.armadura < 40 && perfil.vida < 500));
  };
  const lutaDePertoSemMobilidade = campeao => {
    const tem = tag => campeao.tags.includes(tag);
    return campeao.mobilidade <= 1 && !tem('Marksman') && !tem('Mage') && (tem('Fighter') || tem('Tank'));
  };

  return {
    armadura: inimigos.filter(campeao => alcanca(campeao, 'armadura', 85)).sort(doMaior('armadura')),
    // Suporte raramente chega a tantos itens: a vida dele não conta.
    vida: inimigos
      .filter(campeao => naoEhSuporte(campeao) && alcanca(campeao, 'vida', 900))
      .sort(doMaior('vida')),
    mr: inimigos.filter(campeao => perfilDe(campeao)?.mr >= 45).sort(doMaior('mr')),
    critico: inimigos.filter(campeao => perfilDe(campeao)?.critico >= 0.5).sort(doMaior('critico')),
    ataques: inimigos.filter(campeao => perfilDe(campeao)?.ataque >= 0.5).sort(doMaior('ataque')),
    frageis: inimigos.filter(ehFragil),
    iniciam: inimigos.filter(campeao => temEstilo(campeao, 'engage') || temEstilo(campeao, 'gancho')),
    supressao: inimigos.filter(campeao => AMEACAS[campeao.chave]?.[2].split(' ').includes('qss')),
    parados: inimigos.filter(campeao => naoEhSuporte(campeao) && lutaDePertoSemMobilidade(campeao)),
  };
}

// Peso conforme quantos inimigos têm o traço; além do último degrau, vale o último.
const degrau = (lista, ...pesos) => pesos[Math.min(lista.length, pesos.length) - 1];

const temEfeito = efeito => (id, catalogo) => !!catalogo[id]?.includes(efeito);
// Atende quem a Riot marca contra esse traço ou, quando há um efeito equivalente, quem o tem na descrição.
const responde = (traco, efeito) => (id, catalogo) =>
  CONTRA[traco].includes(id) || (!!efeito && temEfeito(efeito)(id, catalogo));

// ---------- As necessidades, por tema
// Cada uma: { tipo, peso, txt(id): o motivo que vai para a tela, serve(id, catalogo): o item atende? }.

const necessidade = (tipo, peso, texto, serve) => ({
  tipo,
  peso,
  txt: typeof texto === 'string' ? () => texto : texto,
  serve,
});
const seHouver = (campeoes, criar, minimo = 1) =>
  campeoes.length >= minimo ? criar(listarTresNomes(campeoes)) : null;

const contraCuraEControle = (comp, tracos, souSuporte) => [
  seHouver(comp.curas, nomes =>
    necessidade(
      'cortacura',
      degrau(comp.curas, 1.1, 1.6),
      `corta a cura de ${nomes}`,
      temEfeito('cortacura'),
    ),
  ),
  !souSuporte &&
    seHouver(tracos.supressao, nomes =>
      necessidade('supressao', 0.9, `tira a supressão de ${nomes}`, temEfeito('limpaSi')),
    ),
  seHouver(
    comp.limpaveis,
    nomes =>
      souSuporte
        ? necessidade('limpa', 1.3, `limpa o controle de ${nomes} no seu carry`, temEfeito('limpa'))
        : necessidade('limpaSi', 1, `tira de você o controle de ${nomes}`, temEfeito('limpaSi')),
    2,
  ),
];

function contraResistencia(comp, tracos) {
  // Suporte tanque conta metade: é um alvo que quase nunca decide a luta.
  const forcaDe = campeoes => somar(campeoes, campeao => (campeao === comp.suporteInimigo ? 0.5 : 1));
  const pesoDaResistencia = campeoes => Math.min(1.5, 0.35 + 0.35 * forcaDe(campeoes));
  const verboDe = (id, itemQueReduz) => (id === itemQueReduz ? 'reduz' : 'fura');
  return [
    seHouver(tracos.armadura, nomes =>
      necessidade(
        'penetracao',
        pesoDaResistencia(tracos.armadura),
        id => `${verboDe(id, CUTELO_NEGRO)} a armadura de ${nomes}`,
        responde('armadura', 'penArmadura'),
      ),
    ),
    seHouver(tracos.mr, nomes =>
      necessidade(
        'penMagica',
        pesoDaResistencia(tracos.mr),
        id => `${verboDe(id, MALDICAO_SANGUINARIA)} a resistência mágica de ${nomes}`,
        responde('mr', 'penMagica'),
      ),
    ),
    seHouver(tracos.vida, nomes =>
      necessidade(
        'vida',
        Math.min(1.1, 0.3 + 0.3 * tracos.vida.length),
        `dá mais dano em quem tem muita vida: ${nomes}`,
        responde('vida'),
      ),
    ),
    seHouver(comp.escudos, nomes =>
      necessidade(
        'antiescudo',
        degrau(comp.escudos, 0.5, 1),
        `quebra os escudos de ${nomes}`,
        responde('escudo'),
      ),
    ),
  ];
}

const contraDano = (comp, tracos, souSuporte) => [
  seHouver(comp.mergulho, nomes => {
    const peso = degrau(comp.mergulho, 0.45, 0.9);
    return souSuporte
      ? necessidade('protege', peso, `segura o mergulho de ${nomes}`, id => PROTEGEM_ALIADO.includes(id))
      : necessidade('sobrevive', peso, `ajuda a sobreviver a ${nomes}`, responde('explosao'));
  }),
  seHouver(tracos.critico, nomes =>
    necessidade(
      'critico',
      degrau(tracos.critico, 0.6, 1),
      `reduz o dano crítico de ${nomes}`,
      responde('critico'),
    ),
  ),
  seHouver(tracos.ataques, nomes =>
    necessidade(
      'ataques',
      degrau(tracos.ataques, 0.5, 0.9),
      `deixa os ataques de ${nomes} mais lentos`,
      responde('ataques'),
    ),
  ),
  seHouver(
    comp.magicos,
    nomes =>
      necessidade(
        'mr',
        degrau(comp.magicos, 0, 0.4, 0.9, 1.4),
        `segura o dano mágico de ${nomes}`,
        responde('magico', 'mr'),
      ),
    2,
  ),
  seHouver(
    comp.fisicos,
    nomes =>
      necessidade(
        'armadura',
        degrau(comp.fisicos, 0, 0.4, 0.9, 1.4),
        `segura o dano físico de ${nomes}`,
        responde('fisico', 'armadura'),
      ),
    2,
  ),
];

const contraJeitoDeLutar = (comp, tracos) => [
  seHouver(
    comp.controle,
    nomes =>
      necessidade(
        'tenacidade',
        degrau(comp.controle, 0, 0.3, 0.5),
        `encurta o controle de ${nomes}`,
        responde('controle'),
      ),
    2,
  ),
  seHouver(tracos.iniciam, nomes =>
    necessidade(
      'feitico',
      degrau(tracos.iniciam, 0.4, 0.7),
      `bloqueia a primeira habilidade de ${nomes}`,
      responde('feitico'),
    ),
  ),
  seHouver(tracos.parados, nomes =>
    necessidade(
      'parados',
      degrau(tracos.parados, 0.3, 0.6),
      `a lentidão mantém ${nomes} longe`,
      responde('parados'),
    ),
  ),
];

const DEFESAS_AUSENTES = { poucaArmadura: 'armadura', poucaMr: 'resistência mágica' };
const contraFrageis = tracos =>
  Object.entries(DEFESAS_AUSENTES).map(([traco, defesa]) =>
    seHouver(
      tracos.frageis,
      nomes =>
        necessidade(
          traco,
          0.25,
          `rende bem contra quem quase não compra ${defesa}: ${nomes}`,
          responde(traco),
        ),
      3,
    ),
  );

export function necessidades(comp) {
  const tracos = lerTracos(comp);
  const souSuporte = comp.rota === 'support';
  return [
    ...contraCuraEControle(comp, tracos, souSuporte),
    ...contraResistencia(comp, tracos),
    ...contraDano(comp, tracos, souSuporte),
    ...contraJeitoDeLutar(comp, tracos),
    ...contraFrageis(tracos),
  ].filter(Boolean);
}

const doMaisPesado = (a, b) => b.peso - a.peso;
export const necessidadesAtendidas = (id, lista, catalogo) =>
  lista.filter(({ serve }) => serve(id, catalogo)).sort(doMaisPesado);

export const motivosDe = (id, comp, catalogo) =>
  necessidadesAtendidas(id, necessidades(comp), catalogo).map(({ txt }) => txt(id));

// Teto da soma: responder à comp ajuda, mas não derruba o núcleo da build.
// Corta-cura passa do teto porque nenhum outro item faz o papel dele.
const TETO_DA_SOMA = 1.6;
const BONUS_CORTA_CURA = 0.6;
export function pesoTotal(lista) {
  const soma = Math.min(
    TETO_DA_SOMA,
    somar(lista, ({ peso }) => peso),
  );
  return soma + (temCortaCura(lista) ? BONUS_CORTA_CURA : 0);
}
export const temCortaCura = lista => lista.some(({ tipo }) => tipo === 'cortacura');
