import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function netlifyFunctionsDevPlugin(): Plugin {
  return {
    name: 'whimsy-netlify-functions-dev',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      if (env.ADMIN_PASSWORD && !process.env.ADMIN_PASSWORD) {
        process.env.ADMIN_PASSWORD = env.ADMIN_PASSWORD;
      }
      if (env.ADMIN_SESSION_SECRET && !process.env.ADMIN_SESSION_SECRET) {
        process.env.ADMIN_SESSION_SECRET = env.ADMIN_SESSION_SECRET;
      }

      server.middlewares.use(async (req, res, next) => {
        const reqUrl = req.url || '';
        const match = reqUrl.match(/^\/(?:\.netlify\/functions|api)\/([a-zA-Z0-9_-]+)(?:\?(.*))?$/);
        if (!match) {
          return next();
        }

        const fnName = match[1];
        const allowed = new Set(['admin-auth', 'admin-stats', 'track']);
        if (!allowed.has(fnName)) {
          return next();
        }

        try {
          const fnPath = path.resolve(process.cwd(), 'netlify', 'functions', `${fnName}.mjs`);
          const mod = await import(`${pathToFileURL(fnPath).href}?t=${Date.now()}`);
          const handler = mod.default;

          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const rawBody = Buffer.concat(chunks);

          const protocol = 'http';
          const host = req.headers.host || 'localhost:3000';
          const fullUrl = `${protocol}://${host}${reqUrl}`;

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
          }

          const webReq = new Request(fullUrl, {
            method: req.method || 'GET',
            headers,
            body: req.method && !['GET', 'HEAD'].includes(req.method.toUpperCase()) && rawBody.length > 0
              ? rawBody
              : undefined,
          });

          const webRes: Response = await handler(webReq);
          res.statusCode = webRes.status;

          const setCookies = typeof (webRes.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === 'function'
            ? (webRes.headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
            : [];

          webRes.headers.forEach((value, key) => {
            if (key.toLowerCase() !== 'set-cookie') {
              res.setHeader(key, value);
            }
          });
          if (setCookies.length > 0) {
            res.setHeader('Set-Cookie', setCookies);
          }

          const arrayBuf = await webRes.arrayBuffer();
          res.end(Buffer.from(arrayBuf));
        } catch (err) {
          console.error('Local Netlify function middleware error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Local function execution error' }));
        }
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  plugins: [react(), ...(command === 'serve' ? [netlifyFunctionsDevPlugin()] : [])],
  base: command === 'serve' || process.env.NETLIFY ? '/' : './',
  server: {
    port: 3000,
    host: true,
  },
}));
