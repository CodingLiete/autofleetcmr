import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT) || 3000;

const defaultAdminEmail = (process.env.ADMIN_EMAIL || 'admin@autofleet.cm').toLowerCase();
const defaultAdminPassword = process.env.ADMIN_PASSWORD || 'Admin1234!';

// --- PERSISTANCE JSON & DOSSIER UPLOADS ---
function loadDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  let state = { users: [], vehicles: [], bookings: [], notifications: [] };

  if (fs.existsSync(DB_FILE)) {
    try {
      state = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch {
      state = { users: [], vehicles: [], bookings: [], notifications: [] };
    }
  }

  const usersMap = new Map(state.users.map((u) => [u.email, u]));
  if (!usersMap.has(defaultAdminEmail)) {
    usersMap.set(defaultAdminEmail, {
      id: 'usr-admin-1',
      firstName: process.env.ADMIN_FIRST_NAME || 'Admin',
      lastName: process.env.ADMIN_LAST_NAME || 'Système',
      email: defaultAdminEmail,
      phone: '+237600000000',
      password: defaultAdminPassword,
      role: 'ADMIN',
    });
  }

  return {
    users: usersMap,
    vehicles: Array.isArray(state.vehicles) ? state.vehicles : [],
    bookings: Array.isArray(state.bookings) ? state.bookings : [],
    notifications: Array.isArray(state.notifications) ? state.notifications : [],
  };
}

const db = loadDatabase();
const sessions = new Map();

function saveDatabase() {
  fs.writeFileSync(
    DB_FILE,
    JSON.stringify(
      {
        users: Array.from(db.users.values()),
        vehicles: db.vehicles,
        bookings: db.bookings,
        notifications: db.notifications,
      },
      null,
      2
    ),
    'utf8'
  );
}

// --- UTILITAIRES HTTP ---
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function parseCookies(req) {
  const header = req.headers.cookie || '';
  return Object.fromEntries(
    header
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => Boolean(k))
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))])
  );
}

async function readBody(req) {
  const chunks = [];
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
    const fields = {};

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });

    for (const part of parts) {
      const headerEnd = part.indexOf('\r\n\r\n');
      if (headerEnd === -1) continue;
      const headers = part.slice(0, headerEnd);
      const body = part.slice(headerEnd + 4).replace(/\r\n$/, '');
      const nameMatch = headers.match(/name="([^"]+)"/);
      const fileMatch = headers.match(/filename="([^"]+)"/);

      if (nameMatch) {
        const key = nameMatch[1];
        if (fileMatch && fileMatch[1]) {
          const safeOriginal = path
            .basename(fileMatch[1])
            .replace(/[^a-zA-Z0-9._-]/g, '_');
          const storedName = `${Date.now()}-${safeOriginal}`;
          const fileBuffer = Buffer.from(body, 'latin1');
          fs.writeFileSync(path.join(UPLOADS_DIR, storedName), fileBuffer);
          fields[key] = `/uploads/${storedName}`;
        } else {
          fields[key] = Buffer.from(body, 'latin1').toString('utf8');
        }
      }
    }
    return fields;
  }

  return {};
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function sanitizeUser(u) {
  const { password, ...safe } = u;
  void password;
  return safe;
}

function buildSessionCookie(sid, maxAgeSeconds) {
  const isHttps = process.env.NODE_ENV === 'production';
  const parts = [
    `af_session=${sid}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    ...(maxAgeSeconds !== undefined ? [`Max-Age=${maxAgeSeconds}`] : []),
    ...(isHttps ? ['Secure'] : []),
  ];
  return parts.join('; ');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function datesOverlap(startA, endA, startB, endB) {
  const a1 = new Date(startA).getTime();
  const a2 = new Date(endA).getTime();
  const b1 = new Date(startB).getTime();
  const b2 = new Date(endB).getTime();
  if (Number.isNaN(a1) || Number.isNaN(a2) || Number.isNaN(b1) || Number.isNaN(b2)) {
    return false;
  }
  return a1 <= b2 && b1 <= a2;
}

// --- SERVEUR PRINCIPAL ---
const server = http.createServer(async (req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  let url = rawUrl;
  try {
    url = decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('URL invalide');
  }

  // 1. ROUTES API
  if (url.startsWith('/api/')) {
    const cookies = parseCookies(req);
    const sessionEmail = cookies.af_session ? sessions.get(cookies.af_session) : undefined;
    const currentUser = sessionEmail ? db.users.get(sessionEmail) : undefined;

    // --- AUTHENTIFICATION ---
    if (req.method === 'POST' && url === '/api/auth/register') {
      const data = await readBody(req);
      const requestedRole = String(data.role || 'CLIENT');

      if (requestedRole !== 'CLIENT' && requestedRole !== 'DRIVER') {
        return sendJson(res, 403, { message: 'Création de compte administrateur interdite.' });
      }

      const email = String(data.email || '').trim().toLowerCase();
      const password = String(data.password || '');
      const firstName = String(data.firstName || '').trim();
      const lastName = String(data.lastName || '').trim();

      if (!email || !password || !firstName || !lastName) {
        return sendJson(res, 400, { message: 'Champs obligatoires manquants.' });
      }
      if (db.users.has(email)) {
        return sendJson(res, 409, { message: 'Un compte existe déjà avec cette adresse e-mail.' });
      }

      const newUser = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        firstName,
        lastName,
        email,
        phone: String(data.phone || ''),
        password,
        role: requestedRole,
        ...(requestedRole === 'DRIVER'
          ? {
              driverStatus: 'PENDING',
              available: true,
              licenseNumber: String(data.licenseNumber || ''),
              specialty: String(data.specialty || 'Standard'),
              documentUrl: String(data.licenseDocument || '/uploads/'),
            }
          : {}),
      };

      db.users.set(email, newUser);
      saveDatabase();

      const sid = crypto.randomUUID();
      sessions.set(sid, email);
      return sendJson(res, 201, sanitizeUser(newUser), {
        'Set-Cookie': buildSessionCookie(sid),
      });
    }

    if (req.method === 'POST' && url === '/api/auth/login') {
      const data = await readBody(req);
      const email = String(data.email || '').trim().toLowerCase();
      const user = db.users.get(email);

      if (!user || user.password !== String(data.password || '')) {
        return sendJson(res, 401, { message: 'Adresse e-mail ou mot de passe incorrect.' });
      }

      const sid = crypto.randomUUID();
      sessions.set(sid, email);
      return sendJson(res, 200, sanitizeUser(user), {
        'Set-Cookie': buildSessionCookie(sid),
      });
    }

    if (req.method === 'GET' && url === '/api/auth/me') {
      if (!currentUser) return sendJson(res, 401, { message: 'Non authentifié.' });
      return sendJson(res, 200, sanitizeUser(currentUser));
    }

    if (req.method === 'POST' && url === '/api/auth/logout') {
      if (cookies.af_session) sessions.delete(cookies.af_session);
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', 0) });
    }

    // --- CHAUFFEURS DISPONIBLES POUR LES CLIENTS ---
    if (req.method === 'GET' && url === '/api/drivers/available') {
      const approvedDrivers = Array.from(db.users.values())
        .filter((u) => u.role === 'DRIVER' && u.driverStatus === 'APPROVED')
        .map((u) => ({
          id: u.id,
          fullName: `${u.firstName} ${u.lastName}`,
          firstName: u.firstName,
          lastName: u.lastName,
          phone: u.phone || '',
          specialty: u.specialty || 'Standard',
          available: u.available !== false,
        }));
      return sendJson(res, 200, approvedDrivers);
    }

    // --- MODÉRATION CHAUFFEURS (ADMIN) ---
    if (req.method === 'GET' && url === '/api/admin/drivers') {
      if (currentUser?.role !== 'ADMIN') {
        return sendJson(res, 403, { message: 'Accès réservé aux administrateurs.' });
      }
      const drivers = Array.from(db.users.values())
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
          documentUrl: u.documentUrl || '/uploads/',
        }));
      return sendJson(res, 200, drivers);
    }

    const decisionMatch = url.match(/^\/api\/admin\/drivers\/([^/]+)\/status$/);
    if (req.method === 'PATCH' && decisionMatch) {
      if (currentUser?.role !== 'ADMIN') {
        return sendJson(res, 403, { message: 'Accès réservé aux administrateurs.' });
      }
      const data = await readBody(req);
      const target = Array.from(db.users.values()).find((u) => u.id === decisionMatch[1]);
      if (!target) return sendJson(res, 404, { message: 'Chauffeur introuvable.' });

      target.driverStatus = String(data.status);
      if (data.status === 'APPROVED' && target.available === undefined) {
        target.available = true;
      }
      if (data.note) target.rejectionReason = String(data.note);
      saveDatabase();
      return sendJson(res, 200, sanitizeUser(target));
    }

    // --- VÉHICULES ---
    if (req.method === 'GET' && (url === '/api/vehicles' || url === '/api/admin/vehicles')) {
      return sendJson(res, 200, db.vehicles);
    }

    if (req.method === 'POST' && url === '/api/admin/vehicles') {
      if (currentUser?.role !== 'ADMIN') {
        return sendJson(res, 403, { message: 'Accès réservé aux administrateurs.' });
      }
      const data = await readBody(req);
      const id = `veh-${crypto.randomUUID().slice(0, 8)}`;
      const slug = `${String(data.name || 'vehicule')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${id.slice(-4)}`;
      const created = { ...data, id, slug };
      db.vehicles.unshift(created);
      saveDatabase();
      return sendJson(res, 201, created);
    }

    const vehicleIdMatch = url.match(/^\/api\/admin\/vehicles\/([^/]+)$/);
    if (vehicleIdMatch) {
      if (currentUser?.role !== 'ADMIN') {
        return sendJson(res, 403, { message: 'Accès réservé aux administrateurs.' });
      }
      const idx = db.vehicles.findIndex((v) => v.id === vehicleIdMatch[1]);
      if (idx === -1) return sendJson(res, 404, { message: 'Véhicule introuvable.' });

      if (req.method === 'PATCH') {
        const patch = await readBody(req);
        db.vehicles[idx] = { ...db.vehicles[idx], ...patch };
        saveDatabase();
        return sendJson(res, 200, db.vehicles[idx]);
      }
      if (req.method === 'DELETE') {
        db.vehicles.splice(idx, 1);
        saveDatabase();
        return sendJson(res, 200, { ok: true });
      }
    }

    // --- RÉSERVATIONS (CONFIRMATION IMMÉDIATE + NOTIFICATION CHAUFFEUR) ---
    if (req.method === 'GET' && (url === '/api/bookings' || url === '/api/admin/bookings')) {
      if (!currentUser) return sendJson(res, 401, { message: 'Non authentifié.' });
      if (currentUser.role === 'ADMIN') {
        return sendJson(res, 200, db.bookings);
      }
      if (currentUser.role === 'DRIVER') {
        return sendJson(
          res,
          200,
          db.bookings.filter((b) => b.assignedDriverId === currentUser.id)
        );
      }
      return sendJson(
        res,
        200,
        db.bookings.filter((b) => b.clientId === currentUser.id)
      );
    }

    if (req.method === 'POST' && url === '/api/bookings') {
      if (!currentUser) return sendJson(res, 401, { message: 'Connexion requise.' });
      if (currentUser.role !== 'CLIENT') {
        return sendJson(res, 403, {
          message: 'Seul un compte client peut effectuer une réservation.',
        });
      }

      const data = await readBody(req);
      const vehicleId = String(data.vehicleId || '');
      const startDate = String(data.startDate || '');
      const endDate = String(data.endDate || '');
      const withDriver = Boolean(data.withDriver);
      const pickupLocation = String(data.pickupLocation || 'Agence Centrale Yaoundé').trim();
      const clientMessage = String(data.clientMessage || '').trim();

      if (!vehicleId || !startDate || !endDate) {
        return sendJson(res, 400, {
          message: 'Veuillez renseigner le véhicule et les dates de location.',
        });
      }

      if (new Date(endDate).getTime() < new Date(startDate).getTime()) {
        return sendJson(res, 400, {
          message: 'La date de restitution doit être postérieure ou égale à la prise en charge.',
        });
      }

      // Vérifie que le véhicule n'est pas déjà réservé sur ces dates
      const conflictingBooking = db.bookings.find(
        (b) =>
          b.vehicleId === vehicleId &&
          b.status !== 'CANCELLED' &&
          b.status !== 'COMPLETED' &&
          datesOverlap(startDate, endDate, b.startDate, b.endDate)
      );

      if (conflictingBooking) {
        return sendJson(res, 409, {
          message:
            'Ce véhicule est déjà réservé sur tout ou partie de ces dates. Choisissez un autre créneau.',
        });
      }

      const storedVehicle = db.vehicles.find((v) => v.id === vehicleId);
      const vehicleName = String(data.vehicleName || storedVehicle?.name || 'Véhicule AutoFleet');
      const vehicleImage = String(data.vehicleImage || storedVehicle?.imageUrl || '');

      let assignedDriverId = null;
      let assignedDriverName = null;
      let assignedDriverPhone = null;

      if (withDriver) {
        const approvedDrivers = Array.from(db.users.values()).filter(
          (u) => u.role === 'DRIVER' && u.driverStatus === 'APPROVED'
        );

        let chosenDriver = null;
        if (data.assignedDriverId) {
          chosenDriver = approvedDrivers.find((d) => d.id === String(data.assignedDriverId));
          if (!chosenDriver) {
            return sendJson(res, 400, {
              message: 'Le chauffeur sélectionné n’est plus disponible ou non validé.',
            });
          }
        } else if (approvedDrivers.length > 0) {
          // Attribution automatique si le client laisse le choix libre
          chosenDriver =
            approvedDrivers.find((d) => d.available !== false) || approvedDrivers[0];
        }

        if (chosenDriver) {
          assignedDriverId = chosenDriver.id;
          assignedDriverName = `${chosenDriver.firstName} ${chosenDriver.lastName}`;
          assignedDriverPhone = chosenDriver.phone || '';
        }
      }

      const clientFullName = `${currentUser.firstName} ${currentUser.lastName}`;
      const bookingId = `bk-${crypto.randomUUID().slice(0, 8)}`;

      // Confirmation immédiate (pas d'attente de validation admin)
      const created = {
        id: bookingId,
        clientId: currentUser.id,
        clientName: clientFullName,
        clientPhone: currentUser.phone || '',
        vehicleId,
        vehicleName,
        vehicleImage,
        startDate,
        endDate,
        withDriver,
        pickupLocation,
        totalAmount: Number(data.totalAmount) || 0,
        status: 'CONFIRMED',
        assignedDriverId,
        assignedDriverName,
        assignedDriverPhone,
        clientMessage,
        createdAt: new Date().toISOString(),
      };

      db.bookings.unshift(created);

      // Envoi automatique d'une notification / message au chauffeur choisi
      let driverNotification = null;
      if (assignedDriverId) {
        const messageBody = clientMessage
          ? `Nouvelle course confirmée (${vehicleName}) du ${startDate} au ${endDate} — Prise en charge : ${pickupLocation}. Message du client (${clientFullName}) : « ${clientMessage} »`
          : `Nouvelle course confirmée (${vehicleName}) du ${startDate} au ${endDate} — Prise en charge : ${pickupLocation} pour ${clientFullName} (${currentUser.phone || 'Téléphone non renseigné'}).`;

        driverNotification = {
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          recipientId: assignedDriverId,
          bookingId,
          senderName: clientFullName,
          senderPhone: currentUser.phone || '',
          title: `Nouvelle mission : ${vehicleName}`,
          message: messageBody,
          read: false,
          createdAt: new Date().toISOString(),
        };
        db.notifications.unshift(driverNotification);
      }

      saveDatabase();
      return sendJson(res, 201, {
        ...created,
        notificationSent: Boolean(driverNotification),
      });
    }

    const bookingIdMatch = url.match(/^\/api\/admin\/bookings\/([^/]+)$/);
    if (req.method === 'PATCH' && bookingIdMatch) {
      if (currentUser?.role !== 'ADMIN') {
        return sendJson(res, 403, { message: 'Accès réservé aux administrateurs.' });
      }
      const idx = db.bookings.findIndex((b) => b.id === bookingIdMatch[1]);
      if (idx === -1) return sendJson(res, 404, { message: 'Réservation introuvable.' });
      const patch = await readBody(req);
      db.bookings[idx] = { ...db.bookings[idx], ...patch };
      saveDatabase();
      return sendJson(res, 200, db.bookings[idx]);
    }

    // --- ESPACE CHAUFFEUR : MISSIONS, DISPONIBILITÉ & MESSAGES ---
    if (req.method === 'GET' && url === '/api/driver/missions') {
      if (!currentUser || currentUser.role !== 'DRIVER') {
        return sendJson(res, 403, { message: 'Accès réservé aux chauffeurs.' });
      }
      const myMissions = db.bookings
        .filter((b) => b.assignedDriverId === currentUser.id)
        .map((b) => ({
          id: b.id,
          bookingId: b.id,
          vehicleName: b.vehicleName || 'Véhicule AutoFleet',
          clientName: b.clientName || 'Client AutoFleet',
          clientPhone: b.clientPhone || '',
          pickupLocation: b.pickupLocation || 'Agence Centrale Yaoundé',
          startDate: b.startDate,
          endDate: b.endDate,
          status: b.status === 'CONFIRMED' ? 'SCHEDULED' : b.status,
          clientMessage: b.clientMessage || '',
        }));
      return sendJson(res, 200, myMissions);
    }

    if (req.method === 'GET' && url === '/api/driver/notifications') {
      if (!currentUser || currentUser.role !== 'DRIVER') {
        return sendJson(res, 403, { message: 'Accès réservé aux chauffeurs.' });
      }
      const list = db.notifications.filter((n) => n.recipientId === currentUser.id);
      return sendJson(res, 200, list);
    }

    if (req.method === 'PATCH' && url === '/api/driver/notifications/read') {
      if (!currentUser || currentUser.role !== 'DRIVER') {
        return sendJson(res, 403, { message: 'Accès réservé aux chauffeurs.' });
      }
      db.notifications.forEach((n) => {
        if (n.recipientId === currentUser.id) n.read = true;
      });
      saveDatabase();
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'PATCH' && url === '/api/driver/availability') {
      if (!currentUser || currentUser.role !== 'DRIVER') {
        return sendJson(res, 403, { message: 'Accès réservé aux chauffeurs.' });
      }
      const data = await readBody(req);
      currentUser.available = Boolean(data.available);
      saveDatabase();
      return sendJson(res, 200, sanitizeUser(currentUser));
    }

    const driverMissionMatch = url.match(/^\/api\/driver\/missions\/([^/]+)$/);
    if (req.method === 'PATCH' && driverMissionMatch) {
      if (!currentUser || currentUser.role !== 'DRIVER') {
        return sendJson(res, 403, { message: 'Accès réservé aux chauffeurs.' });
      }
      const data = await readBody(req);
      const idx = db.bookings.findIndex(
        (b) => b.id === driverMissionMatch[1] && b.assignedDriverId === currentUser.id
      );
      if (idx === -1) return sendJson(res, 404, { message: 'Mission introuvable.' });
      db.bookings[idx].status = String(data.status);
      saveDatabase();
      return sendJson(res, 200, db.bookings[idx]);
    }

    return sendJson(res, 404, { message: `Route API inconnue : ${req.method} ${url}` });
  }

  // 2. FICHIERS UPLOADÉS (/uploads et /uploads/<fichier>)
  if (url === '/uploads' || url === '/uploads/' || url.startsWith('/uploads/')) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });

    if (url === '/uploads' || url === '/uploads/') {
      const files = fs.readdirSync(UPLOADS_DIR).filter((f) => !f.startsWith('.'));
      const itemsHtml =
        files.length === 0
          ? '<p style="color:#71717A;">Aucun document téléversé pour le moment.</p>'
          : `<ul style="padding-left:18px;line-height:1.9;">${files
              .map((file) => {
                const stats = fs.statSync(path.join(UPLOADS_DIR, file));
                const sizeKb = Math.max(1, Math.round(stats.size / 1024));
                return `<li><a href="/uploads/${encodeURIComponent(file)}" style="color:#0F4C81;font-weight:500;">${escapeHtml(file)}</a> <span style="color:#71717A;">(${sizeKb} Ko)</span></li>`;
              })
              .join('')}</ul>`;

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(`<!doctype html>
<html lang="fr">
<head><meta charset="utf-8"><title>AutoFleet · Documents /uploads</title></head>
<body style="font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;color:#09090B;">
  <h1 style="font-size:18px;margin-bottom:6px;">Répertoire /uploads</h1>
  <p style="font-size:13px;color:#52525B;margin-top:0;">Pièces justificatives et fichiers enregistrés sur le serveur.</p>
  <hr style="border:none;border-top:1px solid #E4E4E7;margin:16px 0;">
  ${itemsHtml}
</body>
</html>`);
    }

    const relativeUpload = url.slice('/uploads/'.length);
    const safeUploadPath = path.normalize(relativeUpload).replace(/^(\.\.[/\\])+/, '');
    const uploadFilePath = path.join(UPLOADS_DIR, safeUploadPath);

    if (!uploadFilePath.startsWith(UPLOADS_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Accès interdit');
    }

    if (!fs.existsSync(uploadFilePath) || fs.statSync(uploadFilePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Fichier introuvable dans /uploads');
    }

    const ext = path.extname(uploadFilePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    return fs.createReadStream(uploadFilePath).pipe(res);
  }

  // 3. FICHIERS STATIQUES DU BUILD VITE + FALLBACK SPA
  const safePath = path.normalize(url).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Build manquant : exécutez "npm run build" avant de démarrer le serveur.');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    ...(ext !== '.html' ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {}),
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`AutoFleet en ligne sur http://0.0.0.0:${PORT}`);
});
