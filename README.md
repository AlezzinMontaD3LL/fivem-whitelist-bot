<div align="center">
  <img src="docs/banner.svg" alt="FiveM Whitelist Bot" width="100%">
</div>

# FiveM Whitelist Bot

**Whitelist con rol, panel de solicitudes y estado del servidor de FiveM, todo dentro de Discord.**

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Discord.js](https://img.shields.io/badge/Discord.js-14-5865F2?logo=discord&logoColor=white)](https://discord.js.org/)
[![Licencia](https://img.shields.io/badge/Licencia-MIT-22C55E)](LICENSE)

---

## Vista rÃ¡pida

![Vista previa del panel](docs/embed-preview.svg)

---

## QuÃ© incluye

- **Panel de solicitudes** con formulario (nombre IC, edad, experiencia y motivaciÃ³n).
- Botones de **Aceptar / Rechazar** solo para staff.
- Entrega automÃ¡tica del **rol de whitelist** al aprobar.
- Avisos por privado al solicitante: recibida, aprobada o rechazada.
- Comandos para dar, quitar y consultar la WL, ademÃ¡s de listar pendientes.
- **Embed de estado** con STATUS, PLAYERS, comando F8, prÃ³ximo reinicio y uptime.
- ActualizaciÃ³n automÃ¡tica cada 60 segundos usando la API pÃºblica de FiveM.
- Canal de **logs** para registrar cada acciÃ³n.
- Cooldown configurable tras un rechazo.
- ConfiguraciÃ³n por comandos (`/configurar`) o editando `config.json`.

---

## Requisitos

- **Node.js 18 o superior** (recomendado 20+).
- Un bot creado en el [Discord Developer Portal](https://discord.com/developers/applications).
- Permisos de administrador en tu servidor de Discord.
- Un servidor de FiveM publicado en la lista pÃºblica (para el estado en vivo).

---

## InstalaciÃ³n

```bash
git clone https://github.com/DevAlezzinMontana/fivem-whitelist-bot.git
cd fivem-whitelist-bot
npm install
```

### Configurar el token

1. Copia `.env.example` a `.env`.
2. Rellena los valores:

```env
DISCORD_TOKEN=tu_token
CLIENT_ID=tu_application_id
```

3. Copia `config.example.json` a `config.json`.
4. Activa **Server Members Intent** en el Developer Portal â†’ Bot â†’ Privileged Gateway Intents.

### Arrancar

**Windows:** doble clic en `start.bat` (instala, registra comandos y arranca).

**Manual:**

```bash
npm run deploy
npm start
```

> Si PowerShell bloquea `npm.ps1`, usa `npm.cmd install`, `npm.cmd run deploy` y `npm.cmd start`.

---

## ConfiguraciÃ³n

### OpciÃ³n A: desde Discord (recomendada)

Con el bot arrancado:

```text
/configurar rol_wl:@WL rol_staff:@Staff canal_solicitudes:#solicitudes canal_logs:#logs canal_status:#estado
```

Todos los campos son opcionales. Puedes ejecutarlo varias veces para cambiar solo lo que necesites.

### OpciÃ³n B: editando `config.json`

```json
{
  "guildId": "ID_DE_TU_SERVIDOR",
  "roles": {
    "whitelist": "ID_DEL_ROL_WL",
    "staff": "ID_DEL_ROL_STAFF"
  },
  "channels": {
    "applications": "ID_CANAL_SOLICITUDES",
    "logs": "ID_CANAL_LOGS",
    "status": "ID_CANAL_ESTADO"
  }
}
```

Para ver los IDs: Discord â†’ Ajustes â†’ Avanzado â†’ **Modo desarrollador**, clic derecho â†’ **Copiar ID**.

### Datos del servidor FiveM

```json
{
  "server": {
    "name": "Tu Servidor",
    "browserUrl": "https://cfx.re/join/xxxxxx",
    "joinUrl": "https://cfx.re/join/xxxxxx",
    "connectCommand": "connect 0.0.0.0:30120",
    "cfxCode": "xxxxxx",
    "maxClients": 128,
    "restarts": ["05:00", "17:00"],
    "timezone": "Europe/Madrid"
  }
}
```

| Campo | Para quÃ© sirve |
|---|---|
| `cfxCode` | CÃ³digo de `cfx.re/join/XXXXXX`. Permite leer jugadores en vivo. |
| `connectCommand` | Comando que se muestra para pegar en F8. |
| `restarts` | Horarios de reinicio. El bot calcula el siguiente. |
| `timezone` | Zona horaria para los reinicios. |
| `image` / `thumbnail` | ImÃ¡genes del embed (opcionales). |
| `discord.inviteUrl` | Enlace del botÃ³n **Discord**. |

### PersonalizaciÃ³n

| Ajuste | Efecto |
|---|---|
| `brand.color` | Color de los embeds (hex). |
| `brand.footer` | Texto del pie de los embeds. |
| `wl.requirements` | Requisitos que aparecen en el panel. |
| `wl.cooldownHours` | Horas de espera tras un rechazo. |
| `status.intervalMs` | Intervalo de actualizaciÃ³n (mÃ­nimo 30 s). |
| `status.autoPost` | Publica el estado al arrancar si hay canal configurado. |

> Los botones **Conectar** y **Discord** solo aparecen si `server.joinUrl` y `discord.inviteUrl` empiezan por `https://`.

---

## Primeros pasos en Discord

1. Comprueba que el rol del bot estÃ¡ **por encima** del rol de WL en *ConfiguraciÃ³n del servidor â†’ Roles*.
2. Ejecuta `/configurar` con los roles y canales.
3. Publica el panel:

```text
/wl panel canal:#solicitudes
```

4. Publica el estado:

```text
/status publicar canal:#estado
```

---

## Comandos

| Comando | QuiÃ©n puede usarlo | QuÃ© hace |
|---|---|---|
| `/wl panel [canal]` | Staff | Publica el panel con el botÃ³n **Solicitar WL**. |
| `/wl dar @usuario [motivo]` | Staff | Da la WL directamente. |
| `/wl quitar @usuario [motivo]` | Staff | Quita la WL. |
| `/wl estado @usuario` | Staff | Muestra si tiene WL y su Ãºltima solicitud. |
| `/wl lista` | Staff | Lista los miembros con WL. |
| `/wl pendientes` | Staff | Muestra las solicitudes pendientes. |
| `/status publicar [canal]` | Staff | Publica o actualiza el embed de estado. |
| `/status actualizar` | Staff | Fuerza una actualizaciÃ³n. |
| `/status eliminar` | Staff | Borra el mensaje y desactiva la publicaciÃ³n automÃ¡tica. |
| `/configurar` | Administradores | Configura roles y canales. |

El staff incluye administradores, quienes tengan **Gestionar servidor** y el rol configurado en `rol_staff`.

---

## CÃ³mo funciona la whitelist

1. El usuario pulsa **Solicitar WL**.
2. Se abre un formulario.
3. La solicitud llega al canal configurado con botones **Aceptar** y **Rechazar**.
4. Al aceptar:
   - se entrega el rol de WL;
   - se avisa por privado;
   - se actualiza el mensaje y se registra en logs.
5. Al rechazar:
   - se pide un motivo;
   - se avisa por privado con el motivo;
   - se registra en logs.
6. El cooldown evita spam despuÃ©s de un rechazo.

Los datos se guardan en `data/applications.json` y `data/status.json`.

---

## Estado del servidor

El embed muestra:

- **STATUS**: Online, Partial (sin respuesta temporal) u Offline.
- **PLAYERS**: conectados / mÃ¡ximo.
- **F8 CONNECT COMMAND**: comando para copiar en F8.
- **NEXT RESTART**: tiempo restante y hora del prÃ³ximo reinicio.
- **UPTIME**: tiempo desde que el bot vio el servidor online.
- Imagen y miniatura configurables.
- Botones de **Conectar** y **Discord**.

Si `server.cfxCode` estÃ¡ vacÃ­o, el estado aparecerÃ¡ como Offline.

---

## Estructura

```text
fivem-whitelist-bot/
â”œâ”€ config.example.json     # Plantilla de configuraciÃ³n
â”œâ”€ .env.example            # Plantilla de token
â”œâ”€ start.bat               # Instalar + registrar comandos + arrancar
â”œâ”€ src/
â”‚  â”œâ”€ index.js             # Arranque del bot
â”‚  â”œâ”€ deploy-commands.js   # Registro de comandos
â”‚  â”œâ”€ commands/            # /wl, /status, /configurar
â”‚  â”œâ”€ interactions/        # Botones y formularios de WL
â”‚  â”œâ”€ lib/                 # Embeds, almacenamiento, API FiveM...
â”‚  â””â”€ tasks/               # Actualizador automÃ¡tico del estado
â”œâ”€ data/                   # Solicitudes y estado (se crea solo)
â””â”€ docs/
   â”œâ”€ banner.svg
   â””â”€ embed-preview.svg
```

---

## Seguridad

- **Nunca** subas `.env` ni `config.json` a GitHub. Ya estÃ¡n en `.gitignore`.
- Si el token se filtra, pulsa **Reset Token** en el Developer Portal.
- Limita los canales de **solicitudes** y **logs** al staff: contienen datos de los solicitantes.
- `data/applications.json` guarda informaciÃ³n de usuarios; no lo publiques.
- Este repositorio no incluye tokens, IDs, IPs ni datos de servidores reales.

---

## Licencia

Distribuido bajo licencia **MIT**. Consulta [LICENSE](LICENSE).

<div align="center">

**Â© 2026 AlezzinMontana.DLL**

Hecho por [AlezzinMontana.DLL](https://github.com/DevAlezzinMontana)

</div>
