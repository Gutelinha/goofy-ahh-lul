import assert from 'node:assert/strict';
import test from 'node:test';
import { concluir } from '../lib/conclusao.mjs';
import { compararDupla, estiloDaDupla } from '../lib/duplas.mjs';
import { daRota, daSelva, ROTA, SELVA } from '../lib/jeito.mjs';
import { momentos } from '../lib/momentos.mjs';
import { POSICOES } from '../lib/rotas.mjs';

const campeao = (id, chave) => ({ id, chave, nome: chave });
const JINX = campeao(1, 'Jinx');
const SERAPHINE = campeao(2, 'Seraphine');
const SAMIRA = campeao(3, 'Samira');
const LEONA = campeao(4, 'Leona');
const confronto = (win, play, vantagem = null) => ({ win, play, base: 0.5, rival: 0.5, vantagem });
const sinergia = (win, play) => ({ win, play, a: 0.5, b: 0.5 });
const dupla = (mudancas = {}) => ({
  nos: { eu: SERAPHINE, par: JINX },
  eles: { eu: LEONA, par: SAMIRA },
  confrontos: { eu: confronto(5000, 10000), par: confronto(5000, 10000) },
  sinergias: { nos: sinergia(0, 0), eles: sinergia(0, 0) },
  ...mudancas,
});

test('estilo da dupla vem do suporte e, sem ele, do atirador', () => {
  assert.equal(estiloDaDupla(SAMIRA, LEONA), 'entrada');
  assert.equal(estiloDaDupla(JINX, SERAPHINE), 'poke');
  assert.equal(estiloDaDupla(JINX, campeao(5, 'Braum')), 'protege');
  assert.equal(estiloDaDupla(SAMIRA, campeao(6, 'Xis')), 'entrada');
  assert.equal(estiloDaDupla(JINX, campeao(6, 'Xis')), null);
});
test('a mesma rota vista pelo suporte e pelo atirador dá o mesmo resultado', () => {
  const confrontos = { eu: confronto(5300, 10000, 'eu'), par: confronto(4900, 10000) };
  const sinergias = { nos: sinergia(300, 500), eles: sinergia(200, 500) };
  const peloSuporte = compararDupla('support', dupla({ confrontos, sinergias }));
  const peloAtirador = compararDupla(
    'adc',
    dupla({
      nos: { eu: JINX, par: SERAPHINE },
      eles: { eu: SAMIRA, par: LEONA },
      confrontos: { eu: confrontos.par, par: confrontos.eu },
      sinergias,
    }),
  );
  assert.match(peloSuporte.fases[0].txt, /terceira habilidade/);
  assert.match(peloAtirador.fases[0].txt, /foguete/); // só o jeito de jogar muda com quem você é
  assert.deepEqual({ ...peloSuporte, fases: 0 }, { ...peloAtirador, fases: 0 });
  assert.deepEqual(peloSuporte.nos, [1, 2]);
  assert.equal(peloSuporte.veredito.comeco, 'nos');
  assert.equal(peloSuporte.veredito.lado, 'nos');
});
test('trocar os lados inverte o favorito', () => {
  const favoraveis = { eu: confronto(5300, 10000), par: confronto(5200, 10000) };
  const contrarios = { eu: confronto(4700, 10000), par: confronto(4800, 10000) };
  const nosso = compararDupla('support', dupla({ confrontos: favoraveis })).veredito;
  const deles = compararDupla('support', {
    ...dupla({ confrontos: contrarios }),
    nos: { eu: LEONA, par: SAMIRA },
    eles: { eu: SERAPHINE, par: JINX },
  }).veredito;
  assert.equal(nosso.lado, 'nos');
  assert.equal(deles.lado, 'eles');
  assert.ok(Math.abs(nosso.valor + deles.valor - 1) < 1e-9);
});
test('incompleto: sem a dupla deles não mostra; sem o parceiro mostra como eles jogam, sem veredito', () => {
  assert.equal(compararDupla('support', dupla({ eles: { eu: LEONA, par: null } })), null);
  const semParceiro = compararDupla('support', dupla({ nos: { eu: SERAPHINE, par: null } }));
  assert.equal(semParceiro.veredito, null);
  assert.match(semParceiro.jogam[0], /Leona prende alguém e Samira/);
  assert.deepEqual(semParceiro.nos, [null, 2]);
});
test('não se contradiz fora da rota de baixo e some quando não há o que dizer', () => {
  const curvaDe = (cedo, tarde) => [
    [0, cedo],
    [30, tarde],
    [35, tarde],
  ];
  const elesMelhores = dupla({
    confrontos: { eu: confronto(5000, 10000, 'rival'), par: confronto(5000, 10000) },
    curvas: { 1: curvaDe(0.5, 0.5), 2: curvaDe(0.5, 0.5), 3: curvaDe(0.48, 0.53), 4: curvaDe(0.48, 0.53) },
  });
  assert.equal(
    compararDupla('mid', elesMelhores).conclusao,
    'Eles começam melhor: jogue perto da torre e com visão. Eles também crescem mais: só lutem com vantagem clara.',
  );
  assert.match(compararDupla('support', elesMelhores).conclusao, /eles também crescem mais/i);
  const desconhecido = campeao(50, 'Xis');
  const semNada = dupla({
    nos: { eu: null, par: null },
    eles: { eu: desconhecido, par: desconhecido },
    confrontos: { eu: confronto(0, 0), par: confronto(0, 0) },
  });
  assert.equal(compararDupla('mid', semNada), null);
});
test('janela de troca usa a recarga da habilidade certa', () => {
  const comparacao = compararDupla(
    'support',
    dupla({
      habs: {
        4: {
          l: [
            { k: 'Q', nome: 'q', cd: [5] },
            { k: 'E', nome: 'Zenith Blade', cd: [12] },
          ],
        },
      },
    }),
  );
  assert.ok(comparacao.fazer.some(frase => /Zenith Blade \(E\).*12 s/.test(frase)));
});
test('outras rotas comparam com o parceiro, sem texto de rota de baixo', () => {
  const noMeio = compararDupla(
    'mid',
    dupla({ confrontos: { eu: confronto(4500, 10000, 'rival'), par: confronto(5000, 10000) } }),
  );
  assert.deepEqual(noMeio.jogam, ['Leona costuma começar a briga com E.']);
  assert.match(noMeio.conclusao, /Eles começam melhor: jogue perto da torre/);
  assert.doesNotMatch(JSON.stringify(noMeio), /dragão|atirador puder/);
  const naSelva = compararDupla(
    'jungle',
    dupla({
      nos: { eu: { ...campeao(7, 'Vi'), controle: 3 }, par: SERAPHINE },
      eles: { eu: campeao(8, 'Elise'), par: campeao(9, 'Zed') },
      habs: { 9: { l: [{ k: 'W', nome: 'Living Shadow', cd: [20] }] } },
      confrontos: { eu: { ...confronto(4500, 10000, 'rival'), solo: 'rival' }, par: confronto(5000, 10000) },
    }),
  );
  assert.match(
    naSelva.conclusao,
    /Eles começam melhor e Elise costuma ganhar o 1 contra 1: não lute sozinho/,
  );
  assert.doesNotMatch(naSelva.conclusao, /torre/);
  assert.equal(naSelva.fases[0].quando, 'Primeiros ganks');
  assert.match(naSelva.fazer[0], /Zed gastou Living Shadow.*20 s para gankar/);
  assert.match(naSelva.fazer[1], /Vi tem controle para gank: combinem o momento/);
  assert.match(naSelva.jogam.join(), /Elise tem controle/);
});
// { a: [1, 2], b: [3] } -> [{ a: 1, b: 3 }, { a: 2, b: 3 }]
const combinar = opcoes =>
  Object.entries(opcoes).reduce(
    (casos, [campo, valores]) => casos.flatMap(caso => valores.map(valor => ({ ...caso, [campo]: valor }))),
    [{}],
  );
test('a conclusão nunca manda fazer duas coisas opostas', () => {
  const nomes = { rival: 'Zed', parceiro: 'Vi', parceiroDoRival: 'Elise' };
  const leituras = combinar({
    rota: POSICOES,
    lado: ['nos', 'eles', 'igual'],
    comeco: ['nos', 'eles', 'igual'],
    solo: ['eu', 'rival', null],
    ritmo: ['nos', 'eles', 'igual', null],
  });
  assert.equal(leituras.length, 5 * 3 * 3 * 3 * 4);
  for (const { rota, ...leitura } of leituras) {
    const conclusao = concluir(rota, { ...leitura, ...nomes });
    const caso = JSON.stringify({ rota, ...leitura, conclusao });
    assert.doesNotMatch(conclusao, /undefined|null|\.\.|\. e |  /, caso);
    assert.match(conclusao, /^[A-Z].*\.$/, caso);
    assert.ok(conclusao.length < 230, caso);
    const mandaLutar =
      /procure a luta cedo|usem isso para|empurre a onda e chame|dispute o rio e a selva/.test(conclusao);
    const mandaEsperar = /perto da torre|não lute sozinho|não invada|empatado já é bom|não aceitem/.test(
      conclusao,
    );
    assert.ok(!(mandaLutar && mandaEsperar), caso);
    if (rota === 'adc' || rota === 'support') assert.doesNotMatch(conclusao, /1 contra 1/, caso);
    if (rota === 'jungle') assert.doesNotMatch(conclusao, /torre/, caso);
  }
});
test('o estilo da dupla não manda forçar luta quando o começo é deles', () => {
  const forca = { nos: { eu: LEONA, par: SAMIRA }, eles: { eu: campeao(5, 'Lulu'), par: JINX } };
  assert.match(compararDupla('support', dupla(forca)).fazer.join(), /Forcem luta cedo/);
  assert.doesNotMatch(
    compararDupla(
      'support',
      dupla({ ...forca, confrontos: { eu: confronto(5000, 10000, 'rival'), par: confronto(5000, 10000) } }),
    ).fazer.join(),
    /Forcem luta cedo/,
  );
});
test('o seu campeão: guarda a defesa para a ameaça deles, avisa da ultimate e cita o primeiro item', () => {
  const ZILEAN = campeao(26, 'Zilean');
  const habilidades = {
    26: { nomes: { Q: 'Time Bomb', W: 'Rewind', E: 'Time Warp', R: 'Chronoshift' } },
    4: { nomes: { E: 'Zenith Blade' } },
  };
  const [troca, ultimate, volta] = momentos('support', ZILEAN, [LEONA, JINX], {
    habs: habilidades,
    ritmo: 'eles',
    item: 'Locket',
  });
  assert.equal(
    troca.txt,
    'Junte duas bombas de Time Bomb (Q), com Rewind (W) no meio, para atordoar. Guarde Time Warp (E) para quando Leona usar Zenith Blade (E).',
  );
  assert.match(ultimate.txt, /^Chronoshift \(R\) salva/);
  assert.equal(volta.txt, 'Feche Locket primeiro. Chamem luta no dragão antes que eles cresçam.');
  assert.match(
    momentos('support', ZILEAN, [campeao(90, 'Malzahar'), JINX])[1].txt,
    /suprime seu carry com a ultimate/,
  );
  assert.match(
    momentos('mid', ZILEAN, [campeao(90, 'Malzahar'), campeao(8, 'Elise')])[1].txt,
    /Do outro lado, Malzahar suprime você com a ultimate\.$/,
  );
  assert.match(
    momentos('support', ZILEAN, [campeao(5, 'Lulu'), JINX])[0].txt,
    /Guarde E para quando Lulu usar W\.$/,
  ); // sem os nomes, vale a tecla
});
test('campeão fora da tabela ainda recebe o que vale para qualquer um', () => {
  const semTabela = momentos('top', campeao(999, 'Novo'), [campeao(998, 'Outro')]);
  assert.deepEqual(
    semTabela.map(momento => momento.quando),
    ['Depois da primeira volta'],
  );
  assert.equal(momentos('jungle', campeao(1, 'Jinx'), [LEONA])[0].quando, 'Nível 6');
  assert.equal(daRota('constructor'), null);
  assert.equal(daSelva('toString'), null);
});
test('tabela por campeão: formato certo e sem mandar gastar o que manda guardar', () => {
  for (const [chave, linha] of Object.entries(ROTA)) {
    assert.match(linha, /^(-|[QWE]) (-|[QWE]) (-|[QWE]) \| [^|]+ \| [^|]+$/, chave);
    const jeito = daRota(chave);
    if (jeito.guarda) assert.ok(!jeito.troca.includes(`{${jeito.guarda}}`), chave);
    assert.ok(!jeito.troca.includes('{R}') || chave === 'Karma', chave);
  }
  for (const [chave, linha] of Object.entries(SELVA)) {
    assert.match(linha, /^[^|]+ \| [^|]+$/, chave);
    assert.ok(!daSelva(chave).troca.includes('{R}'), chave);
  }
  for (const linha of [...Object.values(ROTA), ...Object.values(SELVA)]) {
    assert.doesNotMatch(linha.replace(/\{[QWER]\}/g, 'x'), /[{}]|\.$|  /, linha);
  }
});
