// As cinco rotas e o que depende só delas. Usado pelo servidor e pela página.
export const POSICOES = ['top', 'jungle', 'mid', 'adc', 'support'];

export const NOME_DA_ROTA = {
  top: 'Topo',
  jungle: 'Selva',
  mid: 'Meio',
  adc: 'Atirador',
  support: 'Suporte',
};

// Aliado cuja combinação mais pesa em cada rota.
export const PARCEIRO = { top: 'jungle', jungle: 'mid', mid: 'jungle', adc: 'support', support: 'adc' };

export const ehRotaDeBaixo = rota => rota === 'adc' || rota === 'support';
export const ehRotaSolo = rota => rota === 'top' || rota === 'mid';
export const ehCarry = rota => rota === 'adc' || rota === 'mid';
