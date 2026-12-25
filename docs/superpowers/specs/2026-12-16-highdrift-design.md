# Highdrift: diseño de la primera versión

> Diseño de la primera versión, tal como se escribió el 16-dic-2026. No se mantiene al día: la app cambió después. Lo que hace hoy está en el README.

Fecha: 16-dic-2026. Estado: aprobado por el dueño.

## Intención

Una app para TV Samsung (Tizen) que pone los videos aéreos que Apple publica a
pantalla completa, como fondo tranquilo para la sala o el dormitorio. Es un
proyecto nuevo, escrito de cero. La meta del dueño es que sea mejor que las apps
aéreas que existen hoy para Tizen: más rápida, más versátil, con más funciones y
que funcione en más versiones de Tizen.

## Metas

- Ver los videos sin tocar nada: abrir la app y que el primer video parta solo.
- Paso de un video al siguiente sin pantalla negra ni pausa visible.
- Control simple con el control remoto: OK abre el menú, las flechas cambian de
  video y cualquier otra tecla sale.
- Funcionar en la mayor cantidad de versiones de Tizen que el código permita.
  Se prueba en Tizen 5.0 y Tizen 10 (son las únicas TV disponibles). Las demás
  versiones no se prometen.
- Rapidez medible (ver "Rapidez").
- Inglés y español.

## No-metas (primera versión)

- No es el protector de pantalla del sistema: es una app que se abre a mano.
- No guarda videos en la TV ni funciona sin internet.
- No trae videos ni miniaturas de Apple dentro de la app: todo se pide al
  catálogo y a los servidores de Apple en el momento.
- No hay cuentas, estadísticas ni envío de datos a terceros.

## Anti-metas (sería un fracaso aunque "funcione")

- Que lleve código, textos o diseño copiados de otra app aérea.
- Que deje el protector de pantalla de la TV apagado después de salir.
- Que choque con otras apps instaladas (mismo puerto, mismo nombre interno).
- Que una tecla mal apretada deje al usuario atrapado sin poder salir.
- Que el repositorio contenga nombres, direcciones, rutas locales o datos de red
  de alguien.

## Restricciones

- Tizen 5.0 trae un navegador antiguo y Node 4: todo el código va en
  JavaScript ES5, sin bibliotecas externas ni paso de compilación.
- Tizen 10 trae Node 20; el mismo código debe correr en ambos.
- El servicio de videos debe usar un puerto propio (no 18643), escuchar solo en
  127.0.0.1 y tener un ID de app propio.
- Un servicio puede sobrevivir a la app y a una actualización: la app pregunta
  la versión del servicio y reemplaza uno que no sea el suyo o sea viejo.
- El protector de pantalla de Samsung se apaga solo mientras hay video y se
  vuelve a encender cuando se detiene (pausa por menú abierto no cuenta como
  detenido; salir, error o sin conexión sí).
- Pruebas primero: cada pieza se escribe después de una prueba que falla.

## Enfoques considerados

1. **Página web sencilla en ES5 + servicio de videos propio (elegido).** Lo que
   se escribe es lo que se instala; corre igual en el navegador viejo y en el
   nuevo; sin piezas de terceros que fallen.
2. **App con herramientas modernas traducida a ES5.** Agrega un paso de armado
   que puede romperse y código traducido difícil de revisar en la TV; no aporta
   en una app de este tamaño. Descartado.
3. **Sin servicio, reproducir directo desde Apple.** Apple redirige a una
   conexión segura firmada por su propia autoridad, que las TV no aceptan, y sus
   archivos traen el índice al final, lo que en Tizen 5.0 obliga a bajar el
   video entero antes de ver la primera imagen. Solo sirve como respaldo.

## Diseño

### Pantalla

```
┌────────────────────────────────────────────────┐
│                                                │
│              (video a pantalla completa)       │
│                                                │
│  Nueva York, de noche                  21:47   │
└────────────────────────────────────────────────┘
```

- Al abrir: fondo negro con "Highdrift" en letra tenue hasta que parte el
  primer video. Luego, solo el video.
- Nombre del lugar abajo a la izquierda unos 5 s al comenzar cada video, y se
  desvanece. Se puede apagar en el menú.
- Reloj abajo a la derecha, tenue, apagado por defecto. Formato según el idioma.
- Paso entre videos: la imagen se oscurece suavemente justo antes del cambio y
  se aclara con el video nuevo, así el negro corto parece intencional.

### Teclas (con video en pantalla)

| Tecla | Acción |
|---|---|
| OK | abre el menú |
| Flecha derecha | video siguiente |
| Flecha izquierda | video anterior (el último visto) |
| Volumen y silencio | los maneja la TV; no salen |
| Cualquier otra (incluidas Volver y Salir) | sale de la app |

Decisión del dueño: las flechas izquierda y derecha cambian de video.
Llamada del diseño: flechas arriba y abajo también salen (no tienen otra
función con el menú cerrado).

### Menú

Panel angosto a la derecha, semitransparente; el video sigue corriendo detrás.

```
                         ┌──────────────────────┐
                         │ Siguiente video      │
                         │ No mostrar este video│
                         │ Categorías        ›  │
                         │ Calidad:  Automática │
                         │ Reloj:    Apagado    │
                         │ Nombre del lugar: Sí │
                         │ Temporizador: Nunca  │
                         │ Idioma:   Español    │
                         │ Mostrar ocultos (3)  │
                         │ Acerca de            │
                         │ Salir                │
                         └──────────────────────┘
```

- Arriba/abajo mueve, OK elige o cambia el valor, Volver cierra (o vuelve del
  submenú de Categorías). Se cierra solo a los 10 s sin teclas.
- Categorías: las que traiga el catálogo de Apple; se marcan una o varias. Si
  el usuario desmarca todas, se vuelve a "todas".
- Calidad: Automática (4K si la TV puede, si no calidad normal) o Normal.
- Idioma: parte en el de la TV si es español; si no, inglés.
- Acerca de: versión de la app, versión del servicio y calidad en uso.
- Todo lo elegido se recuerda entre usos.

### Errores

- Sin internet o sin respuesta de Apple: mensaje centrado "Sin conexión.
  Reintentando…", reintento automático, protector de la TV encendido mientras
  tanto.
- Un video que falla se salta y se pasa al siguiente; si fallan varios seguidos,
  se muestra el mensaje de error.
- Si el servicio no arranca, la app usa los enlaces directos que la TV acepte.

### Funciones adicionales (aprobadas por el dueño)

1. Orden aleatorio sin repetir hasta haber visto todos los de las categorías
   elegidas.
2. "No mostrar este video" en el menú, y "Mostrar ocultos" para recuperarlos.
   Llamada del diseño: ocultar pasa enseguida al siguiente video; "Mostrar
   ocultos" los recupera todos juntos y solo aparece si hay alguno.
3. Temporizador: cerrar la app después de 30 min, 1 h o 2 h (por defecto:
   nunca), devolviendo la TV a su protector. Llamada del diseño: cuenta desde
   que se abre la app o se cambia el valor.

Para después, fuera de esta versión: repetir el video actual y preferir videos
de día o de noche según la hora.

## Compatibilidad

- Un solo paquete para todas las versiones; la versión mínima declarada será la
  más baja que permitan las funciones de Tizen que se usen (el constructor la
  determina y la documenta).
- Cada función de la TV se comprueba antes de usarla; si falta, la app sigue sin
  ella (sin 4K, sin servicio, sin reloj del sistema) en vez de fallar.
- El servicio se inicia por la vía que acepte cada TV (una para TV nuevas, otra
  para antiguas) y la app confirma que respondió antes de usarlo.

## Rapidez (metas medibles en las TV de prueba)

- Referencia, medida el 16-dic-2026 con la app que se usaba antes, desde que se
  abre hasta que parte el video: unos 7 s en Tizen 5.0 y 3 a 4 s en Tizen 10.
- Meta, con internet normal y el catálogo ya guardado de un uso
  anterior: menos de 5 s en Tizen 5.0 y menos de 3 s en Tizen 10. Se mide igual
  que la referencia. No bajar de 3 s en Tizen 10 no es un fracaso: se informa
  cuánto dio.
- Paso entre videos con un negro muy corto y sin imagen congelada: el siguiente
  se prepara mientras corre el actual, en un segundo reproductor de Samsung con
  `PREBUFFER_MODE` en 0. Medido en la prueba chica: cerca de 0,3 s en Tizen 10 y
  0,9 s en Tizen 5.0. Respaldo: un solo reproductor con el último cuadro quieto.
- Menú y flechas responden en menos de 0,2 s.
- El catálogo se guarda en la TV y se renueva en segundo plano; nunca bloquea el
  primer video.

## Servicio de videos

- La base es `propio/service-relay.js`, código propio completo. Se le cambian
  nombre, puerto e ID, y se agrega la versión en `/ready`.
- `propio/js-relay.js`, también propio, se reescribe: es la parte de la app que
  inicia el servicio y comprueba que responda.
- `propio/` se elimina cuando ambos estén en su lugar definitivo.
- Puerto propio, solo 127.0.0.1, ID de app propio.
- `/ready` responde con su versión; la app reemplaza un servicio de otra
  versión.
- Solo deja pasar rutas de videos de Apple y el archivo del catálogo de Apple;
  nada más. Llamada del diseño: el catálogo también pasa por el servicio si la
  TV no lo puede pedir directo (el constructor verifica en ambas TV). Sin
  servicio, la app usa el catálogo guardado de un uso anterior; si no hay
  ninguno, muestra "Sin conexión. Reintentando…".

### Lo ya resuelto en las TV, que se conserva

Cada punto lleva su prueba automática antes de tocar el código:

- Node 4 corta una conexión callada a los 2 minutos: `server.setTimeout(0)`.
- Apple corta los videos que esperan: se continúa desde el mismo byte, y solo
  cuando el reproductor vuelve a leer.
- En Tizen 10 el agente compartido abandona a los 5 segundos: `agent: false`.
- Si falla la lectura del índice, se reintenta una vez y después se responde
  502; nunca se entrega un archivo a medias.
- El siguiente video aguanta más de 8 minutos preparado antes de empezar.

## Primer paso: prueba chica del paso entre videos

Antes de construir el resto, una app mínima y desechable, con ID y puerto
propios, comprueba en ambas TV:

- que un video pase al siguiente sin negro;
- que el siguiente parta bien después de más de 8 minutos preparado.

Se pide permiso antes de usar cada TV, una a la vez. Si la TV con Tizen 5.0 no
puede, se le propone al dueño la mejor alternativa con lo visto en la prueba, y
no se sigue hasta que decida. El resultado define el reproductor.

## Terminado

- Todas las pruebas en verde en el Mac.
- En ambas TV: inicio, paso natural entre videos, más de 10 min seguidos, menú y
  flechas, apagar y encender la TV, salida con el protector de vuelta.
- Comparación automática final que confirme que no hay código copiado: un
  script compara los archivos de Highdrift con los de la app aérea que se usaba
  antes y muestra solo un puntaje de parecido y la cantidad de líneas iguales,
  nunca el código ajeno. El servicio de videos propio se instaló también en esa
  app, así que se descuenta: de lo contrario aparecería como copia. El dueño
  aprueba correrlo.
- Nada en el repositorio que identifique al dueño, su red o su equipo.

## Lo que queda al constructor

- Reproductor: decidido tras la prueba chica, el de Samsung en ambas TV.
- Formato del catálogo de Apple, cómo leerlo y cómo traducir nombres y
  categorías.
- Número de puerto, ID de la app y del servicio, versión mínima de Tizen.
- Organización de archivos y herramientas de prueba en el Mac.
