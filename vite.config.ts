import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'spa',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        product: 'product.html',
      },
    },
  },
});
