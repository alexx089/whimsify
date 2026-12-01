import {
  isAdminConfigured,
  verifyPassword,
  createSessionToken,
  extractSessionFromRequest,
  buildSessionCookie,
  buildClearSessionCookie,
  jsonResponse,
} from '../shared/auth.mjs';

export default async (req) => {
  const configured = isAdminConfigured();

  if (req.method === 'GET') {
    const session = extractSessionFromRequest(req);
    return jsonResponse({
      configured,
      authenticated: Boolean(session),
      expiresAt: session?.exp || null,
    });
  }

  if (req.method === 'POST') {
    if (!configured) {
      return jsonResponse(
        {
          configured: false,
          authenticated: false,
          error:
            'Admin password is not configured yet. Add ADMIN_PASSWORD in Netlify Site configuration -> Environment variables, then trigger a redeploy.',
        },
        503
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: 'Invalid request body.' }, 400);
    }

    const submitted = typeof body?.password === 'string' ? body.password : '';
    if (!verifyPassword(submitted)) {
      // Gentle delay to deter brute-force guesses
      await new Promise((resolve) => setTimeout(resolve, 300));
      return jsonResponse({ authenticated: false, error: 'Incorrect admin password.' }, 401);
    }

    const { token, expiresAt } = createSessionToken();
    return jsonResponse(
      {
        configured: true,
        authenticated: true,
        expiresAt,
      },
      200,
      {
        'Set-Cookie': buildSessionCookie(req, token),
      }
    );
  }

  if (req.method === 'DELETE') {
    return jsonResponse(
      { authenticated: false },
      200,
      {
        'Set-Cookie': buildClearSessionCookie(req),
      }
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
};
