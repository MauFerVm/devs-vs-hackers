# PROJECT_SPEC.md — Devs vs Hackers

> **Fuente de verdad del proyecto** para desarrollo local (Antigravity) y despliegue en AWS.
>
> * **Evento:** Hackathon Código Facilito + AWS (Reto 4: Videojuegos)
>
> * **Fecha límite:** 14 de diciembre de 2026 — 23:59 (UTC-6)
>
> * **Entregables obligatorios:** Repositorio público en GitHub + README, aplicación web funcional publicada en AWS con URL pública y video demo de **máximo 5 minutos** (excluyente).

## 1. Concepto del Juego

**Devs vs Hackers** es un juego arcade de defensa por carriles (inspirado en *Plants vs. Zombies*) con estética cyberpunk retro (inspirada en *Roxs Runner*).

En **4 carriles horizontales**, en el extremo **izquierdo** de cada carril hay un servidor idéntico (con su línea perimetral punteada), mientras que en el extremo **derecho** están los nodos de entrada. Los archivos/correos legítimos y las amenazas informáticas nacen a la derecha y avanzan de **derecha a izquierda** hacia los servidores:

* **Ítems buenos:** deben **dejarse pasar** hasta el servidor para sumar progreso hacia la meta del nivel y ganar puntos.

* **Enemigos (malware):** deben **destruirse haciendo clic/toque** (1 o varios clics según su resistencia) antes de que impacten contra los servidores.

Al finalizar cada partida (victoria o derrota), se muestra una **tarjeta educativa aleatoria** sobre una de las amenazas del juego para concientizar sobre ciberseguridad.

## 2. Stack Tecnológico y Arquitectura

### Frontend

* **Framework:** React + Vite (JavaScript).

* **Renderizado del juego:** HTML5 `<canvas>` con resolución lógica fija **16:9 (`960 × 540`)**, escalado con CSS para adaptarse a pantallas 16:9 (PC) y 21:9 (móviles en horizontal) sin deformarse.

* **UI (Menú, HUD, Modales, Ranking):** Componentes React estilizados con CSS puro o Tailwind.

* **Modo local sin AWS:** Bandera `USE_MOCK_API` en `public/config.js` (o `.env`) para simular `GET /ranking` y `POST /ranking` en `localStorage` mientras se desarrolla la lógica del juego.

### Backend y Producción en AWS (AWS SAM — `template.yaml`)

Arquitectura *serverless* basada en el patrón de producción de la Clase 8:

1. **Amazon S3 (privado) + Amazon CloudFront (OAC):** Hosting estático del build de React, sprites y archivos JSON de configuración, servido por HTTPS. Usa `public/config.js` separado para inyectar la URL de la API sin recompilar.

2. **Amazon API Gateway (HTTP API):**

   * `GET /ranking?level={1|2|3}` — Devuelve el Top 10 del nivel.

   * `POST /ranking` — Registra o actualiza el mejor puntaje de un jugador en un nivel.

   * CORS restringido al dominio de CloudFront (y `localhost` en desarrollo).

3. **AWS Lambda (Node.js 22, `arm64`, 256 MB):** Lógica de lectura/escritura del ranking con logs estructurados en JSON y permisos IAM mínimos sobre la tabla de DynamoDB.

4. **Amazon DynamoDB (On-Demand):**

   * Tabla `devs-vs-hackers-ranking`.

   * Clave primaria compuesta: `PK = level` (String: `"1"`, `"2"`, `"3"`) y `SK = playerId` (String: UUID).

   * **GSI (`LevelScoreIndex`):** `PK = level`, `SK = score` (Number) para consultar el Top 10 ordenado descendente (`ScanIndexForward: false`, `Limit: 10`).

   * Actualización condicional (`ConditionExpression: attribute_not_exists(score) OR :newScore > score`) para guardar **solo el mejor puntaje histórico** de cada jugador por nivel (si un jugador sube del 7.º al 4.º puesto, su puesto anterior se reemplaza automáticamente).

5. **Observabilidad y Costos:**

   * **CloudWatch Logs:** retención configurada a **7 días**.

   * **CloudWatch Alarm:** dispara si hay `>= 1` error en Lambda en 5 minutos → notifica por correo vía **Amazon SNS**.

   * **AWS Budgets:** presupuesto de **USD 5/mes** con alerta al **80%**.

## 3. Estructura de Carpetas Sugerida

```
devs-vs-hackers/
├── PROJECT_SPEC.md
├── README.md
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── public/
│   │   ├── config.js               # window.APP_CONFIG = { API_URL, USE_MOCK_API }
│   │   ├── config/
│   │   │   ├── levels.json         # Parámetros por nivel (1, 2, 3)
│   │   │   └── entities.json       # Ítems buenos, enemigos, sprites y tips educativos
│   │   └── sprites/                # PNGs pixel art (opcional en fase 1)
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                 # Máquina de estados de pantallas
│       ├── components/
│       │   ├── ProgressBar.jsx     # Reutilizable en LOADING y PLAYING
│       │   ├── LoadingScreen.jsx
│       │   ├── MenuScreen.jsx
│       │   ├── GameScreen.jsx      # HUD + Canvas 960x540
│       │   ├── TutorialScreen.jsx  # Reutiliza Canvas en modo guionado
│       │   ├── GameOverModal.jsx   # Resultado + Nick + Tip educativo + Top 10
│       │   ├── RankingScreen.jsx   # Pestañas ⭐ / ⭐⭐ / ⭐⭐⭐
│       │   └── RotateOverlay.jsx   # Capa opaca obligatoria en móvil vertical
│       ├── game/
│       │   ├── engine.js           # Loop con deltaTime, colisiones, render
│       │   ├── spawner.js          # Control de rachas + canSpawnInLane
│       │   └── assets.js           # Precarga de JSONs y sprites con reporte de %
│       └── services/
│           ├── api.js              # Cliente HTTP + fallback Mock localStorage
│           └── playerSession.js    # Gestión de playerId y nick con TTL 24 hs
└── backend/
    ├── template.yaml               # AWS SAM (HTTP API, Lambda, DynamoDB, CW, SNS, Budget)
    └── src/
        └── ranking.mjs             # Handler Node.js 22 (GET/POST /ranking)

```

## 4. Flujo de Pantallas (Estados de la App)

1. **`LOADING` (Al abrir la web):**

   * Carga `levels.json`, `entities.json` y precarga todas las rutas de imágenes declaradas en `frames`.

   * Muestra el componente `<ProgressBar />` llenándose de `0%` a `100%` con el texto `Loading... XX%` debajo.

   * Si no hay sprites aún (arrays vacíos), completa al 100% tras cargar los JSONs y pasa a `MENU`.

2. **`MENU`:**

   * Título estilizado: **`DEVS`** (blanco) **`vs`** (cian) **`HACKERS_`** (magenta con cursor parpadeante).

   * Selector de dificultad: **1 ⭐** (seleccionado por defecto), **2 ⭐⭐**, **3 ⭐⭐⭐** (muestra la meta de archivos buenos: 10, 20 o 30).

   * 3 botones principales: **Jugar**, **Tutorial**, **Ranking**.

   * Si existe un nick vigente (< 24 hs) en `localStorage`, muestra un indicador discreto con opción de cambiarlo.

3. **`TUTORIAL` (Interactivo, sin video):**

   * Usa el mismo `<canvas>` de 4 carriles en modo guionado de 4 pasos:

     1. Aparece 1 ítem bueno → indica dejarlo llegar al servidor.

     2. Aparece 1 enemigo de 1 clic → indica destruirlo con clic.

     3. Aparece 1 enemigo resistente (3 clics) → muestra barra de vida y pide destruirlo.

     4. Resumen final de reglas (vidas, penalización por romper buenos) + botón **¡A jugar!**.

4. **`PLAYING`:**

   * **HUD superior:** 5 vidas (corazones/escudos), `<ProgressBar />` de meta (`recibidos / meta`), puntaje formateado con ceros (`000000`), estrellas del nivel y botón de Pausa (`P` / `Esc`).

   * **Tablero:** 4 carriles horizontales con los 4 servidores fijos a la izquierda y los nodos de entrada a la derecha (avance de derecha a izquierda).

   * **Fin de partida:** termina al instante si `goodReceived >= goalGoodItems` (**Victoria**) o si `lives <= 0` (**Derrota**).

5. **`GAME_OVER`:**

   * Muestra estado (Victoria / Derrota), puntaje final y estrellas del nivel.

   * Muestra una **tarjeta educativa aleatoria** (evitando repetir la última guardada en `sessionStorage`) con un botón **"Ver otro tip →"**.

   * **Regla de Top 10:** entran al Top 10 tanto victorias (`🏆`) como derrotas (`💀`) si superan el 10.º puntaje del nivel (o hay menos de 10 registros).

   * **Regla del Nick (expiración deslizante):** si el jugador entra al Top 10 y **no tiene nick vigente**, se le pide ingresarlo una sola vez y se guarda en `localStorage` junto con un `playerId` (UUID) usando la política de expiración deslizante de `SESSION_TTL_HOURS` (24 hs renovables). Si ya tiene nick vigente, envía el puntaje automáticamente y renueva la sesión.
      
   * Muestra el Top 10 actualizado del nivel y botones **Volver a jugar** y **Menú**.

6. **`RANKING`:**

   * 3 pestañas: **⭐ Nivel 1** | **⭐⭐ Nivel 2** | **⭐⭐⭐ Nivel 3**.

   * Lista del Top 10 con: Posición, Nick, Ícono de resultado (`🏆` o `💀`), Puntaje.

## 5. Reglas Técnicas y Mecánicas Obligatorias

### Movimiento y Velocidad

* Constante global: `BASE_SPEED = 80` (píxeles lógicos por segundo sobre el tablero de `960 × 540`).

* **Dirección y coordenadas de carril (derecha → izquierda):** los ítems nacen en el nodo de entrada derecho con progreso lógico `pos = 0` y avanzan hacia los servidores de la izquierda hasta `pos = laneLength` (`800 px`).
  * Desplazamiento lógico independiente de los FPS: `item.pos += item.speedPx * deltaTime`.
  * Proyección visual en el canvas (de derecha a izquierda): `item.x = SPAWN_X - item.pos` (donde `SPAWN_X = 932` y `SERVER_LINE_X = 132`), manteniendo `pos` creciente de `0` a `laneLength` para conservar limpia la matemática de `canSpawnInLane`.

* Los **ítems buenos** mantienen su velocidad fija en los 3 niveles (`speed * BASE_SPEED`).

* Los **enemigos** escalan su velocidad con `enemySpeedMultiplier` del nivel (`speed * BASE_SPEED * enemySpeedMultiplier`).

### Puntaje, Vidas y Penalizaciones

* **Puntaje base fijo por enemigo** en todos los niveles (no cambia entre nivel 1, 2 o 3).

* **Ítem bueno llega al servidor:** `+1` a `goodReceived` y `+pointsOnDeliver` al puntaje.

* **Jugador clickea ítem bueno:** se destruye (HP = 1) y resta `1` a `goodReceived` (`Math.max(0, goodReceived - 1)`).

* **Jugador clickea enemigo:** resta `1` a su HP y suma `+pointsPerClick` al puntaje. Si HP llega a `0`, se destruye.

* **Enemigo llega al servidor:** resta `1` vida y resta `serverHitPenalty` del nivel al puntaje (`Math.max(0, score - serverHitPenalty)`). El puntaje **nunca puede ser negativo** (piso en `0`).

### Anti-Superposición en Carriles (`canSpawnInLane`)

Antes de lanzar un ítem en un carril, validar contra todos los ítems activos de ese carril:

1. Espacio libre en la entrada: `item.pos >= minGap` (ej. `minGap = 72 px`).

2. Si el nuevo ítem es más rápido (`newSpeed > item.speed`), verificar que no alcance al de adelante antes de llegar al servidor (`laneLength`):

   ```
   const timeFrontToFinish = (laneLength - item.pos) / item.speed;
   const newPosAtFinish = newSpeed * timeFrontToFinish;
   if (newPosAtFinish > laneLength - minGap) return false;
   
   ```

3. Si el ítem de adelante es destruido por el jugador, desaparece del array del carril y el espacio queda libre de inmediato.

### Input, Móviles y Sprites

* Usar evento **`pointerdown`** en el `<canvas>` (compatible con mouse y táctil sin delay) + `touch-action: none` y `user-select: none` en CSS.

* Si un clic cae sobre dos objetos, priorizar enemigos y ejecutar `break` tras golpear uno.

* **Móvil en vertical (`innerHeight > innerWidth`):** mostrar `RotateOverlay` **100% opaco** pidiendo girar a horizontal y pausar el loop mientras esté activo (evita usarlo como pausa tramposa).

* **Sistema de Sprites flexible:** cada entidad acepta un array `frames` de cualquier longitud (0, 1, 3, 4, 6...). Setear `ctx.imageSmoothingEnabled = false`.

  * **Fallback Fase 1:** si `frames` está vacío o la imagen no existe, dibujar un rectángulo redondeado del `fallbackColor` de la entidad con su `label` centrado y una barrita de HP arriba si `maxHp > 1`.

### Sesión de Jugador (Expiración Deslizante)

* Almacenamiento en `localStorage` bajo la clave `dvh_player_session` con formato `{ playerId, nick, expiresAt }`.
* Usar una constante centralizada `SESSION_TTL_HOURS = 24` en `playerSession.js` para poder ajustar la duración fácilmente más adelante.
* **Expiración deslizante (Sliding TTL):**
  * Al cargar la app (`getSession()`): si existe sesión y `Date.now() < expiresAt`, se renueva automáticamente `expiresAt = Date.now() + SESSION_TTL_HOURS * 3600 * 1000`.
  * Al guardar un puntaje en el ranking o cambiar el nick: se vuelve a renovar `expiresAt` por `SESSION_TTL_HOURS`.
  * Si `Date.now() >= expiresAt`: la sesión caduca, se elimina de `localStorage` y, la próxima vez que el jugador entre al Top 10, se genera un nuevo `playerId` (UUID) y se pide el nick.
* **Cambio manual de nick:** si el jugador edita su nick desde el menú mientras la sesión sigue vigente, se **conserva el mismo `playerId`** y se renueva `expiresAt` (evita duplicar filas del mismo jugador en el Top 10).

## 6. Contratos de Datos (JSON Externos)

### `frontend/public/config/levels.json`

```json
{
  "1": {
    "name": "Junior Firewall",
    "stars": 1,
    "goalGoodItems": 10,
    "lives": 5,
    "maxOnScreen": 3,
    "spawnIntervalMs": [1800, 2500],
    "badProbability": 0.55,
    "maxBadStreak": 2,
    "maxGoodStreak": 2,
    "enemySpeedMultiplier": 1.0,
    "serverHitPenalty": 10,
    "goodPool": ["file_good", "mail_good"],
    "enemyPool": ["mail_virus", "file_trojan", "spyware"]
  },
  "2": {
    "name": "SOC Analyst",
    "stars": 2,
    "goalGoodItems": 20,
    "lives": 5,
    "maxOnScreen": 5,
    "spawnIntervalMs": [1200, 1800],
    "badProbability": 0.65,
    "maxBadStreak": 3,
    "maxGoodStreak": 2,
    "enemySpeedMultiplier": 1.15,
    "serverHitPenalty": 20,
    "goodPool": ["file_good", "mail_good"],
    "enemyPool": ["mail_virus", "file_trojan", "spyware", "worm_fast", "ransomware"]
  },
  "3": {
    "name": "Zero-Day Crisis",
    "stars": 3,
    "goalGoodItems": 30,
    "lives": 5,
    "maxOnScreen": 7,
    "spawnIntervalMs": [700, 1200],
    "badProbability": 0.75,
    "maxBadStreak": 4,
    "maxGoodStreak": 1,
    "enemySpeedMultiplier": 1.3,
    "serverHitPenalty": 35,
    "goodPool": ["file_good", "mail_good"],
    "enemyPool": ["mail_virus", "file_trojan", "spyware", "worm_fast", "ransomware", "ddos_heavy"]
  }
}
```

### `frontend/public/config/entities.json`

```json
{
  "file_good": {
    "kind": "good",
    "label": "Archivo",
    "speed": 1.0,
    "hp": 1,
    "pointsOnDeliver": 2,
    "fallbackColor": "#38BDF8",
    "fps": 4,
    "frames": []
  },
  "mail_good": {
    "kind": "good",
    "label": "Correo",
    "speed": 2.0,
    "hp": 1,
    "pointsOnDeliver": 2,
    "fallbackColor": "#34D399",
    "fps": 4,
    "frames": []
  },
  "mail_virus": {
    "kind": "bad",
    "label": "Phishing",
    "speed": 2.0,
    "hp": 1,
    "pointsPerClick": 2,
    "weight": 35,
    "fallbackColor": "#F43F5E",
    "fps": 6,
    "frames": [],
    "tip": {
      "title": "Phishing",
      "whatIs": "Correos o mensajes falsos que imitan a bancos, empresas o servicios para robar tus contraseñas.",
      "howToAvoid": "Revisá siempre el remitente real, desconfiá de la urgencia extrema y no entres por enlaces sospechosos."
    }
  },
  "file_trojan": {
    "kind": "bad",
    "label": "Troyano",
    "speed": 1.0,
    "hp": 1,
    "pointsPerClick": 2,
    "weight": 35,
    "fallbackColor": "#FB7185",
    "fps": 6,
    "frames": [],
    "tip": {
      "title": "Troyano",
      "whatIs": "Un programa malicioso disfrazado de archivo o app inofensiva, como una factura o un juego gratis.",
      "howToAvoid": "Descargá archivos solo de fuentes oficiales y desconfiá de documentos con doble extensión (ej. factura.pdf.exe)."
    }
  },
  "spyware": {
    "kind": "bad",
    "label": "Spyware",
    "speed": 1.5,
    "hp": 2,
    "pointsPerClick": 2,
    "weight": 25,
    "fallbackColor": "#A855F7",
    "fps": 6,
    "frames": [],
    "tip": {
      "title": "Spyware",
      "whatIs": "Software que se instala en silencio para espiar lo que escribís, tus contraseñas o tu actividad.",
      "howToAvoid": "Mantené tu sistema actualizado, revisá los permisos que piden las apps y usá un antivirus activo."
    }
  },
  "worm_fast": {
    "kind": "bad",
    "label": "Gusano",
    "speed": 3.5,
    "hp": 1,
    "pointsPerClick": 5,
    "weight": 20,
    "fallbackColor": "#FACC15",
    "fps": 8,
    "frames": [],
    "tip": {
      "title": "Gusano (Worm)",
      "whatIs": "Un virus capaz de copiarse y propagarse solo muy rápido por toda una red sin que hagas clic en nada.",
      "howToAvoid": "Instalá siempre las actualizaciones de seguridad de tu sistema operativo y router, y activá el firewall."
    }
  },
  "ransomware": {
    "kind": "bad",
    "label": "Ransomware",
    "speed": 1.0,
    "hp": 3,
    "pointsPerClick": 4,
    "weight": 15,
    "fallbackColor": "#FF6B00",
    "fps": 6,
    "frames": [],
    "tip": {
      "title": "Ransomware",
      "whatIs": "Un ataque que bloquea y cifra todos tus archivos y te exige dinero para devolvértelos.",
      "howToAvoid": "Hacé copias de seguridad periódicas en la nube o en un disco desconectado, y nunca abras adjuntos inesperados."
    }
  },
  "ddos_heavy": {
    "kind": "bad",
    "label": "DDoS",
    "speed": 2.5,
    "hp": 4,
    "pointsPerClick": 5,
    "weight": 10,
    "fallbackColor": "#FF1F8E",
    "fps": 8,
    "frames": [],
    "tip": {
      "title": "Ataque DDoS",
      "whatIs": "Miles de pedidos falsos enviados al mismo tiempo para saturar un servidor y dejar un sitio fuera de servicio.",
      "howToAvoid": "Se mitiga usando protecciones de red y distribución de tráfico, como CloudFront y firewalls web en la nube."
    }
  }
}
```

## 7. Plan de Trabajo Paso a Paso (Ejecutar en Orden)

> **Instrucción para el agente de código:** Ejecutar **un único paso por vez**, verificar que compile y funcione en local sin errores antes de avanzar al siguiente.

### Fase 1 — Base Frontend y Motor Jugable (sin sprites)
* **Paso 1A — Setup, JSONs, Loading y Menú:** Inicializar `frontend/` con React + Vite, crear `public/config.js`, `public/config/levels.json` y `public/config/entities.json`, el componente reutilizable `ProgressBar`, `LoadingScreen` (precarga de JSONs y sprites con porcentaje) y `MenuScreen` (título cyberpunk, selector 1/2/3 estrellas con 1 por defecto y botones Jugar, Tutorial, Ranking).
* **Paso 1B — Canvas 16:9, Carriles, Servidores y HUD:** Implementar `GameScreen` con el `<canvas>` de `960 × 540` escalado manteniendo 16:9, el HUD superior (5 vidas, `ProgressBar` de meta, puntaje y pausa con `P`/`Esc`), los 4 carriles con 4 servidores fijos y `RotateOverlay` (capa opaca que pausa en móvil vertical).
* **Paso 1C — Spawner, Movimiento y Anti-Superposición:** Implementar `engine.js` (game loop con `deltaTime`), `spawner.js` (lectura de `levels.json`/`entities.json`, control de rachas y `canSpawnInLane`) y renderizado fallback con rectángulos de color + nombre cuando `frames` esté vacío.
* **Paso 1D — Interacción, Colisiones y Reglas:** Agregar `pointerdown` en canvas con conversión de coordenadas, barra de HP en enemigos con `maxHp > 1`, destrucción de ítems, penalización al romper buenos (`goodReceived - 1`, mín. 0), colisión con servidores (feedback visual breve, -1 vida, `-serverHitPenalty` con piso 0) y corte por Victoria/Derrota.
* **Paso 1E — Pantalla Game Over y Tarjeta Educativa:** Crear `GameOverModal` mostrando resultado, puntaje, estrellas del nivel, tarjeta educativa aleatoria desde `entities.json` (sin repetir la última guardada en `sessionStorage` + botón "Ver otro tip →") y botones Reintentar / Menú.

### Fase 2 — Tutorial, Sesión 24 hs y Ranking Mock
* **Paso 2A — Tutorial Interactivo:** Implementar `TutorialScreen` reutilizando el `<canvas>` de 4 carriles con la secuencia guionada de 4 pasos (1 bueno → 1 malo de 1 clic → 1 malo de 3 clics → resumen y botón ¡A jugar!).
* **Paso 2B — Sesión de Nick (expiración deslizante) y Mock API:** Implementar `playerSession.js` (`playerId` UUID + nick en `localStorage` con expiración deslizante basada en `SESSION_TTL_HOURS = 24`, renovable al cargar la sesión, al guardar un puntaje y al editar el nick conservando `playerId`) y `api.js` con `USE_MOCK_API = true` simulando `GET /ranking?level=X` y `POST /ranking` (guardando solo el mejor puntaje por `playerId` y nivel).
* **Paso 2C — Pantalla Ranking e Integración Top 10:** Crear `RankingScreen` con las 3 pestañas (⭐ / ⭐⭐ / ⭐⭐⭐) e íconos `🏆`/`💀`. Conectar `GameOverModal` para detectar ingreso al Top 10, pedir nick solo si no hay uno vigente y mostrar la tabla actualizada.

### Fase 3 — Backend AWS SAM y Despliegue en Producción
* **Paso 3A — Backend SAM (`template.yaml` + Lambda):** Crear `backend/template.yaml` (HTTP API con CORS, Lambda Node.js 22 `arm64`, tabla DynamoDB con GSI `LevelScoreIndex`, CloudWatch Logs 7 días, Alarma de errores + SNS y AWS Budget de USD 5) y `backend/src/ranking.mjs`.
* **Paso 3B — Despliegue de Backend y Conexión:** Ejecutar `sam build && sam deploy --guided`, verificar `GET/POST /ranking` con la URL real y probar el frontend local cambiando `USE_MOCK_API = false` en `public/config.js`.
* **Paso 3C — Despliegue Frontend (S3 + CloudFront):** Subir el build (`npm run build`) a un bucket S3 privado servido por CloudFront con OAC, verificar HTTPS y probar el flujo completo desde la URL pública (PC y celular).

### Fase 4 — Sprites, Pulido y Entregables
* **Paso 4A — Integración de Sprites Pixel Art:** Guardar los PNGs en `frontend/public/sprites/`, completar los arrays `frames` en `entities.json` y verificar que `LoadingScreen` los precargue y el canvas los anime con `imageSmoothingEnabled = false`.
* **Paso 4B — Pulido Visual y Balance:** Ajustar detalles estéticos cyberpunk (inspirados en *Roxs Runner*), probar los 3 niveles en PC y celular horizontal/vertical y ajustar velocidades/castigos en los JSON si hace falta.
* **Paso 4C — README y Video Demo:** Redactar `README.md` (descripción, URL pública, diagrama de arquitectura AWS e instrucciones) y grabar el video de presentación de **máximo 5 minutos**.