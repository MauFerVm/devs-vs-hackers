# Devs vs Hackers 🛡️👾

**Arcade web educativo de ciberseguridad para PC y dispositivos móviles**, desarrollado con una arquitectura **100% Serverless en AWS** definida mediante **Infraestructura como Código (AWS SAM)**.

Inspirado en la defensa por carriles de *Plants vs. Zombies* con estética cyberpunk retro, **Devs vs Hackers** desafía al jugador a proteger un clúster de servidores: dejar pasar el tráfico legítimo y neutralizar amenazas informáticas reales antes de que comprometan la infraestructura.

> 🚀 **Demo en vivo (Producción en AWS):** [**https://dac24tmol41zd.cloudfront.net**](https://dac24tmol41zd.cloudfront.net)

---

## 🎯 Problema e Impacto

La capacitación tradicional en ciberseguridad suele apoyarse en lecturas extensas o cuestionarios teóricos que generan baja retención en usuarios no especializados. Sin embargo, la mayoría de los incidentes reales explotan errores cotidianos de identificación y respuesta (abrir un adjunto malicioso, caer en un correo impostado o postergar actualizaciones críticas).

**Devs vs Hackers** transforma esos conceptos abstractos en **aprendizaje práctico por repetición y asociación visual**:

1. **Asimilación mediante mecánicas arcade:** Cada amenaza tiene un comportamiento en el tablero que refleja su naturaleza en el mundo real:
   - **Phishing (`mail_virus`) y Troyanos (`file_trojan`):** se mezclan con correos y archivos legítimos en los mismos carriles de entrada, exigiendo atención para no destruir tráfico válido por error.
   - **Spyware (`spyware`):** requiere **2 impactos** para ser erradicado, representando su persistencia silenciosa.
   - **Gusanos (`worm_fast`):** avanzan a **alta velocidad (`3.5x`)**, reflejando su propagación automática por la red.
   - **Ransomware (`ransomware`):** amenaza blindada de **3 HP** que exige reacción sostenida antes de cifrar el servidor.
   - **Ataque DDoS (`ddos_heavy`):** ráfaga crítica de **4 HP** y velocidad elevada en el nivel más alto, simulando la saturación simultánea de recursos.
2. **Identidad visual con Pixel Art animado:** Cada entidad cuenta con sprites propios animados cuadro a cuadro sobre HTML5 Canvas (`imageSmoothingEnabled = false`), facilitando el reconocimiento visual inmediato de cada vector de ataque.
3. **Micro-aprendizaje al finalizar cada partida:** Tanto en victoria como en derrota, el modal de cierre presenta una **tarjeta educativa aleatoria** con el sprite animado de una amenaza real respondiendo dos preguntas concretas: **¿Qué es?** y **¿Cómo evitarlo?**, con opción de explorar consejos adicionales sin fricción.

| Entidad | Tipo | HP | Velocidad base | Efecto en partida | Concepto que enseña |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **Archivo (`file_good`)** | Legítimo | 1 | `1.0x` | `+1` a la meta · `+2 pts` al llegar (romperlo resta `1` a la meta) | Preservar disponibilidad del tráfico válido |
| **Correo (`mail_good`)** | Legítimo | 1 | `2.0x` | `+1` a la meta · `+2 pts` al llegar (romperlo resta `1` a la meta) | Diferenciar comunicaciones reales de engaños |
| **Phishing (`mail_virus`)** | Amenaza | 1 | `2.0x` | `+2 pts` por clic · `-1 vida` al impactar servidor | Suplantación de identidad y enlaces fraudulentos |
| **Troyano (`file_trojan`)** | Amenaza | 1 | `1.0x` | `+2 pts` por clic · `-1 vida` al impactar servidor | Malware oculto en descargas o doble extensión |
| **Spyware (`spyware`)** | Amenaza | 2 | `1.5x` | `+2 pts` por clic · barra de HP visible | Robo silencioso de credenciales y permisos abusivos |
| **Gusano (`worm_fast`)** | Amenaza | 1 | `3.5x` | `+5 pts` por clic · propagación veloz | Importancia de parches de seguridad y firewall |
| **Ransomware (`ransomware`)** | Amenaza | 3 | `1.0x` | `+4 pts` por clic · alta resistencia | Secuestro/cifrado de datos y valor de los backups |
| **Ataque DDoS (`ddos_heavy`)** | Amenaza | 4 | `2.5x` | `+5 pts` por clic · máxima presión en Nivel 3 | Saturación de red y mitigación en el borde (CDN/WAF) |

---

## ☁️ Arquitectura en AWS

Toda la infraestructura —tanto el hosting estático seguro como la API del ranking global, las alarmas operativas y el presupuesto FinOps— está declarada en un único template de **AWS SAM** (`backend/template.yaml`), garantizando despliegues reproducibles, auditables y sin configuraciones manuales en consola.

```mermaid
flowchart TB
  User("Usuario<br/>(PC / Mobile)"):::user

  subgraph Frontend["Frontend Estático y CDN"]
    CF("Amazon CloudFront<br/>(HTTPS + OAC)"):::front
    S3("Amazon S3<br/>(Bucket privado · React + Vite)"):::front
  end

  subgraph Backend["Backend Serverless (Ranking Top 10)"]
    APIGW("Amazon API Gateway<br/>(HTTP API)"):::back
    Lambda("AWS Lambda<br/>(Node.js 22 · arm64)"):::back
    DDB("Amazon DynamoDB<br/>(devs-vs-hackers-ranking)"):::back
  end

  subgraph Ops["Observabilidad y FinOps"]
    CWLogs("CloudWatch Logs<br/>(Retención 7 días)"):::ops
    CWAlarm("CloudWatch Alarms<br/>(Errors >= 1 / 5 min)"):::ops
    SNS("Amazon SNS<br/>(Alertas de error)"):::ops
    Budget("AWS Budgets<br/>(USD 5/mes · Alerta 80%)"):::ops
    Admin("Correo del<br/>Administrador"):::ops
  end

  User -->|"HTTPS (Assets)"| CF
  CF -->|"OAC SigV4"| S3

  User -->|"GET / POST /ranking"| APIGW
  APIGW -->|"Proxy HTTP"| Lambda
  Lambda -->|"Get / Put / Query GSI"| DDB

  Lambda -.->|"Logs JSON"| CWLogs
  Lambda -.->|"Métrica Errors"| CWAlarm
  CWAlarm -->|"Alarma"| SNS
  SNS -->|"Email"| Admin
  Budget -.->|"Gasto > 80%"| Admin

  classDef user fill:#1e293b,stroke:#94a3b8,color:#f8fafc,stroke-width:2px
  classDef front fill:#0c4a6e,stroke:#38bdf8,color:#f0f9ff,stroke-width:2px
  classDef back fill:#3b0764,stroke:#a855f7,color:#faf5ff,stroke-width:2px
  classDef ops fill:#431407,stroke:#fb923c,color:#fff7ed,stroke-width:2px
```

### Servicios de AWS utilizados y decisiones de diseño

| Servicio AWS | Rol en la arquitectura | Buenas prácticas de Seguridad, Resiliencia y FinOps aplicadas |
| :--- | :--- | :--- |
| **AWS SAM / CloudFormation** | Infraestructura como Código (`backend/template.yaml`) | Define el 100% del stack: S3, CloudFront, OAC, HTTP API, Lambda, DynamoDB, Logs, Alarmas, SNS y Budgets con `DeletionPolicy: Retain` en datos y storage. |
| **Amazon CloudFront** | CDN global HTTPS con **Origin Access Control (OAC)** | Redirección forzada a HTTPS (`redirect-to-https`), HTTP/2 + HTTP/3, compresión habilitada, `PriceClass_100` y firma **SigV4** hacia S3. |
| **Amazon S3** | Almacenamiento privado del build estático (React + Vite, JSONs, sprites y audio) | **Bucket 100% privado** (`BlockPublicAcls`, `BlockPublicPolicy`, `IgnorePublicAcls`, `RestrictPublicBuckets`), cifrado `SSE-S3 (AES256)` sin costo fijo de KMS y Bucket Policy que exige TLS (`aws:SecureTransport`) y el `AWS:SourceArn` exacto de CloudFront. |
| **Amazon API Gateway (HTTP API)** | Punto de entrada RESTful para `GET /ranking` y `POST /ranking` | Uso de **HTTP API v2** (~70% más económico y menor latencia que REST API), **CORS restringido** al dominio de CloudFront (nunca `*`) y *throttling* de ruta (`RateLimit: 25`, `BurstLimit: 50`) contra picos o abuso. |
| **AWS Lambda** | Micro-servicio de validación y negocio (`nodejs22.x`, `arm64`, 256 MB) | Procesadores **AWS Graviton2 (`arm64`)** para mejor relación precio/rendimiento, reutilización del cliente SDK fuera del handler, validación estricta de payloads, sanitización de nicks e **IAM de mínimo privilegio** acotado exactamente a `GetItem`/`PutItem` en la tabla y `Query` en el GSI `LevelScoreIndex` (sin comodines `*`). |
| **Amazon DynamoDB** | Persistencia del ranking global (`devs-vs-hackers-ranking`) | Modo **On-Demand (`PAY_PER_REQUEST`)** con costo `$0` en reposo. Clave compuesta `PK = level`, `SK = playerId` (1 fila única por jugador/nivel), GSI `LevelScoreIndex` (`PK = level`, `SK = score`) para Top 10 descendente en `O(1)` queries y `ConditionExpression` atómica para actualizar **solo si supera su récord previo**. |
| **Amazon CloudWatch (Logs & Alarms)** | Observabilidad operativa | Logs estructurados en JSON con **retención limitada a 7 días** para evitar costos crecientes de almacenamiento; alarma `LambdaErrorAlarm` si ocurre `>= 1` error no controlado en 5 minutos (`TreatMissingData: notBreaching`). |
| **Amazon SNS** | Canal de notificación de incidentes | Suscripción por correo electrónico protegida con `TopicPolicy` que bloquea tráfico sin TLS y aplica condiciones anti-*confused deputy* (`aws:SourceAccount` y `aws:SourceArn`). |
| **AWS Budgets** | Gobernanza de costos (FinOps) | Presupuesto mensual de **USD 5/mes** con alerta automática por correo al alcanzar el **80%** del gasto real. Toda la arquitectura opera dentro del **AWS Free Tier con costo operativo cercano a USD 0**. |

---

## 🎮 Características del Juego y Stack Tecnológico

### Características principales
- **3 Niveles de dificultad progresiva** parametrizados externamente en `levels.json` sin recompilar código:
  - **Nivel 1 ⭐ — *Junior Firewall*:** Meta de 10 archivos legítimos, hasta 3 entidades simultáneas, velocidad base `1.0x`, penalización de `-10 pts` por impacto en servidor.
  - **Nivel 2 ⭐⭐ — *SOC Analyst*:** Meta de 20 archivos, hasta 5 entidades en pantalla, velocidad de amenazas `1.15x`, penalización de `-20 pts`, incorpora *Gusanos* y *Ransomware*.
  - **Nivel 3 ⭐⭐⭐ — *Zero-Day Crisis*:** Meta de 30 archivos, hasta 7 entidades simultáneas, velocidad de amenazas `1.3x`, penalización de `-35 pts`, incorpora ataques *DDoS* de 4 HP.
- **Motor Canvas 2D determinista e independiente de FPS:** Tablero lógico fijo `960 × 540` (relación 16:9) con loop basado en `deltaTime`, algoritmo anti-superposición de carriles (`canSpawnInLane`) que calcula tiempos de alcance entre entidades de distinta velocidad, control de rachas (`maxBadStreak` / `maxGoodStreak`) e input unificado `pointerdown` (mouse y pantalla táctil sin *delay*) que prioriza enemigos sobre archivos buenos.
- **Tutorial interactivo guiado en vivo:** Secuencia práctica de 4 pasos ejecutada sobre el propio motor Canvas en modo `scripted` (sin videos ni capturas estáticas), con resaltado visual de objetivos y reintento asistido en caso de error.
- **Ranking Global Top 10 con sesión deslizante de 24 h:** Identificación sin registro pesado mediante `playerId` (UUID v4) y `nick` con TTL renovable de 24 horas en `localStorage`, edición de nick conservando el historial del jugador y sincronización en tiempo real con DynamoDB.
- **Audio SFX con pool de reproducción y Mute persistente:** Efectos de sonido para archivo salvado, impacto en servidor, victoria y derrota, administrados con un pool de nodos `HTMLAudioElement` para permitir superposición limpia y botón de silencio sincronizado en `localStorage` (`dvh_audio_muted`).
- **Diseño responsive horizontal (`100dvh`) y Pantalla Completa:** Interfaz adaptada a monitores 16:9 y celulares ultra-anchos (20:9 / 21:9) usando unidades dinámicas `100dvh`, integración con la **Fullscreen API** (con fallback WebKit y auto-activación al iniciar partida en pantallas táctiles) y capa de bloqueo 100% opaca (`RotateOverlay`) en orientación vertical que pausa el juego automáticamente.
- **Desacoplamiento de configuración en runtime:** El archivo `public/config.js` inyecta `window.APP_CONFIG` (`API_URL` y `USE_MOCK_API`), permitiendo alternar entre el backend real en AWS y un modo Mock completo en `localStorage` para desarrollo offline.

### Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React `18.3`, Vite `6.2`, JavaScript (ES Modules), HTML5 `<canvas>` 2D, CSS3 (`100dvh`, Custom Properties, Media Queries para landscape móvil) |
| **APIs del Navegador** | Pointer Events API (`pointerdown`), Fullscreen API (estándar + WebKit), Web Crypto API (`crypto.randomUUID` / `getRandomValues`), `localStorage` & `sessionStorage`, `HTMLAudioElement` Pool |
| **Backend** | AWS Lambda con **Node.js 22** (`nodejs22.x` sobre `arm64`), AWS SDK for JavaScript v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`) |
| **Datos, Red y Seguridad** | Amazon DynamoDB (On-Demand + GSI `LevelScoreIndex`), Amazon API Gateway (HTTP API + CORS + Throttling), Amazon S3 Privado + Amazon CloudFront (OAC SigV4) |
| **IaC, Observabilidad y FinOps** | AWS SAM (`AWS::Serverless-2016-10-31`), Amazon CloudWatch Logs & Alarms, Amazon SNS, AWS Budgets |

---

## 📂 Estructura del Proyecto y Guía Rápida

```text
devs-vs-hackers/
├── README.md
├── PROJECT_SPEC.md                     # Especificación funcional y contratos técnicos
├── .gitignore                          # Excluye node_modules, dist, .env*, .aws-sam y samconfig.toml
├── frontend/
│   ├── index.html                      # Carga fuentes cyberpunk, /config.js y entrada React
│   ├── package.json                    # Scripts y dependencias (React 18 + Vite 6)
│   ├── vite.config.js
│   ├── public/
│   │   ├── config.js                   # window.APP_CONFIG = { API_URL, USE_MOCK_API }
│   │   ├── audio/                      # SFX: good-saved, server-hit, victory, defeat (.mp3)
│   │   ├── config/
│   │   │   ├── levels.json             # Parámetros de balance de los niveles 1, 2 y 3
│   │   │   └── entities.json           # Definición de ítems, enemigos, frames y tips educativos
│   │   └── sprites/                    # 16 sprites pixel art animados (2 frames por entidad)
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                     # Máquina de estados (LOADING, MENU, TUTORIAL, PLAYING, RANKING)
│       ├── index.css                   # Estilos cyberpunk y adaptación responsive 100dvh
│       ├── components/
│       │   ├── LoadingScreen.jsx       # Precarga real de JSONs y PNGs con progreso 0% -> 100%
│       │   ├── MenuScreen.jsx          # Selector 1-3 estrellas, edición de nick, mute y fullscreen
│       │   ├── TutorialScreen.jsx      # Tutorial interactivo guiado de 4 pasos en Canvas
│       │   ├── GameScreen.jsx          # HUD superior, pausa (P/Esc) y escenario Canvas 960x540
│       │   ├── GameOverModal.jsx       # Resultado, tarjeta educativa animada y registro Top 10
│       │   ├── RankingScreen.jsx       # Tabla Top 10 por pestañas de nivel (1, 2 y 3 estrellas)
│       │   ├── ProgressBar.jsx         # Barra reutilizable en carga y progreso de meta
│       │   └── RotateOverlay.jsx       # Bloqueo opaco en orientación vertical (portrait)
│       ├── game/
│       │   ├── engine.js               # Loop deltaTime, render 2D, colisiones, HP y efectos
│       │   ├── spawner.js              # Selección ponderada, control de rachas y canSpawnInLane
│       │   └── assets.js               # Precarga y caché en memoria de sprites y configuraciones
│       ├── services/
│       │   ├── api.js                  # Cliente HTTP hacia API Gateway + modo Mock localStorage
│       │   ├── playerSession.js        # Sesión UUID + nick con expiración deslizante de 24 h
│       │   └── audio.js                # Pool de sonido SFX y persistencia de estado Mute
│       └── utils/
│           └── fullscreen.js           # Wrapper Fullscreen API con soporte táctil y WebKit
└── backend/
    ├── template.yaml                   # Plantilla AWS SAM completa (Frontend + Backend + FinOps)
    └── src/
        └── ranking.mjs                 # Handler Lambda Node.js 22 para GET y POST /ranking
```

### 1. Ejecución en entorno local (Frontend)

Requisitos previos: **Node.js 20+** (recomendado Node.js 22) y `npm`.

```bash
cd frontend
npm install
npm run dev
```

La aplicación quedará disponible en `http://localhost:5173`.

> **Modo offline / sin backend AWS:** Si deseás probar el juego y el ranking localmente sin conectarte a AWS, editá `frontend/public/config.js` y establecé `USE_MOCK_API: true`. El cliente `src/services/api.js` emulará `GET /ranking` y `POST /ranking` sobre `localStorage` respetando exactamente la misma regla de mejor puntaje por jugador y nivel.

### 2. Construcción y despliegue en AWS (Backend + Infraestructura con AWS SAM)

Requisitos previos: **AWS CLI** autenticado, **AWS SAM CLI** y **Node.js 22**.

```bash
cd backend
sam build
sam deploy --guided
```

Durante el asistente interactivo (`--guided`), SAM solicitará los parámetros definidos en `template.yaml`:
- `AlertEmail`: correo donde recibir alertas de errores de Lambda (SNS) y la alerta del 80% de AWS Budgets.
- `FrontendOrigin`: dominio HTTPS de CloudFront para la lista blanca de CORS en Lambda (por defecto `http://localhost:5173` en la primera creación; luego se actualiza con el output `FrontendUrl`).
- `RankingTableName`: nombre físico de la tabla DynamoDB (por defecto `devs-vs-hackers-ranking`).

Al finalizar el despliegue, los `Outputs` del stack devuelven `ApiUrl`, `FrontendBucketName`, `CloudFrontDistributionId` y `FrontendUrl`. Para publicar una nueva versión del frontend estático:

```bash
# 1. Configurar ApiUrl en frontend/public/config.js con USE_MOCK_API: false
cd ../frontend
npm run build

# 2. Sincronizar el build con el bucket S3 privado e invalidar caché en CloudFront
aws s3 sync dist/ s3://<FrontendBucketName> --delete
aws cloudfront create-invalidation --distribution-id <CloudFrontDistributionId> --paths "/*"
```

---

## 🧪 Historias de Usuario (US) y Pruebas de Usuario

A continuación se documentan las **5 Historias de Usuario** principales que gobiernan el comportamiento funcional del sistema, alineadas con la implementación real en `frontend/` y `backend/`.

<details>
<summary><strong>US-01 · Jugar partida y defender servidores</strong></summary>

- **ID:** 1
- **Nombre:** Jugar partida y defender servidores
- **Estimación:** 8 puntos de historia
- **Objetivo:** Como **jugador**, quiero **defender los 4 servidores dejando pasar los archivos/correos legítimos y destruyendo con clics o toques las amenazas de malware que avanzan por los carriles**, para **completar la meta de archivos del nivel antes de quedarme sin vidas y obtener el mayor puntaje posible**.
- **Criterios de Aceptación:**
  - El tablero se renderiza en un `<canvas>` lógico de `960 × 540` con **4 carriles horizontales**, servidores fijos a la izquierda (`SERVER_LINE_X = 132`) y nodos de entrada a la derecha (`SPAWN_X = 932`), desplazando las entidades de derecha a izquierda mediante `deltaTime`.
  - El `spawner` evita superposiciones en un mismo carril (`canSpawnInLane`, separación mínima `72 px` y cálculo de alcance por velocidad) y limita las rachas consecutivas (`maxBadStreak` / `maxGoodStreak`).
  - Cada partida inicia con **5 vidas** (escudos en el HUD), puntaje en `000000` y la meta de archivos buenos correspondiente al nivel elegido (**10** en Nivel 1, **20** en Nivel 2, **30** en Nivel 3).
  - Cuando un ítem legítimo (`file_good` o `mail_good`) llega al servidor, incrementa `goodReceived` en `+1` y suma `+2` puntos (`pointsOnDeliver`). Si el jugador lo clickea por error, se destruye y resta `1` a `goodReceived` (con piso en `0`).
  - Las amenazas requieren entre **1 y 4 impactos** según su tipo (`mail_virus`, `file_trojan` y `worm_fast`: 1 HP; `spyware`: 2 HP; `ransomware`: 3 HP; `ddos_heavy`: 4 HP). Las amenazas con `maxHp > 1` muestran una barra de vida segmentada sobre su sprite y suman `pointsPerClick` en cada golpe.
  - Si un clic/toque coincide sobre un enemigo y un ítem bueno solapados, el motor prioriza siempre golpear al enemigo y afecta a una única entidad por evento `pointerdown`.
  - Si un enemigo impacta contra un servidor, resta `1` vida y descuenta `serverHitPenalty` (`10`, `20` o `35` puntos según el nivel) sin que el puntaje baje nunca de `0`.
  - El jugador puede pausar y reanudar la partida con el botón del HUD o las teclas `P` / `Esc`. La partida finaliza instantáneamente en **Victoria** al alcanzar `goodReceived >= goalGoodItems` o en **Derrota** cuando `lives <= 0`.
- **Pruebas de Usuario:**
  - **Dejar pasar un archivo legítimo:** Iniciar partida en Nivel 1 y no tocar un `Archivo` o `Correo` hasta que cruce el servidor izquierdo → El servidor emite un destello verde + sonido `good-saved`, el progreso sube a `1 / 10` y el puntaje aumenta en `+2` (`000002`).
  - **Destruir amenaza resistente (multi-HP):** Hacer clic sobre un `Spyware` (2 HP) o `Ransomware` (3 HP) → El primer clic muestra destello blanco, reduce su barra de vida superior y suma `pointsPerClick`; al llegar su HP a `0`, explota y desaparece del carril.
  - **Destruir por error un ítem bueno:** Con progreso `2 / 10`, hacer clic sobre un `Correo` legítimo → El ítem se destruye con efecto rojo y el contador de meta retrocede a `1 / 10` (si estaba en `0 / 10`, permanece en `0 / 10`).
  - **Recibir impacto en servidor y verificar piso de puntaje:** Con puntaje `000004` en Nivel 1 (`serverHitPenalty = 10`), dejar que un enemigo llegue al servidor → Se pierde `1` escudo en el HUD (`4 / 5`), suena `server-hit` y el puntaje queda en `000000` (nunca negativo).
  - **Alcanzar condición de fin de partida:** Completar los `10` archivos en Nivel 1 (o perder las `5` vidas) → El loop del canvas se detiene de inmediato y se despliega el modal de fin de partida con el estado `🏆 ¡VICTORIA!` o `💀 DERROTA`.

</details>

<details>
<summary><strong>US-02 · Completar el tutorial interactivo guiado</strong></summary>

- **ID:** 2
- **Nombre:** Completar el tutorial interactivo guiado
- **Estimación:** 5 puntos de historia
- **Objetivo:** Como **jugador nuevo**, quiero **practicar las mecánicas básicas en un tutorial interactivo paso a paso sobre el mismo tablero del juego**, para **entender qué elementos debo dejar pasar y cuáles debo destruir antes de iniciar una partida real**.
- **Criterios de Aceptación:**
  - Al pulsar **Tutorial** en el menú principal, se abre `TutorialScreen` utilizando el motor `createGameEngine` en modo guionado (`scripted: true`) con velocidades base de Nivel 1 (`1.0x`), sin spawns aleatorios ni pérdida real de vidas.
  - El HUD superior del tutorial indica el progreso visual de **Paso 1 / 4** a **Paso 4 / 4** y ofrece un botón `✕ Salir` para volver al menú en cualquier momento.
  - **Paso 1 (Ítem bueno):** genera un `file_good` resaltado con un anillo pulsante y pide dejarlo llegar al servidor. Si el jugador lo clickea, muestra el aviso de error *"Era un ítem bueno: ¡dejalo pasar sin tocarlo!"* y relanza el paso automáticamente.
  - **Paso 2 (Enemigo de 1 clic):** genera un `mail_virus` (Phishing) y solicita destruirlo antes de que toque el servidor. Si llega al servidor, muestra *"El enemigo llegó al servidor. ¡Probá de nuevo!"* y repite el paso.
  - **Paso 3 (Enemigo resistente):** genera un `ransomware` de **3 HP** con su barra de vida visible y exige múltiples clics hasta eliminarlo; si impacta el servidor, reintenta el paso.
  - **Paso 4 (Resumen):** al superar el paso 3, detiene el loop y presenta el modal **Reglas del Juego** (ítems buenos, enemigos, vidas y penalización) con los botones **¡A jugar!** (inicia partida directa) y **Repetir tutorial**.
- **Pruebas de Usuario:**
  - **Equivocarse en el Paso 1 clickeando el archivo bueno:** Entrar al Tutorial y hacer clic sobre el `Archivo` resaltado → Se muestra feedback de alerta indicando que debía dejarse pasar y, tras `~1.1 s`, el archivo vuelve a salir por el carril derecho para reintentar.
  - **Completar los 3 pasos prácticos:** Dejar llegar el `Archivo` en el Paso 1, destruir el `Phishing` de 1 clic en el Paso 2 y destruir el `Ransomware` con 3 clics en el Paso 3 → Tras cada acierto aparece *"¡Bien hecho!"*, avanza el indicador de pasos y al finalizar se abre el resumen del Paso 4.
  - **Pasar del tutorial a la partida:** En el modal del Paso 4, pulsar **¡A jugar!** → La aplicación cambia directamente a la pantalla `PLAYING` e inicia la partida en el nivel seleccionado.

</details>

<details>
<summary><strong>US-03 · Registrar y consultar el Top 10 por nivel</strong></summary>

- **ID:** 3
- **Nombre:** Registrar y consultar el Top 10 por nivel
- **Estimación:** 8 puntos de historia
- **Objetivo:** Como **jugador competitivo**, quiero **registrar mi mejor puntaje con mi nick en el ranking global de cada nivel y consultar el Top 10 histórico**, para **comparar mi desempeño contra otros jugadores sin duplicar mi usuario ni perder mi récord anterior**.
- **Criterios de Aceptación:**
  - La sesión del jugador se almacena en `localStorage` (`dvh_player_session`) con `{ playerId, nick, expiresAt }` bajo una política de **expiración deslizante de 24 horas** (`SESSION_TTL_HOURS = 24`), renovándose automáticamente al abrir la app, al enviar un puntaje o al editar el nick desde el menú (conservando el mismo `playerId` UUID).
  - Los nicks se sanitizan eliminando caracteres de control y espacios redundantes, exigiendo entre **2 y 16 caracteres** tanto en frontend (`playerSession.js`) como en backend (`ranking.mjs`).
  - **Bloqueo estricto de puntajes `<= 0` en doble capa:**
    - *Frontend:* `qualifiesForTop10` devuelve `false` para puntajes `<= 0`, `GameOverModal` oculta el formulario de nick mostrando *"Sumá al menos 1 punto para ingresar al Top 10"* y `submitRanking` lanza error si `score <= 0`.
    - *Backend:* `validateSubmissionPayload` en `backend/src/ranking.mjs` rechaza con **HTTP 400** cualquier `score` que no sea un entero en el rango `1 .. 999999999`.
  - Pueden ingresar al Top 10 tanto partidas finalizadas en **Victoria (`🏆`)** como en **Derrota (`💀`)**, siempre que `score > 0` y califiquen entre las 10 mejores marcas del nivel (o superen la marca previa del mismo `playerId`).
  - **Regla de mejor puntaje histórico:** `POST /ranking` ejecuta `PutCommand` en DynamoDB con `ConditionExpression: "attribute_not_exists(#score) OR :newScore > #score"`. Si el jugador envía un puntaje igual o inferior a su récord previo en ese nivel, DynamoDB conserva su marca más alta sin crear filas duplicadas.
  - La pantalla **Ranking** (`RankingScreen`) permite alternar entre las pestañas **⭐ Nivel 1**, **⭐⭐ Nivel 2** y **⭐⭐⭐ Nivel 3**, mostrando posición (`#1`..`#10`), nick (con insignia `TÚ` para el `playerId` activo), ícono `🏆`/`💀` y puntaje formateado a 6 dígitos.
- **Pruebas de Usuario:**
  - **Terminar partida con 0 puntos:** Perder las 5 vidas sin sumar puntos (`000000`) → El modal de fin de partida no solicita nick, no realiza `POST /ranking` y muestra el aviso *"Sumá al menos 1 punto para ingresar al Top 10"*.
  - **Envío directo de `score: 0` a la API:** Ejecutar una petición `POST /ranking` con `"score": 0` contra API Gateway → La función Lambda responde `400 Bad Request` indicando que `"score"` debe ser un entero mayor a `0`.
  - **Primer ingreso al Top 10 sin sesión previa:** Finalizar una partida con puntaje calificable sin sesión en `localStorage` → Se solicita el nick una única vez; al guardar, se genera `playerId`, se registra en DynamoDB y la fila aparece resaltada con la etiqueta `TÚ`.
  - **Superar récord personal vs. obtener puntaje menor:** Con sesión activa (< 24 h) y récord de `000040` en Nivel 1, terminar una partida con `000065` → Se envía automáticamente sin volver a pedir nick y actualiza la fila del jugador a `000065`. Si luego termina otra partida con `000020`, su récord de `000065` se mantiene intacto.

</details>

<details>
<summary><strong>US-04 · Aprender con tips de ciberseguridad y sprite animado al finalizar la partida</strong></summary>

- **ID:** 4
- **Nombre:** Aprender con tips de ciberseguridad y sprite animado al finalizar la partida
- **Estimación:** 3 puntos de historia
- **Objetivo:** Como **jugador**, quiero **ver al término de cada partida una tarjeta educativa ilustrada con el sprite animado de una amenaza real y consejos prácticos**, para **aprender a identificar y prevenir ciberataques en la vida cotidiana**.
- **Criterios de Aceptación:**
  - Al abrirse `GameOverModal` (tanto en victoria como en derrota), se extrae dinámicamente el catálogo de consejos educativos definidos en `frontend/public/config/entities.json` (Phishing, Troyano, Spyware, Gusano, Ransomware y Ataque DDoS).
  - Cada tarjeta renderiza el título de la amenaza, su color de acento (`--tip-accent`), el **sprite pixel art animado** ciclando sus `frames` según los `fps` configurados de la entidad, y dos bloques informativos claros: **¿QUÉ ES?** y **¿CÓMO EVITARLO?**.
  - El sistema guarda el identificador del último consejo mostrado en `sessionStorage` (`dvh_last_tip_id`) para evitar repetir exactamente el mismo tip en dos partidas consecutivas.
  - El botón **"Ver otro tip →"** permite rotar inmediatamente a otra amenaza distinta del catálogo sin recargar la página ni cerrar el modal.
- **Pruebas de Usuario:**
  - **Visualizar tarjeta educativa al terminar una partida:** Finalizar cualquier partida (ganando o perdiendo) → En `GameOverModal` aparece la tarjeta `🛡️ CIBERSEGURIDAD` con el sprite pixel art animándose y las explicaciones *¿Qué es?* y *¿Cómo evitarlo?*.
  - **Explorar múltiples consejos con "Ver otro tip →":** Hacer clic repetidamente en el botón **Ver otro tip →** → La tarjeta cambia cada vez a una amenaza diferente (sin repetir de forma inmediata la que estaba en pantalla) actualizando texto, color de acento y animación del sprite.
  - **No repetición entre partidas seguidas:** Observar la amenaza mostrada al cerrar una partida, pulsar **Volver a jugar** y terminar la siguiente partida → La tarjeta inicial seleccionada al azar excluye el último `tipId` almacenado en `sessionStorage`.

</details>

<details>
<summary><strong>US-05 · Configurar experiencia audiovisual y móvil</strong></summary>

- **ID:** 5
- **Nombre:** Configurar experiencia audiovisual y móvil
- **Estimación:** 5 puntos de historia
- **Objetivo:** Como **jugador en PC o dispositivo móvil**, quiero **silenciar o activar los efectos de sonido de forma persistente, jugar en pantalla completa y contar con una interfaz adaptada al modo horizontal**, para **disfrutar una experiencia cómoda, fluida y justa en cualquier pantalla**.
- **Criterios de Aceptación:**
  - El servicio `audio.js` reproduce efectos SFX para `good-saved`, `server-hit`, `victory` y `defeat`, y expone un control de **Mute** disponible en Menú, Juego y Ranking.
  - Al activar el silencio (`🔇`), se detienen de inmediato todos los sonidos en curso y la preferencia persiste en `localStorage` (`dvh_audio_muted`), manteniéndose al cambiar de pantalla o recargar el navegador.
  - El botón de **Pantalla Completa (`⛶`)** en Menú y HUD alterna el modo fullscreen mediante la Fullscreen API estándar y su fallback WebKit (`webkitRequestFullscreen`), manejando silenciosamente navegadores que no lo soporten (como Safari iOS). En dispositivos táctiles (`pointer: coarse`), pulsar **Jugar** intenta activar pantalla completa automáticamente.
  - Todas las vistas utilizan alturas dinámicas (`100dvh` con fallback `100vh`) y reglas `@media (max-height: 540px)` para que el tablero 16:9 y los modales entren sin recortes en celulares en horizontal.
  - Cuando la ventana está en orientación vertical (`window.innerHeight > window.innerWidth`), se despliega `RotateOverlay` con fondo **100% opaco** pidiendo girar el dispositivo a horizontal y **pausando automáticamente el loop del juego/tutorial** para impedir que se pierda la partida o se use como pausa con visibilidad del tablero.
- **Pruebas de Usuario:**
  - **Persistencia del botón Mute:** Pulsar el botón de sonido (`🔊` → `🔇`) en el Menú Principal, iniciar una partida y luego recargar la página (`F5`) → No se reproduce ningún SFX durante la partida ni en el modal final, y tras recargar el navegador el ícono permanece en estado silenciado (`🔇`).
  - **Pantalla completa en PC y móvil:** Pulsar `⛶` en el Menú o HUD en escritorio (o pulsar **Jugar** desde un teléfono Android en horizontal) → El navegador entra en modo pantalla completa ocultando barras del sistema, y el botón refleja el estado activo.
  - **Bloqueo y pausa automática al girar el celular a vertical:** Durante una partida activa en móvil horizontal, girar el teléfono a posición vertical → Aparece de inmediato la capa opaca **MODO HORIZONTAL REQUERIDO** cubriendo todo el tablero y congelando el avance de entidades; al volver a girar a horizontal, la capa desaparece y la partida continúa desde el mismo instante.

</details>

---

## 📄 Licencia y Créditos

Proyecto desarrollado desde cero para el **Hackathon AWS desde Cero (Código Facilito + AWS — Reto de Videojuegos)**.
