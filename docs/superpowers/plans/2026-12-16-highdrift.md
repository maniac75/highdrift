# Highdrift Implementation Plan

> Plan of the first version, kept as it was written on 2026-12-16. It is not kept up: the app has changed since. What the app does today is in the README.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App para TV Samsung que reproduce los videos aéreos de Apple a pantalla completa, con un cambio corto y suave entre uno y otro.

**Architecture:** Página web ES5 más un servicio Node propio en 127.0.0.1 que trae videos y catálogo. La lógica (catálogo, lista, menú, teclas) son módulos sin API de la TV, probados en el Mac; el reproductor queda detrás de una interfaz fija y su técnica la decide la prueba chica de la Parte 1.

**Tech Stack:** JavaScript ES5, Node 4 a 20 en la TV, AVPlay de Samsung, `apps2samsung-cli` para instalar.

**Spec:** `docs/superpowers/specs/2026-12-16-highdrift-design.md`

## Global Constraints

- ES5 en `app/` y `service/`. Sin bibliotecas externas ni paso de compilación.
- Nada copiado de otras apps aéreas; no abrir su código.
- Servicio solo en `127.0.0.1`, puerto `18743` (nunca `18643`).
- IDs: paquete `HghDrift01`, app `HghDrift01.Highdrift`, servicio `HghDrift01.Relay`. Prueba chica: `HghDriftT1`, `HghDriftT1.Trial`, `HghDriftT1.Relay`, puerto `18753`.
- No incluir videos ni miniaturas de Apple.
- Protector de la TV apagado solo mientras hay video.
- Nada que identifique personas, redes o equipos en el repositorio. La dirección de la TV entra por la variable `TV`.
- Preguntar antes de usar cada TV; una a la vez; confirmar que nadie la ocupa; no tocar otras apps.
- Prueba que falla antes que código. No subir nada a internet.
- Descargas solo para desarrollo, fuera de la app: `node@4` y `acorn` (revisa que el código sea ES5).

## Hechos comprobados el 16-dic-2026

- Catálogo: `https://sylvan.apple.com/Aerials/resources-16.tar`, 1.950.720 bytes. Trae `entries.json` (114 videos, 4 categorías) y `TVIdleScreenStrings.bundle/<idioma>.lproj/Localizable.nocache.strings` (bplist binario, 382 textos; existen `en`, `es`, `es_419`).
- Cada video trae `id`, `categories` (una), `pointsOfInterest`, `url-4K-SDR` (HEVC) y `url-1080-H264`. El texto de `pointsOfInterest["0"]` existe para los 114 en los tres idiomas.
- AVPlayStore documenta hasta 4 reproductores a la vez, sin decir si vale en 4K. Foros informan que muchas TV solo reproducen uno. Por eso se prueba.
- `setVideoStillMode("true")` congela el último cuadro (documentado desde Tizen 4.0).
- Sin confirmar en documentación: la declaración `tizen:service` y el módulo `wrt:service`. Los confirma la Tarea 3.

## Review Focus

1. Mantener apretada una flecha: no abre decenas de videos; se reproduce solo el último pedido (Tarea 8).
2. Ocultar todos los videos de las categorías elegidas: sigue con los demás no ocultos y, si no queda ninguno, con todos (Tarea 5).
3. Apagar y encender la TV con la app abierta: el video vuelve a partir y el temporizador no se confunde (Tarea 9).
4. Datos guardados dañados o de otra versión: valores por defecto, nunca pantalla negra (Tareas 4 y 5).
5. Se corta internet a mitad de un video: mensaje, protector encendido y recuperación sola (Tarea 9).

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `service/relay.js` | Servidor local: videos, `/ready`, `/catalog`, `/stop` |
| `service/catalog.js` | Leer tar y bplist de Apple, devolver lista limpia |
| `app/config.xml`, `app/index.html`, `app/style.css` | Paquete, página y aspecto |
| `app/js/relay-client.js` | Iniciar, reconocer y reemplazar el servicio |
| `app/js/settings.js`, `catalog.js`, `playlist.js` | Preferencias, catálogo guardado, orden de videos |
| `app/js/menu.js`, `keys.js`, `texts.js` | Menú, teclas, textos en/es |
| `app/js/player.js`, `app.js` | Reproductor según la Tarea 3; unión de todo |
| `trial/` | Prueba chica, desechable |
| `tools/build.sh`, `tools/es5.sh` | Armar el paquete; revisar ES5 |
| `test/t.js`, `test/*.test.js` | Pruebas, ejecutables también en Node 4 |

Los módulos de `app/js` se exponen en `window.HD` y en `module.exports` cuando existe.

---

# Parte 1: servicio y prueba chica

### Task 1: Servicio de videos con identidad propia

**Files:**
- Create: `service/relay.js` (con `git mv propio/service-relay.js`), `test/t.js`, `test/upstream.js`, `test/relay.test.js`, `tools/es5.sh`, `package.json`

**Interfaces:**
- Produces: `createRelay(options) -> { start(), stop(callback) }`; `options`: `port`, `host`, `upstreamPort`, `ca`, `answerTimeoutMs`, con los valores reales por defecto. Exporta además `VERSION` (`'0.1.0'`), `PORT`, `onStart`, `onRequest`, `onStop`.
- Produces: `GET /ready` → `200 {"name":"highdrift","version":"0.1.0"}`, con `access-control-allow-origin: *` y `cache-control: no-store`. `POST /stop` → `200`, cierra conexiones y termina el proceso del servicio (la salida del proceso se inyecta en pruebas como `options.exit`).
- Produces: `test/t.js` exporta `t(name, function (done) {})`, sin depender de `node:test`. `test/upstream.js` levanta un Apple falso por https con certificado creado por `openssl` en una carpeta temporal.

- [ ] **Step 1:** Escribir las pruebas en `test/relay.test.js`:
  - `ready reports name and version`: cuerpo igual a `{name:'highdrift', version:VERSION}`.
  - `listens on 127.0.0.1:18743`: valor de `PORT` y dirección del servidor.
  - `stop closes the port and exits once`.
  - `moves the index behind ftyp`: un mov mínimo `ftyp,mdat,moov(stco)` sale `ftyp,moov,mdat`, mismo largo y offsets sumados en el largo de `moov`.
  - `never closes a silent connection`: `server.timeout === 0`.
  - `resumes from the same byte after Apple drops`: el Apple falso corta en el byte 1.000.000; el cuerpo final es idéntico y el segundo pedido trae `range: bytes=1000000-…` (ajustado por el índice movido).
  - `does not resume until the player reads`: con el lector en pausa tras el corte, el Apple falso no recibe otro pedido durante 500 ms.
  - `does not use the shared agent`: 2 pedidos seguidos abren 2 conexiones.
  - `retries the index once, then 502`: falla 1 vez → 200/206; falla 2 veces → 502 con cuerpo vacío y exactamente 2 intentos.
  - `rejects other paths`: `/otra` → 404; `POST` a un video → 405.
- [ ] **Step 2:** Correr `node test/relay.test.js`. Esperado: fallan `ready`, `listens`, `stop` y todo lo que usa `createRelay`.
- [ ] **Step 3:** Convertir el servicio a `createRelay(options)` conservando la lógica actual de índice, reanudación, reintento y certificados; agregar `/ready` con versión y `/stop`.
- [ ] **Step 4:** Crear `tools/es5.sh`: `npx acorn --ecma5 --silent` sobre cada `.js` de `app/` y `service/`. En `package.json`, `npm test` corre todos los `test/*.test.js` y `tools/es5.sh`; `npm run test:node4` corre las pruebas del servicio con `npx node@4`.
- [ ] **Step 5:** Correr `npm test && npm run test:node4`. Esperado: todo pasa en ambas versiones. Si `node@4` no corre en este Mac, informarlo y dejar Node 4 como comprobado solo en la TV.
- [ ] **Step 6:** Commit `feat: give the relay its own identity and version`.

### Task 2: Inicio del servicio y paquete instalable

**Files:**
- Create: `app/js/relay-client.js`, `test/relay-client.test.js`, `tools/build.sh`
- Delete: `propio/`

**Interfaces:**
- Consumes: `/ready` y `/stop` de la Tarea 1.
- Produces: `HD.createRelayClient(env) -> { ensure(callback), urlFor(appleUrl) }`. `env`: `{ port, name, version, serviceId, request(method, url, cb(status, body)), launchNew(id), launchOld(id), now(), wait(ms, fn) }`. `callback(up)` con booleano. `urlFor` cambia `https://sylvan.apple.com/…` por `http://127.0.0.1:<port>/…`, o por la misma ruta con `http://` si el servicio no está.
- Produces: `tools/build.sh <carpeta> <salida.wgt>`: copia a una carpeta neutra en `/private/tmp`, agrega `service/` y comprime.

- [ ] **Step 1:** Escribir las pruebas con `env` falso: `uses a matching service without launching`; `launches and waits until it answers` (sondeo cada 300 ms, alterna las dos vías de inicio cada 3 s); `replaces an older version` (pide `/stop`, espera que calle, inicia); `never stops a service with another name` (responde `false`); `gives up after 12 s`; `overlapping calls launch once and answer all callbacks`; `urlFor` con y sin servicio.
- [ ] **Step 2:** Correr `node test/relay-client.test.js`. Esperado: falla, el módulo no existe.
- [ ] **Step 3:** Implementar, escrito de nuevo, sin partir de `propio/js-relay.js`. Crear `tools/build.sh`. Borrar `propio/`.
- [ ] **Step 4:** Correr `npm test`. Esperado: todo pasa.
- [ ] **Step 5:** Commit `feat: start, recognise and replace the relay`.

### Task 3: Prueba chica en las dos TV

**Files:**
- Create: `trial/config.xml`, `trial/index.html`, `trial/trial.js`, `docs/trial-results.md`

**Interfaces:**
- Consumes: `createRelay`, `HD.createRelayClient`, `tools/build.sh` (que para `trial/` reemplaza puerto e ID por los de la prueba).
- Produces: en `docs/trial-results.md`, la técnica elegida para la Tarea 8, por TV y calidad.

`config.xml` declara `<tizen:service id="HghDriftT1.Relay" type="service"><tizen:content src="service/relay.js"/><tizen:name>Relay</tizen:name></tizen:service>` y los privilegios `internet`, `application.launch`, `tv.inputdevice`, `avplay` y `productinfo`. `index.html` carga `wrt:service` como módulo y lo deja en `window.WrtService`; si falta, queda la vía antigua.

Técnicas, en orden de preferencia:

| Tecla | Técnica |
|---|---|
| 1 | Dos reproductores de AVPlayStore: B preparado mientras corre A; parte B y luego se cierra A |
| 2 | Dos elementos `<video>`: B cargado en pausa; parte B y luego se oculta A |
| 3 | Un reproductor con `setVideoStillMode("true")`: el último cuadro queda quieto mientras abre B |

- [ ] **Step 1:** Armar la app. Flecha arriba/abajo alterna 4K y 1080 H.264; OK hace el cambio; rojo inicia la espera larga; Volver sale. Cada acción escribe en pantalla técnica, calidad, errores con su código, y milisegundos entre el último avance de A y el primero de B.
- [ ] **Step 2:** La espera larga: prepara B, pausa A a los 20 s, espera 8 min 30 s, reanuda A 10 s y cambia a B. Se repite con la técnica elegida; en la 3 no aplica y se anota.
- [ ] **Step 3:** Correr `npm test` y `tools/build.sh trial build/trial.wgt`. Esperado: paquete con `service/relay.js`, sin rutas locales (`unzip -p build/trial.wgt | grep -c /Users` da 0).
- [ ] **Step 4:** **Pedir permiso para la primera TV (Tizen 5.0)** y confirmar que está libre. Instalar según las reglas locales.
- [ ] **Step 5:** Probar cada técnica 5 veces por calidad. El dueño mira la pantalla (o graba con el celular en cámara lenta) y dice si vio negro: los milisegundos no prueban por sí solos que no lo hubo. Luego, la espera larga. Cerrar, confirmar que el protector vuelve y desinstalar la prueba.
- [ ] **Step 6:** **Pedir permiso aparte para la segunda TV (Tizen 10)** y repetir el paso 5.
- [ ] **Step 7:** Anotar resultados, sin datos de red, y hacer commit `docs: record the transition trial`.
- [ ] **Step 8: ALTO.** Mostrar resultados al dueño. Si una técnica pasa 5 de 5 sin negro y aguanta la espera, se propone esa. Si Tizen 5.0 no puede, proponer la mejor alternativa vista (cuadro quieto, 1080 en vez de 4K, o fundido breve) y esperar su decisión. La Parte 2 no empieza antes.

---

# Parte 2: la app

### Task 4: Catálogo

**Files:**
- Create: `service/catalog.js`, `app/js/catalog.js`, `test/catalog.test.js`; Modify: `service/relay.js`

**Interfaces:**
- Produces: `parseCatalog(tarBuffer) -> Catalog` y `GET /catalog`. `Catalog = { format: 1, categories: [{ id, en, es }], videos: [{ id, category, uhd, hd, en, es }] }`, con categorías por `preferredOrder`, `es` desde `es_419` (si falta, `es`), `uhd` = `url-4K-SDR`, `hd` = `url-1080-H264`, y nombres desde `pointsOfInterest["0"]` (si falta, `accessibilityLabel`).
- Produces: `HD.createCatalogStore(storage, fetch) -> { cached(), refresh(callback(err, catalog)) }`.

- [ ] **Step 1:** Pruebas con un tar y bplist inventados, creados en la prueba: `reads videos, categories and both languages`; `reads ASCII and UTF-16 strings`; `skips a video without urls`; `a truncated tar throws`; `/catalog asks Apple only for /Aerials/resources-16.tar`; `/catalog answers 502 when Apple fails`; `cached() is null for damaged JSON or another format`; `a failed refresh keeps the cached catalog`.
- [ ] **Step 2:** Correr `node test/catalog.test.js`. Esperado: falla, módulos inexistentes.
- [ ] **Step 3:** Implementar. El lector bplist cubre solo diccionario, textos y enteros. El servicio conserva el resultado en memoria.
- [ ] **Step 4:** Correr `npm test && npm run test:node4`, y pedir `/catalog` al servicio real desde el Mac. Esperado: 114 videos y 4 categorías, salvo que Apple haya cambiado la lista.
- [ ] **Step 5:** Commit `feat: read Apple's catalogue`.

### Task 5: Preferencias y orden de los videos

**Files:**
- Create: `app/js/settings.js`, `app/js/playlist.js`, `test/settings.test.js`, `test/playlist.test.js`

**Interfaces:**
- Consumes: `Catalog`.
- Produces: `HD.createSettings(storage, tvLanguage) -> { get(key), set(key, value) }`. Claves y valores iniciales: `categories: []` (todas), `quality: 'auto'` (`'auto'|'hd'`), `clock: false`, `place: true`, `language: 'es'|'en'` según la TV, `sleep: 0` (`0|30|60|120`), `hidden: []`, `seen: []`.
- Produces: `HD.createPlaylist(catalog, settings, random) -> { current(), peekNext(), next(), previous(), hideCurrent(), showHidden(), refilter() }`; cada uno devuelve un video, salvo `showHidden` y `refilter`.

- [ ] **Step 1:** Pruebas: `defaults`, `survives damaged storage`, `an unknown value falls back to its default`, `storage that throws does not break set`; `no repeats until all were seen`, `the seen list survives a restart`, `the first of a new round is not the last of the previous`, `peekNext equals the following next`, `previous returns the last one watched and stays at the oldest`, `next after previous goes forward again`, `hideCurrent moves on and never shows it again`, `categories filter`, `all hidden in the chosen categories falls back to other visible videos, then to all`, `showHidden restores all`.
- [ ] **Step 2:** Correr ambas. Esperado: fallan, módulos inexistentes.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `npm test`. Esperado: todo pasa.
- [ ] **Step 5:** Commit `feat: settings and shuffled playlist`.

### Task 6: Teclas y menú

**Files:**
- Create: `app/js/keys.js`, `app/js/menu.js`, `app/js/texts.js`, `test/keys.test.js`, `test/menu.test.js`

**Interfaces:**
- Consumes: `HD.createSettings`, `Catalog`.
- Produces: `HD.keyAction(keyCode, menuOpen) -> 'menu'|'next'|'previous'|'exit'|'up'|'down'|'choose'|'close'|'ignore'|null`; `null` deja la tecla a la TV.
- Produces: `HD.createMenu(settings, catalog, info, emit) -> { open(), close(), isOpen(), press(action), view() }`; `view() = { title, rows: [{ id, label, value, focused }] }`; `emit` recibe `'next'|'hide'|'showHidden'|'filter'|'quality'|'sleep'|'display'|'exit'`. `HD.text(language, key)`.

- [ ] **Step 1:** Pruebas de teclas, menú cerrado: 13 → `menu`; 39 → `next`; 37 → `previous`; 38, 40, 10009, 10182 y cualquier otra → `exit`; 447, 448, 449 → `null`. Menú abierto: 38/40 → `up`/`down`; 13 → `choose`; 10009 → `close`; 10182 → `exit`; 447 a 449 → `null`; otras → `ignore`.
- [ ] **Step 2:** Pruebas de menú: orden de filas `next, hide, categories, quality, clock, place, sleep, language, showHidden, about, exit`; `showHidden only appears with hidden videos, with their count`; `choosing cycles quality, clock, place, sleep and language`; `categories marks several and unmarking all means all`; `Back leaves the submenu, then the menu`; `closes after 10 s without keys` (reloj inyectado); `about shows app version, service version and quality in use`; `every text exists in en and es`.
- [ ] **Step 3:** Correr ambas. Esperado: fallan, módulos inexistentes.
- [ ] **Step 4:** Implementar, sin tocar la página.
- [ ] **Step 5:** Correr `npm test`. Esperado: todo pasa.
- [ ] **Step 6:** Commit `feat: remote keys and menu`.

### Task 7: Página y aspecto

**Files:**
- Create: `app/index.html`, `app/style.css`, `app/js/screen.js`, `app/config.xml`, `test/screen.test.js`

**Interfaces:**
- Consumes: `menu.view()`, `HD.text`.
- Produces: `HD.createScreen(document) -> { splash(on), place(text), clock(textOrNull), menu(viewOrNull), offline(textOrNull) }`; `HD.clockText(date, language)` → `21:47` en español, `9:47 PM` en inglés.

- [ ] **Step 1:** Prueba de `clockText` a medianoche, mediodía y 21:47 en ambos idiomas.
- [ ] **Step 2:** Correr `node test/screen.test.js`. Esperado: falla.
- [ ] **Step 3:** Implementar para 1920×1080 con la disposición del diseño: nombre abajo a la izquierda 5 s, reloj abajo a la derecha, panel a la derecha, inicio negro con "Highdrift" tenue. `config.xml` con los IDs definitivos y los privilegios de la Tarea 3.
- [ ] **Step 4:** Abrir la página en el navegador del Mac con un video de prueba generado localmente, recorrer el menú en ambos idiomas y mostrar capturas al dueño. Esperado: ningún texto cortado, incluido el nombre más largo del catálogo (95 letras).
- [ ] **Step 5:** Commit `feat: screen and menu panel`.

### Task 8: Reproductor

**Files:**
- Create: `app/js/player.js`, `test/player.test.js`

**Interfaces:**
- Consumes: la técnica elegida en `docs/trial-results.md`.
- Produces: `HD.createPlayer(tv, events) -> { play(url), prepare(url), stop() }`; `events`: `started(url)`, `ended(url)`, `failed(url, reason)`. `play` de una dirección ya preparada oscurece la imagen, cambia y la aclara con el primer avance del nuevo.

- [ ] **Step 1:** Pruebas con `tv` falsa: `prepared video starts without reopening`; `the old video stays until the new one starts`; `ten quick plays open only the last one` (espera de 250 ms antes de abrir uno no preparado); `a late answer from a dropped video is ignored`; `no progress for 15 s reports failed`; `a paused prepared video never counts as stalled`; `stop releases every player`.
- [ ] **Step 2:** Correr `node test/player.test.js`. Esperado: falla.
- [ ] **Step 3:** Implementar con la técnica elegida: dos reproductores de AVPlayStore, con `setStreamingProperty('PREBUFFER_MODE', '0')` después de `open` y solo en el que se prepara detrás de otro. Si falta AVPlayStore o falla el preparado, un reproductor con `setVideoStillMode`. Prueba con `tv` falsa: `only the video prepared behind another gets PREBUFFER_MODE 0`. El servicio parte con `new Service(id).start()` de `wrt:service` en Tizen 10 (no existe `startService`) y con `launchAppControl` en Tizen 5.0.
- [ ] **Step 4:** Correr `npm test`. Esperado: todo pasa.
- [ ] **Step 5:** Commit `feat: gapless player`.

### Task 9: Unión de la app

**Files:**
- Create: `app/js/app.js`, `test/app.test.js`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: `HD.createApp(parts) -> { start(), key(code), hidden(), visible() }`; `parts` reúne módulos y TV (`screenSaver(on)`, `isUhd()`, `exit()`, reloj).

- [ ] **Step 1:** Pruebas con piezas falsas:
  - `a cached catalogue starts the first video without waiting for the refresh`.
  - `without cache it waits for the catalogue`.
  - `auto uses 4K only when isUhd and the service is up; otherwise 1080 H.264`.
  - `prepares the next video once the current one starts`.
  - `checks the service before every open`.
  - `one failure skips; three in a row show offline and retry every 10 s`.
  - `connection lost mid-video shows offline, turns the saver on and recovers`.
  - `saver is off only after started and on after stop, offline, hidden and exit`.
  - `hidden stops; visible restarts the current video`.
  - `sleep counts from opening or from the change, and exits if it expired while the TV was off`.
  - `every exit path stops the player and turns the saver on before exit`.
- [ ] **Step 2:** Correr `node test/app.test.js`. Esperado: falla.
- [ ] **Step 3:** Implementar. Registrar las teclas que informe la TV, menos volumen, silencio y Salir, que maneja el sistema. Cada API de la TV se comprueba antes de usarla.
- [ ] **Step 4:** Correr `npm test && npm run test:node4`. Esperado: todo pasa.
- [ ] **Step 5:** Commit `feat: wire the app together`.

### Task 10: Prueba final y cierre

**Files:**
- Modify: `README.md`, `app/config.xml`; Create: `tools/compare.js`, `docs/tv-results.md`; Delete: `trial/`

- [ ] **Step 1:** Fijar la versión mínima de Tizen en `config.xml` según las API usadas, dejando escrito que solo 5.0 y 10 están probadas.
- [ ] **Step 2:** Armar el paquete y buscar rutas locales, nombres y direcciones de red. Esperado: cero coincidencias.
- [ ] **Step 3:** **Con permiso aparte para cada TV:** inicio, paso entre videos, más de 10 min seguidos, menú y flechas, reemplazo de un servicio de versión anterior, apagar y encender, corte de internet, salida con el protector de vuelta.
- [ ] **Step 4:** Medir 5 veces de abrir la app a ver el video, con catálogo guardado. Metas: menos de 5 s en Tizen 5.0 y menos de 3 s en Tizen 10. No bajar de 3 s en Tizen 10 no es un fracaso: se informa cuánto dio.
- [ ] **Step 5:** Escribir `tools/compare.js`: recibe dos carpetas, normaliza espacios, descuenta el servicio propio y muestra solo puntaje y cantidad de líneas iguales. Probarlo con carpetas inventadas. **Pedir permiso antes de correrlo contra la otra app.**
- [ ] **Step 6:** Borrar `trial/`, anotar resultados, correr `npm test` y hacer commit `docs: record the TV results`.
