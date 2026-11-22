import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'spa',
  plugins: [{
    name: 'veltrio-product-page-first',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if ((request.url ?? '').split('?')[0] !== '/') return next();
        response.statusCode = 302;
        response.setHeader('Location', '/product.html');
        response.end();
      });
    },
  }],
  server: {
    open: '/product.html',
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        product: 'product.html',
      },
    },
  },
});
