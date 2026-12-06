import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createTemplate,
  createUser,
  deleteTemplate,
  findUserByEmail,
  findUserById,
  listTemplatesByUser,
  toPublicUser,
  updateTemplate,
} from './src/server/db.ts';
import {
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import type { ProjectType, SheetSettings } from './src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidProjectCategory(value: unknown): value is ProjectType {
  return value === 'raffle' || value === 'bingo';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Auth routes
  app.post('/api/auth/register', async (req, res) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
        res.status(400).json({ error: 'Ingresa un nombre válido (2 a 80 caracteres).' });
        return;
      }
      if (
        typeof email !== 'string' ||
        email.trim().length > 160 ||
        !EMAIL_REGEX.test(email.trim())
      ) {
        res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
        res
          .status(400)
          .json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'Ya existe una cuenta registrada con este correo.' });
        return;
      }

      const passwordHash = hashPassword(password);
      const created = await createUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash,
      });

      const user = toPublicUser(created);
      const token = signAuthToken(user);
      res.status(201).json({ token, user });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === '23505') {
        res.status(409).json({ error: 'Ya existe una cuenta registrada con este correo.' });
        return;
      }
      console.error('Error in POST /api/auth/register:', err);
      res.status(500).json({ error: 'No se pudo completar el registro.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
        res.status(400).json({ error: 'Correo o contraseña inválidos.' });
        return;
      }
      if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
        res.status(400).json({ error: 'Correo o contraseña inválidos.' });
        return;
      }

      const found = await findUserByEmail(email);
      if (!found || !verifyPassword(password, found.passwordHash)) {
        res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
        return;
      }

      const user = toPublicUser(found);
      const token = signAuthToken(user);
      res.json({ token, user });
    } catch (err) {
      console.error('Error in POST /api/auth/login:', err);
      res.status(500).json({ error: 'Error al iniciar sesión.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Sesión inválida.' });
        return;
      }
      const userRecord = await findUserById(req.user.id);
      if (!userRecord) {
        res.status(401).json({ error: 'Usuario no encontrado.' });
        return;
      }
      res.json({ user: toPublicUser(userRecord) });
    } catch (err) {
      console.error('Error in GET /api/auth/me:', err);
      res.status(500).json({ error: 'No se pudo verificar la sesión.' });
    }
  });

  // Saved templates routes (authenticated user scoped)
  app.get('/api/templates', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const templates = await listTemplatesByUser(userId);
      res.json({ templates });
    } catch (err) {
      console.error('Error in GET /api/templates:', err);
      res.status(500).json({ error: 'No se pudieron cargar las plantillas guardadas.' });
    }
  });

  app.post('/api/templates', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const { name, description, category, raffleConfig, bingoConfig, sheetSettings } =
        req.body ?? {};

      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
        res
          .status(400)
          .json({ error: 'El nombre de la plantilla debe tener entre 2 y 100 caracteres.' });
        return;
      }
      if (description !== undefined && (typeof description !== 'string' || description.length > 250)) {
        res.status(400).json({ error: 'La descripción no puede superar los 250 caracteres.' });
        return;
      }
      if (!isValidProjectCategory(category)) {
        res.status(400).json({ error: 'Categoría de plantilla inválida.' });
        return;
      }
      if (!isPlainObject(sheetSettings)) {
        res.status(400).json({ error: 'Configuración de pliego inválida.' });
        return;
      }
      if (category === 'raffle' && !isPlainObject(raffleConfig)) {
        res.status(400).json({ error: 'Configuración de rifa inválida.' });
        return;
      }
      if (category === 'bingo' && !isPlainObject(bingoConfig)) {
        res.status(400).json({ error: 'Configuración de bingo inválida.' });
        return;
      }

      const template = await createTemplate({
        userId,
        name: name.trim(),
        description: typeof description === 'string' ? description.trim() : '',
        category,
        raffleConfig: category === 'raffle' ? (raffleConfig as never) : undefined,
        bingoConfig: category === 'bingo' ? (bingoConfig as never) : undefined,
        sheetSettings: sheetSettings as unknown as SheetSettings,
      });

      res.status(201).json({ template });
    } catch (err) {
      console.error('Error in POST /api/templates:', err);
      res.status(500).json({ error: 'No se pudo guardar la plantilla.' });
    }
  });

  app.put('/api/templates/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const templateId = Number(req.params.id);
      if (!Number.isInteger(templateId) || templateId <= 0) {
        res.status(400).json({ error: 'Identificador de plantilla inválido.' });
        return;
      }

      const { name, description, category, raffleConfig, bingoConfig, sheetSettings } =
        req.body ?? {};
      if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
        res
          .status(400)
          .json({ error: 'El nombre de la plantilla debe tener entre 2 y 100 caracteres.' });
        return;
      }
      if (description !== undefined && (typeof description !== 'string' || description.length > 250)) {
        res.status(400).json({ error: 'La descripción no puede superar los 250 caracteres.' });
        return;
      }
      if (!isValidProjectCategory(category)) {
        res.status(400).json({ error: 'Categoría de plantilla inválida.' });
        return;
      }
      if (!isPlainObject(sheetSettings)) {
        res.status(400).json({ error: 'Configuración de pliego inválida.' });
        return;
      }

      const updated = await updateTemplate({
        id: templateId,
        userId,
        name: name.trim(),
        description: typeof description === 'string' ? description.trim() : '',
        category,
        raffleConfig: category === 'raffle' ? (raffleConfig as never) : undefined,
        bingoConfig: category === 'bingo' ? (bingoConfig as never) : undefined,
        sheetSettings: sheetSettings as unknown as SheetSettings,
      });

      if (!updated) {
        res.status(404).json({ error: 'Plantilla no encontrada.' });
        return;
      }

      res.json({ template: updated });
    } catch (err) {
      console.error('Error in PUT /api/templates/:id:', err);
      res.status(500).json({ error: 'No se pudo actualizar la plantilla.' });
    }
  });

  app.delete('/api/templates/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const templateId = Number(req.params.id);
      if (!Number.isInteger(templateId) || templateId <= 0) {
        res.status(400).json({ error: 'Identificador de plantilla inválido.' });
        return;
      }

      const deleted = await deleteTemplate(templateId, userId);
      if (!deleted) {
        res.status(404).json({ error: 'Plantilla no encontrada.' });
        return;
      }

      res.json({ ok: true });
    } catch (err) {
      console.error('Error in DELETE /api/templates/:id:', err);
      res.status(500).json({ error: 'No se pudo eliminar la plantilla.' });
    }
  });

  // Frontend serving (Vite dev middleware in dev, static dist in production)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
