import { defineConfig } from 'vite';

export default defineConfig({
  appType: 'spa',
  plugins: [{
    name: 'veltrio-clean-paths',
    configureServer(server) {
      const pageByPath: Record<string, string> = {
        '/': '/product.html', '/product': '/product.html', '/signup': '/index.html', '/login': '/index.html', '/app': '/index.html',
        '/home': '/product.html', '/features': '/product.html', '/year': '/product.html',
        '/insights': '/product.html', '/inside': '/product.html', '/about': '/product.html',
      };

      server.middlewares.use((request, _response, next) => {
        const requestUrl = new URL(request.url ?? '/', 'http://localhost');
        const page = pageByPath[requestUrl.pathname];
        if (!page) return next();
        request.url = `${page}${requestUrl.search}`;
        next();
      });
    },
  }],
  server: {
    open: '/product',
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
