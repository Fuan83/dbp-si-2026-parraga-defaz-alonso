const API_SERVICIOS = '/api/servicios';
const API_TURNOS = '/api/turnos';

const estado = {
    servicio: null,
    cliente: '',
    dia: '',
    hora24: null,
    editandoId: null
};

const reloj = {
    hora12: 9,
    minuto: 0,
    periodo: 'AM'
};

const elServicios = document.getElementById('servicios');
const elCliente = document.getElementById('nombre-cliente');
const elFecha = document.getElementById('fecha-reserva');
const elBotonReloj = document.getElementById('boton-seleccionar-hora');
const elPopoverReloj = document.getElementById('popover-reloj');
const elNumerosReloj = document.getElementById('numeros-reloj');
const elManecillaHora = document.getElementById('manecilla-hora');
const elManecillaMinuto = document.getElementById('manecilla-minuto');
const elInputMinutos = document.getElementById('input-minutos');
const elRelojDigital = document.getElementById('reloj-digital');
const elAvisoReloj = document.getElementById('aviso-reloj');
const elAplicarHora = document.getElementById('aplicar-hora-reloj');
const elHoraTexto = document.getElementById('hora-seleccionada-texto');
const elForm = document.getElementById('formulario-reserva');
const elResumenServicio = document.getElementById('resumen-servicio');
const elResumenFechaHora = document.getElementById('resumen-fechahora');
const elBotonConfirmar = document.getElementById('boton-confirmar');
const elListaTurnos = document.getElementById('lista-turnos');
const elMensaje = document.getElementById('mensaje-estado');
const elBotonRecargar = document.getElementById('boton-recargar-turnos');
const elBotonBorrarTodos = document.getElementById('boton-borrar-todos');

let turnosCache = [];

function mostrarMensaje(texto, tipo = 'info') {
    if (!elMensaje) return;
    elMensaje.textContent = texto;
    elMensaje.dataset.tipo = tipo;
}

function fechaHoyLocalISO() {
    const hoy = new Date();
    const y = hoy.getFullYear();
    const m = String(hoy.getMonth() + 1).padStart(2, '0');
    const d = String(hoy.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function aMinutosDesdeMedianoche(hora12, minuto, periodo) {
    let h = hora12 % 12;
    if (periodo === 'PM') h += 12;
    return h * 60 + minuto;
}

function esHoraPermitida(hora12, minuto, periodo) {
    const total = aMinutosDesdeMedianoche(hora12, minuto, periodo);
    if (periodo === 'AM') {
        return total >= 9 * 60 && total <= 12 * 60 + 30;
    }
    return total >= 12 * 60 && total <= 20 * 60;
}

function formatear24(hora12, minuto, periodo) {
    let h = hora12 % 12;
    if (periodo === 'PM') h += 12;
    return `${String(h).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
}

function parsear24(hora24) {
    if (!hora24 || !/^\d{2}:\d{2}$/.test(hora24)) return null;
    const [h, m] = hora24.split(':').map(Number);
    const periodo = h >= 12 ? 'PM' : 'AM';
    const hora12 = h % 12 === 0 ? 12 : h % 12;
    return { hora12, minuto: m, periodo };
}

function actualizarManecillas() {
    const anguloHora = ((reloj.hora12 % 12) + reloj.minuto / 60) * 30;
    const anguloMinuto = reloj.minuto * 6;
    if (elManecillaHora) elManecillaHora.style.transform = `rotate(${anguloHora}deg)`;
    if (elManecillaMinuto) elManecillaMinuto.style.transform = `rotate(${anguloMinuto}deg)`;
    if (elRelojDigital) {
        elRelojDigital.textContent =
            `${String(reloj.hora12).padStart(2, '0')}:${String(reloj.minuto).padStart(2, '0')} ${reloj.periodo}`;
    }

    const candidato24 = formatear24(reloj.hora12, reloj.minuto, reloj.periodo);
    const ocupado = turnosCache.some(
        t => t.dia === estado.dia && t.id !== estado.editandoId && t.hora === candidato24
    );
    const valido = esHoraPermitida(reloj.hora12, reloj.minuto, reloj.periodo);

    if (elAvisoReloj) {
        if (!valido) {
            elAvisoReloj.textContent =
                reloj.periodo === 'AM'
                    ? 'En AM solo se permite de 09:00 a 12:30.'
                    : 'En PM solo se permite de 12:00 a 08:00.';
            elAvisoReloj.classList.add('error');
        } else if (ocupado) {
            elAvisoReloj.textContent = 'Esa hora ya está ocupada en el día seleccionado.';
            elAvisoReloj.classList.add('error');
        } else {
            elAvisoReloj.textContent = 'AM: 09:00 a 12:30 · PM: 12:00 a 08:00';
            elAvisoReloj.classList.remove('error');
        }
    }
}

function refrescarDialActivo() {
    elNumerosReloj?.querySelectorAll('.numero-hora').forEach(btn => {
        const h = Number(btn.dataset.hora);
        btn.classList.toggle('activo', h === reloj.hora12);
    });
    document.querySelectorAll('.boton-periodo').forEach(btn => {
        btn.classList.toggle('activo', btn.dataset.periodo === reloj.periodo);
    });
}

function ajustarTopesPorHoraYPeriodo() {
    if (reloj.periodo === 'AM' && reloj.hora12 === 12 && reloj.minuto > 30) {
        reloj.minuto = 30;
        if (elInputMinutos) elInputMinutos.value = '30';
    }
    if (reloj.periodo === 'PM' && reloj.hora12 === 8 && reloj.minuto > 0) {
        reloj.minuto = 0;
        if (elInputMinutos) elInputMinutos.value = '00';
    }
}

function construirDialReloj() {
    if (!elNumerosReloj) return;
    elNumerosReloj.innerHTML = '';
    const radio = 86;
    const centro = 110;

    for (let h = 1; h <= 12; h++) {
        const anguloRad = ((h * 30 - 90) * Math.PI) / 180;
        const x = centro + radio * Math.cos(anguloRad);
        const y = centro + radio * Math.sin(anguloRad);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'numero-hora';
        btn.textContent = String(h);
        btn.dataset.hora = String(h);
        btn.style.left = `${x}px`;
        btn.style.top = `${y}px`;

        btn.addEventListener('click', () => {
            reloj.hora12 = h;
            ajustarTopesPorHoraYPeriodo();
            refrescarDialActivo();
            actualizarManecillas();
        });

        elNumerosReloj.appendChild(btn);
    }

    refrescarDialActivo();
    actualizarManecillas();
}

function actualizarResumen() {
    const clienteTxt = (elCliente?.value || estado.cliente || '').trim();
    if (elResumenServicio) {
        const base = estado.servicio || 'Selecciona un servicio';
        elResumenServicio.textContent = clienteTxt ? `${base} · ${clienteTxt}` : base;
    }
    if (elHoraTexto) {
        elHoraTexto.textContent = estado.hora24 ? `Hora: ${estado.hora24}` : 'Sin hora elegida';
    }
    if (elResumenFechaHora) {
        elResumenFechaHora.textContent =
            estado.dia && estado.hora24 ? `${estado.dia} · ${estado.hora24}` : '-';
    }
    if (elBotonConfirmar) {
        elBotonConfirmar.textContent = estado.editandoId ? 'Guardar cambios' : 'Confirmar turno';
    }
}

async function leerRespuestaJSON(res) {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
    }
    return data;
}

async function cargarServicios() {
    if (!elServicios) return;
    const res = await fetch(API_SERVICIOS);
    const servicios = await leerRespuestaJSON(res);

    elServicios.innerHTML = servicios.map(s => `
        <button type="button" class="boton-opcion" data-value="${s.nombre}">
            ${s.nombre} <span>${s.duracionMin} min</span>
        </button>
    `).join('');

    elServicios.querySelectorAll('.boton-opcion').forEach(btn => {
        btn.addEventListener('click', () => {
            estado.servicio = btn.dataset.value;
            elServicios.querySelectorAll('.boton-opcion').forEach(b => b.classList.remove('activo'));
            btn.classList.add('activo');
            actualizarResumen();
        });
    });
}

function renderizarTurnos(turnos) {
    if (elBotonBorrarTodos) {
        elBotonBorrarTodos.disabled = turnos.length === 0;
    }

    if (!elListaTurnos) return;
    if (!turnos.length) {
        elListaTurnos.innerHTML = '<li>No hay turnos registrados.</li>';
        return;
    }

    elListaTurnos.innerHTML = turnos.map(t => `
        <li class="item-turno">
            <div>
                <strong>${t.servicio}</strong> · ${t.cliente || 'Cliente'}
                <div>${t.dia} · ${t.hora}</div>
            </div>
            <div class="acciones-turno">
                <button type="button" class="boton-mini" data-accion="editar" data-id="${t.id}">Editar</button>
                <button type="button" class="boton-mini" data-accion="eliminar" data-id="${t.id}">Eliminar</button>
            </div>
        </li>
    `).join('');
}

async function cargarTurnos() {
    const res = await fetch(API_TURNOS);
    const turnos = await leerRespuestaJSON(res);
    turnosCache = turnos;
    renderizarTurnos(turnos);
    actualizarManecillas();
}

function limpiarFormulario() {
    estado.servicio = null;
    estado.cliente = '';
    estado.hora24 = null;
    estado.editandoId = null;
    if (elCliente) elCliente.value = '';
    if (elInputMinutos) elInputMinutos.value = '00';
    reloj.hora12 = 9;
    reloj.minuto = 0;
    reloj.periodo = 'AM';
    refrescarDialActivo();
    actualizarManecillas();
    elServicios?.querySelectorAll('.boton-opcion').forEach(b => b.classList.remove('activo'));
    actualizarResumen();
}

async function manejarSubmit(e) {
    e.preventDefault();
    const cliente = (elCliente?.value || '').trim();
    estado.cliente = cliente;

    if (!cliente) {
        mostrarMensaje('Ingresa el nombre de quien agenda.', 'error');
        return;
    }
    if (!estado.servicio || !estado.dia || !estado.hora24) {
        mostrarMensaje('Selecciona servicio, día y hora antes de confirmar.', 'error');
        return;
    }

    const payload = {
        cliente,
        servicio: estado.servicio,
        dia: estado.dia,
        hora: estado.hora24
    };

    try {
        const url = estado.editandoId ? `${API_TURNOS}/${encodeURIComponent(estado.editandoId)}` : API_TURNOS;
        const method = estado.editandoId ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        await leerRespuestaJSON(res);

        mostrarMensaje(
            estado.editandoId ? 'Turno actualizado en el servidor.' : 'Turno registrado correctamente.',
            'exito'
        );
        limpiarFormulario();
        await cargarTurnos();
    } catch (err) {
        mostrarMensaje(err.message, 'error');
    }
}

async function manejarAccionLista(e) {
    const btn = e.target.closest('button[data-accion]');
    if (!btn) return;

    const { accion, id } = btn.dataset;
    try {
        if (accion === 'eliminar') {
            if (!confirm('¿Eliminar este turno?')) return;
            const res = await fetch(`${API_TURNOS}/${encodeURIComponent(id)}`, { method: 'DELETE' });
            await leerRespuestaJSON(res);
            if (estado.editandoId === id) limpiarFormulario();
            mostrarMensaje('Turno eliminado.', 'exito');
            await cargarTurnos();
            return;
        }

        if (accion === 'editar') {
            const res = await fetch(`${API_TURNOS}/${encodeURIComponent(id)}`);
            const turno = await leerRespuestaJSON(res);

            estado.editandoId = turno.id;
            estado.servicio = turno.servicio;
            estado.cliente = turno.cliente || '';
            estado.dia = turno.dia;
            estado.hora24 = turno.hora;

            if (elCliente) elCliente.value = estado.cliente;
            if (elFecha) elFecha.value = turno.dia;
            elServicios?.querySelectorAll('.boton-opcion').forEach(b => {
                b.classList.toggle('activo', b.dataset.value === turno.servicio);
            });

            const parsed = parsear24(turno.hora);
            if (parsed) {
                reloj.hora12 = parsed.hora12;
                reloj.minuto = parsed.minuto;
                reloj.periodo = parsed.periodo;
                if (elInputMinutos) elInputMinutos.value = String(parsed.minuto).padStart(2, '0');
                refrescarDialActivo();
                actualizarManecillas();
            }

            actualizarResumen();
            await cargarTurnos();
            mostrarMensaje('Editando turno: ajusta los campos y pulsa "Guardar cambios".', 'info');
        }
    } catch (err) {
        mostrarMensaje(err.message, 'error');
    }
}

async function manejarBorrarTodos() {
    if (!turnosCache.length) {
        mostrarMensaje('No hay turnos para eliminar.', 'info');
        return;
    }

    const total = turnosCache.length;
    const ok = confirm(`¿Eliminar TODOS los turnos (${total})? Esta acción no se puede deshacer.`);
    if (!ok) return;

    try {
        const res = await fetch(API_TURNOS, { method: 'DELETE' });
        const data = await leerRespuestaJSON(res);
        limpiarFormulario();
        mostrarMensaje(`Se eliminaron ${data.eliminados ?? total} turnos.`, 'exito');
        await cargarTurnos();
    } catch (err) {
        mostrarMensaje(err.message, 'error');
    }
}

function configurarScrollReserva() {
    const irAReserva = () => {
        elForm?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        elCliente?.focus();
    };
    document.getElementById('boton-reservar-header')?.addEventListener('click', irAReserva);
    document.querySelector('.botones-accion .boton-oscuro')?.addEventListener('click', irAReserva);
}

function leerMinutosInput() {
    if (!elInputMinutos) return;
    const raw = String(elInputMinutos.value ?? '').replace(/\D/g, '');
    if (raw === '') {
        reloj.minuto = 0;
        actualizarManecillas();
        return;
    }
    reloj.minuto = Math.min(59, Math.max(0, Number(raw)));
    actualizarManecillas();
}

async function init() {
    construirDialReloj();
    configurarScrollReserva();

    elBotonReloj?.addEventListener('click', () => {
        if (!elPopoverReloj) return;
        elPopoverReloj.hidden = !elPopoverReloj.hidden;
        actualizarManecillas();
    });

    document.querySelectorAll('.boton-periodo').forEach(btn => {
        btn.addEventListener('click', () => {
            reloj.periodo = btn.dataset.periodo;
            ajustarTopesPorHoraYPeriodo();
            refrescarDialActivo();
            actualizarManecillas();
        });
    });

    elInputMinutos?.addEventListener('input', leerMinutosInput);
    elInputMinutos?.addEventListener('blur', () => {
        if (!elInputMinutos) return;
        leerMinutosInput();
        elInputMinutos.value = String(reloj.minuto).padStart(2, '0');
    });

    elAplicarHora?.addEventListener('click', () => {
        leerMinutosInput();
        if (!esHoraPermitida(reloj.hora12, reloj.minuto, reloj.periodo)) {
            mostrarMensaje('Hora fuera del rango permitido (AM 09:00-12:30 / PM 12:00-20:00).', 'error');
            return;
        }
        estado.hora24 = formatear24(reloj.hora12, reloj.minuto, reloj.periodo);
        actualizarResumen();
        if (elPopoverReloj) elPopoverReloj.hidden = true;
    });

    elCliente?.addEventListener('input', actualizarResumen);

    if (elFecha) {
        const hoy = fechaHoyLocalISO();
        elFecha.min = hoy;
        elFecha.value = hoy;
        estado.dia = hoy;
        elFecha.addEventListener('change', async () => {
            estado.dia = elFecha.value;
            actualizarResumen();
            await cargarTurnos();
        });
    }

    actualizarResumen();
    elForm?.addEventListener('submit', manejarSubmit);
    elListaTurnos?.addEventListener('click', manejarAccionLista);
    elBotonRecargar?.addEventListener('click', () => {
        cargarTurnos().catch(err => mostrarMensaje(err.message, 'error'));
    });
    elBotonBorrarTodos?.addEventListener('click', manejarBorrarTodos);

    try {
        await cargarServicios();
        await cargarTurnos();
    } catch (err) {
        mostrarMensaje(`No se pudo conectar con la API: ${err.message}`, 'error');
    }
}

init();