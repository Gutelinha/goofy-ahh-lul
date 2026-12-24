// Uma conclusão só sobre a rota: favorito, começo, 1 contra 1 e quem cresce mais, sem um recado desmentir o outro.
// Em todas as tabelas, "nos" é vantagem nossa, "eles" é vantagem deles e "igual" é equilíbrio.
import { ehRotaDeBaixo } from './rotas.mjs';

function fraseDoComeco({ lado, comeco }) {
  if (comeco === 'nos') {
    return lado === 'eles' ? 'Eles são favoritos no geral, mas vocês começam melhor' : 'Vocês começam melhor';
  }
  if (comeco === 'eles') {
    return lado === 'nos' ? 'Vocês são favoritos no geral, mas eles começam melhor' : 'Eles começam melhor';
  }
  return 'O começo é equilibrado';
}

const NA_ROTA_DE_BAIXO = {
  nos: ': usem isso para controlar a onda e as moitas.',
  eles: ': joguem perto da torre e não aceitem luta no nível 2.',
  igual: ': quem errar menos no nível 2 sai na frente.',
};

function fraseDoQueFazer(rota, { comeco, solo, rival, parceiro, parceiroDoRival }) {
  if (ehRotaDeBaixo(rota)) return NA_ROTA_DE_BAIXO[comeco];
  if (solo === 'rival') {
    return comeco === 'eles'
      ? ` e ${rival} costuma ganhar o 1 contra 1: não lute sozinho.`
      : `. No 1 contra 1, ${rival} costuma ganhar de você: lute com ${parceiro} por perto.`;
  }
  if (solo === 'eu') {
    return comeco === 'nos'
      ? ' e você costuma ganhar o 1 contra 1: procure a luta cedo.'
      : `. No 1 contra 1 você costuma ganhar: lute quando souber onde está ${parceiroDoRival}.`;
  }
  if (comeco === 'igual') return `: combine com ${parceiro} antes de lutar.`;
  if (rota === 'jungle') {
    return comeco === 'nos' ? ': dispute o rio e a selva cedo.' : ': não invada nem dispute o rio sozinho.';
  }
  return comeco === 'nos'
    ? `: empurre a onda e chame ${parceiro} cedo.`
    : ': jogue perto da torre e com visão.';
}

const ELES_CRESCEM_MAIS = {
  nos: ' Aproveitem logo: com o tempo eles crescem mais.',
  igual: ' Com o tempo eles crescem mais: busquem a vantagem cedo.',
  eles: ' Eles também crescem mais: só lutem com vantagem clara.',
};

function fraseDoRitmo(rota, { comeco, ritmo }) {
  if (ritmo === 'eles') return ELES_CRESCEM_MAIS[comeco];
  if (ritmo !== 'nos') return '';
  if (comeco === 'nos') return ' Vocês também crescem mais com o tempo.';
  const empate = rota === 'jungle' ? 'começo empatado' : 'sair da rota empatado';
  return ` Com o tempo vocês crescem mais: ${empate} já é bom.`;
}

// leitura: { lado: favorito no geral, comeco, solo: 'eu', 'rival' ou null, ritmo: quem cresce mais ou null, e os nomes rival, parceiro e parceiroDoRival }.
export const concluir = (rota, leitura) =>
  fraseDoComeco(leitura) + fraseDoQueFazer(rota, leitura) + fraseDoRitmo(rota, leitura);
