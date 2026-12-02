import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

type UserRole = 'CLIENT' | 'DRIVER' | 'ADMIN';
type DriverStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'INFO_REQUIRED';

interface StoredUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  driverStatus?: DriverStatus;
  licenseNumber?: string;
  specialty?: string;
  documentUrl?: string;
  rejectionReason?: string;
}

const defaultAdminEmail = (
  process.env.ADMIN_EMAIL || 'admin@autofleet.cm'
).toLowerCase();
const defaultAdminPassword = process.env.ADMIN_PASSWORD || 'Admin1234!';

const users = new Map<string, StoredUser>([
  [
    defaultAdminEmail,
    {
      id: 'usr-admin-1',
      firstName: process.env.ADMIN_FIRST_NAME || 'Admin',
      lastName: process.env.ADMIN_LAST_NAME || 'Système',
      email: defaultAdminEmail,
      phone: '+237600000000',
      password: defaultAdminPassword,
      role: 'ADMIN',
    },
  ],
]);

const sessions = new Map<string, string>();
const vehiclesStore: Array<Record<string, unknown>> = [];
const bookingsStore: Array<Record<string, unknown>> = [];

function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie || '';
  return Object.fromEntries(
    header
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => Boolean(k))
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])
  );
}

async function readBody(
  req: IncomingMessage
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const rawBuffer = Buffer.concat(chunks);
  const contentType = req.headers['content-type'] || '';

  if (contentType.includes('application/json')) {
    return JSON.parse(rawBuffer.toString('utf8') || '{}');
  }

  if (contentType.includes('multipart/form-data')) {
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!boundaryMatch) return {};
    const boundary = boundaryMatch[1] || boundaryMatch[2];
    const rawText = rawBuffer.toString('latin1');
    const parts = rawText.split(`--${boundary}`);
    const fields: Record<string, unknown> = {};

    for (const part of parts) {
      const headerEnd = part.indexOf('\r\n\r\n');
      if (headerEnd === -1) continue;
      const headers = part.slice(0, headerEnd);
      const body = part.slice(headerEnd + 4).replace(/\r\n$/, '');
      const nameMatch = headers.match(/name="([^"]+)"/);
      const fileMatch = headers.match(/filename="([^"]+)"/);

      if (nameMatch) {
        const key = nameMatch[1];
        fields[key] = fileMatch
          ? `/uploads/mock-${fileMatch[1]}`
          : Buffer.from(body, 'latin1').toString('utf8');
      }
    }
    return fields;
  }

  return {};
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function sanitizeUser(u: StoredUser) {
  const { password, ...safe } = u;
  void password;
  return safe;
}

function localAuthApiPlugin(): Plugin {
  return {
    name: 'local-auth-rbac-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] || '';
        if (!url.startsWith('/api/')) return next();

        const cookies = parseCookies(req);
        const sessionEmail = cookies.af_session
          ? sessions.get(cookies.af_session)
          : undefined;
        const currentUser = sessionEmail ? users.get(sessionEmail) : undefined;

        // --- AUTHENTIFICATION ---
        if (req.method === 'POST' && url === '/api/auth/register') {
          const data = await readBody(req);
          const requestedRole = String(data.role || 'CLIENT') as UserRole;

          if (requestedRole !== 'CLIENT' && requestedRole !== 'DRIVER') {
            return sendJson(res, 403, {
              message: 'Création de compte administrateur interdite.',
            });
          }

          const email = String(data.email || '').trim().toLowerCase();
          const password = String(data.password || '');
          const firstName = String(data.firstName || '').trim();
          const lastName = String(data.lastName || '').trim();

          if (!email || !password || !firstName || !lastName) {
            return sendJson(res, 400, {
              message: 'Champs obligatoires manquants.',
            });
          }

          if (users.has(email)) {
            return sendJson(res, 409, {
              message: 'Un compte existe déjà avec cette adresse e-mail.',
            });
          }

          const newUser: StoredUser = {
            id: `usr-${crypto.randomUUID().slice(0, 8)}`,
            firstName,
            lastName,
            email,
            phone: String(data.phone || ''),
            password,
            role: requestedRole,
            ...(requestedRole === 'DRIVER'
              ? {
                  driverStatus: 'PENDING' as DriverStatus,
                  licenseNumber: String(data.licenseNumber || ''),
                  specialty: String(data.specialty || 'Standard'),
                  documentUrl: String(
                    data.licenseDocument || '/uploads/permis-demo.pdf'
                  ),
                }
              : {}),
          };

          users.set(email, newUser);
          const sid = crypto.randomUUID();
          sessions.set(sid, email);

          return sendJson(res, 201, sanitizeUser(newUser), {
            'Set-Cookie': `af_session=${sid}; HttpOnly; Path=/; SameSite=Lax`,
          });
        }

        if (req.method === 'POST' && url === '/api/auth/login') {
          const data = await readBody(req);
          const email = String(data.email || '').trim().toLowerCase();
          const user = users.get(email);

          if (!user || user.password !== String(data.password || '')) {
            return sendJson(res, 401, {
              message: 'Adresse e-mail ou mot de passe incorrect.',
            });
          }

          const sid = crypto.randomUUID();
          sessions.set(sid, email);

          return sendJson(res, 200, sanitizeUser(user), {
            'Set-Cookie': `af_session=${sid}; HttpOnly; Path=/; SameSite=Lax`,
          });
        }

        if (req.method === 'GET' && url === '/api/auth/me') {
          if (!currentUser) {
            return sendJson(res, 401, { message: 'Non authentifié.' });
          }
          return sendJson(res, 200, sanitizeUser(currentUser));
        }

        if (req.method === 'POST' && url === '/api/auth/logout') {
          if (cookies.af_session) sessions.delete(cookies.af_session);
          return sendJson(
            res,
            200,
            { ok: true },
            {
              'Set-Cookie':
                'af_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax',
            }
          );
        }

        // --- MODÉRATION CHAUFFEURS (ADMIN) ---
        if (req.method === 'GET' && url === '/api/admin/drivers') {
          if (currentUser?.role !== 'ADMIN') {
            return sendJson(res, 403, {
              message: 'Accès réservé aux administrateurs.',
            });
          }
          const drivers = Array.from(users.values())
            .filter((u) => u.role === 'DRIVER')
            .map((u) => ({
              id: u.id,
              fullName: `${u.firstName} ${u.lastName}`,
              email: u.email,
              phone: u.phone,
              licenseNumber: u.licenseNumber || 'N/A',
              specialty: u.specialty || 'Standard',
              submittedAt: new Date().toISOString(),
              status: u.driverStatus || 'PENDING',
              documentUrl: u.documentUrl || '#',
            }));
          return sendJson(res, 200, drivers);
        }

        const decisionMatch = url.match(
          /^\/api\/admin\/drivers\/([^/]+)\/status$/
        );
        if (req.method === 'PATCH' && decisionMatch) {
          if (currentUser?.role !== 'ADMIN') {
            return sendJson(res, 403, {
              message: 'Accès réservé aux administrateurs.',
            });
          }
          const targetId = decisionMatch[1];
          const data = await readBody(req);
          const target = Array.from(users.values()).find(
            (u) => u.id === targetId
          );
          if (!target) {
            return sendJson(res, 404, { message: 'Chauffeur introuvable.' });
          }

          target.driverStatus = String(data.status) as DriverStatus;
          if (data.note) target.rejectionReason = String(data.note);
          return sendJson(res, 200, sanitizeUser(target));
        }

        // --- CATALOGUE & CRUD FLOTTE (ADMIN) ---
        if (req.method === 'GET' && url === '/api/vehicles') {
          return sendJson(res, 200, vehiclesStore);
        }

        if (req.method === 'POST' && url === '/api/admin/vehicles') {
          if (currentUser?.role !== 'ADMIN') {
            return sendJson(res, 403, {
              message: 'Accès réservé aux administrateurs.',
            });
          }
          const data = await readBody(req);
          const id = `veh-${crypto.randomUUID().slice(0, 8)}`;
          const slug = `${String(data.name || 'vehicule')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')}-${id.slice(-4)}`;
          const created = { ...data, id, slug };
          vehiclesStore.unshift(created);
          return sendJson(res, 201, created);
        }

        const vehicleIdMatch = url.match(/^\/api\/admin\/vehicles\/([^/]+)$/);
        if (vehicleIdMatch) {
          if (currentUser?.role !== 'ADMIN') {
            return sendJson(res, 403, {
              message: 'Accès réservé aux administrateurs.',
            });
          }
          const idx = vehiclesStore.findIndex(
            (v) => v.id === vehicleIdMatch[1]
          );
          if (idx === -1) {
            return sendJson(res, 404, { message: 'Véhicule introuvable.' });
          }

          if (req.method === 'PATCH') {
            const patch = await readBody(req);
            vehiclesStore[idx] = { ...vehiclesStore[idx], ...patch };
            return sendJson(res, 200, vehiclesStore[idx]);
          }
          if (req.method === 'DELETE') {
            vehiclesStore.splice(idx, 1);
            return sendJson(res, 200, { ok: true });
          }
        }

        // --- RÉSERVATIONS (CLIENT & ADMIN) ---
        if (req.method === 'GET' && url === '/api/bookings') {
          if (!currentUser) {
            return sendJson(res, 401, { message: 'Non authentifié.' });
          }
          const list =
            currentUser.role === 'ADMIN'
              ? bookingsStore
              : bookingsStore.filter((b) => b.clientId === currentUser.id);
          return sendJson(res, 200, list);
        }

        if (req.method === 'POST' && url === '/api/bookings') {
          if (!currentUser) {
            return sendJson(res, 401, { message: 'Connexion requise.' });
          }
          const data = await readBody(req);
          const created = {
            ...data,
            id: `bk-${crypto.randomUUID().slice(0, 8)}`,
            clientId: currentUser.id,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
          };
          bookingsStore.unshift(created);
          return sendJson(res, 201, created);
        }

        const bookingIdMatch = url.match(/^\/api\/admin\/bookings\/([^/]+)$/);
        if (req.method === 'PATCH' && bookingIdMatch) {
          if (currentUser?.role !== 'ADMIN') {
            return sendJson(res, 403, {
              message: 'Accès réservé aux administrateurs.',
            });
          }
          const idx = bookingsStore.findIndex(
            (b) => b.id === bookingIdMatch[1]
          );
          if (idx === -1) {
            return sendJson(res, 404, { message: 'Réservation introuvable.' });
          }
          const patch = await readBody(req);
          bookingsStore[idx] = { ...bookingsStore[idx], ...patch };
          return sendJson(res, 200, bookingsStore[idx]);
        }

        return sendJson(res, 404, {
          message: `Route API non implémentée : ${req.method} ${url}`,
        });
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), localAuthApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
