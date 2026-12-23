const express = require('express');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const PUBLIC_DIR = path.join(__dirname, 'public');
const SERVICIOS_PATH = path.join(__dirname, 'data', 'servicios.json');
const TURNOS_PATH = path.join(__dirname, 'data', 'turnos.json');

const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;
function fechaEsValida(fecha) {
  if (!FECHA_REGEX.test(fecha)) return false;

  const [anio, mes, dia] = fecha.split('-').map(Number);
  const fechaCalendario = new Date(anio, mes - 1, dia);

  return (
    fechaCalendario.getFullYear() === anio &&
    fechaCalendario.getMonth() === mes - 1 &&
    fechaCalendario.getDate() === dia
  );
}
const HORA_REGEX = /^(\d{2}):(\d{2})$/;

// 1. Middlewares
app.use(express.json());
app.use(express.static(PUBLIC_DIR));

// 2. Funciones auxiliares para leer/escribir JSON
async function leerJSON(filePath, fallback = []) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

async function escribirJSON(filePath, data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function fechaHoyLocalISO() {
  const hoy = new Date();
  const y = hoy.getFullYear();
  const m = String(hoy.getMonth() + 1).padStart(2, '0');
  const d = String(hoy.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function horaEnRangoPermitido(hora) {
  const match = HORA_REGEX.exec(hora);
  if (!match) return false;

  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return false;

  const minutos = h * 60 + m;
  const enAM = minutos >= 9 * 60 && minutos <= 12 * 60 + 30; // 09:00 - 12:30
  const enPM = minutos >= 12 * 60 && minutos <= 20 * 60;      // 12:00 - 20:00
  return enAM || enPM;
}

// 3. Validación de datos en el servidor
function validarTurno(body, servicios) {
  const errores = [];
  const servicio = typeof body.servicio === 'string' ? body.servicio.trim() : '';
  const cliente = typeof body.cliente === 'string' ? body.cliente.trim() : '';
  const dia = typeof body.dia === 'string' ? body.dia.trim() : '';
  const hora = typeof body.hora === 'string' ? body.hora.trim() : '';

  const nombresServicios = servicios.map(s => s.nombre);
  if (!servicio || !nombresServicios.includes(servicio)) {
    errores.push('Servicio inválido o no registrado.');
  }
  if (!cliente) {
    errores.push('El nombre de quien agenda es obligatorio.');
  }
  if (!fechaEsValida(dia) || dia < fechaHoyLocalISO()) {
  errores.push('La fecha debe ser válida, tener formato YYYY-MM-DD y ser igual o posterior a hoy.');
}
  if (!horaEnRangoPermitido(hora)) {
    errores.push('Hora fuera del rango permitido (AM 09:00-12:30 / PM 12:00-20:00).');
  }

  return { errores, valor: { servicio, cliente, dia, hora } };
}

// 4. Rutas de la API REST

// GET /api/servicios -> Catálogo de servicios
app.get('/api/servicios', async (req, res, next) => {
  try {
    const servicios = await leerJSON(SERVICIOS_PATH, []);
    res.status(200).json(servicios);
  } catch (err) {
    next(err);
  }
});

// GET /api/turnos -> Todos los turnos (o filtrados con ?dia=YYYY-MM-DD)
app.get('/api/turnos', async (req, res, next) => {
  try {
    const turnos = await leerJSON(TURNOS_PATH, []);
    const { dia } = req.query;
    const resultado = dia ? turnos.filter(t => t.dia === dia) : turnos;
    res.status(200).json(resultado);
  } catch (err) {
    next(err);
  }
});

// GET /api/turnos/:id -> Un turno específico
app.get('/api/turnos/:id', async (req, res, next) => {
  try {
    const turnos = await leerJSON(TURNOS_PATH, []);
    const turno = turnos.find(t => t.id === req.params.id);
    if (!turno) {
      return res.status(404).json({ error: 'Turno no encontrado.' });
    }
    res.status(200).json(turno);
  } catch (err) {
    next(err);
  }
});

// POST /api/turnos -> Registrar un nuevo turno (201 Created)
app.post('/api/turnos', async (req, res, next) => {
  try {
    const [servicios, turnos] = await Promise.all([
      leerJSON(SERVICIOS_PATH, []),
      leerJSON(TURNOS_PATH, [])
    ]);

    const { errores, valor } = validarTurno(req.body || {}, servicios);
    if (errores.length > 0) {
      return res.status(400).json({ error: errores.join(' '), detalles: errores });
    }

    const ocupado = turnos.some(t => t.dia === valor.dia && t.hora === valor.hora);
    if (ocupado) {
      return res.status(400).json({ error: 'Ese turno ya está reservado para ese día y hora.' });
    }

    const nuevoTurno = {
      id: crypto.randomUUID(),
      fecha_registro: new Date().toISOString(),
      ...valor
    };

    turnos.push(nuevoTurno);
    await escribirJSON(TURNOS_PATH, turnos);
    res.status(201).json(nuevoTurno);
  } catch (err) {
    next(err);
  }
});

// PUT /api/turnos/:id -> Editar un turno existente
app.put('/api/turnos/:id', async (req, res, next) => {
  try {
    const [servicios, turnos] = await Promise.all([
      leerJSON(SERVICIOS_PATH, []),
      leerJSON(TURNOS_PATH, [])
    ]);

    const idx = turnos.findIndex(t => t.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Turno no encontrado.' });
    }

    const actual = turnos[idx];
    const candidato = {
      servicio: req.body?.servicio ?? actual.servicio,
      cliente: req.body?.cliente ?? actual.cliente,
      dia: req.body?.dia ?? actual.dia,
      hora: req.body?.hora ?? actual.hora
    };

    const { errores, valor } = validarTurno(candidato, servicios);
    if (errores.length > 0) {
      return res.status(400).json({ error: errores.join(' '), detalles: errores });
    }

    const choque = turnos.some((t, i) => i !== idx && t.dia === valor.dia && t.hora === valor.hora);
    if (choque) {
      return res.status(400).json({ error: 'Ya existe otro turno en ese día y hora.' });
    }

    const actualizado = {
      ...actual,
      ...valor,
      fecha_actualizacion: new Date().toISOString()
    };

    turnos[idx] = actualizado;
    await escribirJSON(TURNOS_PATH, turnos);
    res.status(200).json(actualizado);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/turnos -> Eliminar todos los turnos (cierre de jornada)
app.delete('/api/turnos', async (req, res, next) => {
  try {
    const turnos = await leerJSON(TURNOS_PATH, []);
    const cantidad = turnos.length;
    await escribirJSON(TURNOS_PATH, []);
    res.status(200).json({ mensaje: 'Todos los turnos fueron eliminados.', eliminados: cantidad });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/turnos/:id -> Eliminar un turno
app.delete('/api/turnos/:id', async (req, res, next) => {
  try {
    const turnos = await leerJSON(TURNOS_PATH, []);
    const idx = turnos.findIndex(t => t.id === req.params.id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Turno no encontrado.' });
    }

    const [eliminado] = turnos.splice(idx, 1);
    await escribirJSON(TURNOS_PATH, turnos);
    res.status(200).json({ mensaje: 'Turno eliminado.', turno: eliminado });
  } catch (err) {
    next(err);
  }
});

// Ruta raíz -> Peluqueria.html
app.get('/', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'Peluqueria.html'));
});

// Manejo centralizado de errores
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
  console.log(`Mr.Barber API corriendo en http://localhost:${PORT}`);
});