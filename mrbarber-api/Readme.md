"# Proyecto DBP SI 2026" 

API-REST

Mr.Barber es una plataforma web de gestión de citas y turnos para una barbería. Su objetivo es facilitar la administración de los servicios y reservas de los clientes mediante una API REST que permite registrar, consultar, actualizar y eliminar turnos.

Para ejecutar el proyecto localmente se deben seguir los siguientes pasos:

1. Abrir la terminal de Visual Studio Code.
2. Ingresar a la carpeta del backend:

```bash
cd mrbarber-api
```

3. Instalar las dependencias:

```bash
npm install
```

4. Iniciar el servidor:

```bash
node server.js
```

5. Abrir el navegador y acceder a:

http://localhost:3000

Endpoints de la API REST

| Método | Endpoint        | Código de respuesta                     | Descripción                                                               |
|--------|-----------------|-----------------------------------------|---------------------------------------------------------------------------|
| GET    | /api/servicios  | 200 OK                                  | Obtiene el catálogo de servicios de peluquería y barbería.                |
| GET    | /api/turnos     | 200 OK                                  | Lista todos los turnos registrados en la base de datos local.             |
| GET    | /api/turnos/:id | 200 OK / 404 Not Found                  | Obtiene el detalle específico de un turno por su identificador.           |
| POST   | /api/turnos     | 201 Created / 400 Bad Request           | Registra una nueva reserva validando estructura y disponibilidad horaria. |
| PUT    | /api/turnos/:id | 200 OK / 400 Bad Request / 404 Not Found | Actualiza la información de un turno existente.                          |
| DELETE | /api/turnos/:id | 200 OK / 404 Not Found                   | Cancela y remueve un turno por su ID.                                    |
| DELETE | /api/turnos     | 200 OK                               | Ejecuta el vaciado masivo de registros correspondiente al cierre de jornada. |

Reglas de negocio del horario

El sistema contempla las siguientes restricciones horarias:

- Jornada Matutina (AM): de 09:00 a 12:30.
- Jornada Vespertina (PM): de 12:00 a 20:00.
- Rango válido de minutos: de 00 a 59.

La verificación mediante el servicio oficial W3C Validator no pudo completarse debido a una indisponibilidad temporal del servicio externo al momento de las pruebas.

La conformidad técnica se respaldó mediante inspección semántica del código y ejecución sin errores en la consola de Chrome DevTools.