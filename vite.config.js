import { statSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Tamanho do pacote do jogo. A resposta chega comprimida e sem o total, e a
  // barra da tela de carregamento precisa dele para mostrar o avanço real.
  define: {
    __RANK_ZERO_BYTES__: statSync(new URL('./public/rank-zero/game.html', import.meta.url)).size,
  },
});
