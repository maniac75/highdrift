# Highdrift 0.2.0: radios, duración de los videos e idiomas (diseño corto)

> Diseño de la versión 0.2.0, tal como se escribió el 16-dic-2026. No se mantiene al día: las radios cambiaron después. Lo que hace hoy está en el README.

## Para qué
Los videos de Apple no traen sonido. Highdrift debe tener música propia mientras pasan los videos, sin depender de otra app y sin cuentas.

## Qué se probó
En una TV con Tizen 5.0, la más antigua, una versión de prueba aparte tocó una radio de 128 kbps junto a los videos 4K: sonó y no se cortó en los cambios de video (16-dic-2026). Tizen 10 se prueba solo con la versión lista, antes de publicarla (16-dic-2026).

## Enfoques
- Conectar Spotify o Tidal dentro de la app: descartado. Spotify limita a 5 usuarios las apps que no son socias, y Tidal no deja reproducir canciones completas desde otras apps.
- Que suene la app de música del usuario detrás: descartado, porque no sería una función de Highdrift.
- Un buscador de miles de radios: descartado; incómodo con el control remoto y sin forma de revisar cada radio.
- **Elegido: una lista corta de radios gratuitas, revisadas una por una** (16-dic-2026).

## Cómo funciona
- En el menú, "Música". Apagada por defecto. Al activarla se elige una radio de la lista.
- Volumen: el de la TV. La app recuerda la radio elegida.
- Varias radios tardan 9 a 14 s en partir: al elegir una, se muestra su nombre con "Cargando…" hasta que suena.
- Al empezar a sonar, el nombre de la radio aparece unos segundos junto al nombre del lugar.
- Si la radio falla o no hay internet, los videos siguen en silencio y la radio reintenta sola.
- Al salir de la app o al apagarse por el temporizador, la música se detiene.
- Solo señales livianas: 128 kbps o menos.

## Lista de radios
Resultado en Tizen 5.0, segundos hasta sonar, sin cortes:

| Radio | Estilo | Estado |
|-------|--------|--------|
| Ambient Sleeping Pill | meditación, para dormir, sin ritmo | queda (1,6 s) |
| a.m. ambient | ambiental luminosa, de día | queda (2,3 s) |
| ChillTrax | chill out | queda (1,8 s, con cifrado) |
| Radio Swiss Jazz | jazz | queda (11 s con AAC 96; 13 s con 192) |
| Radio Swiss Classic | clásica | queda (10,9 s con AAC 96; 12,9 s con 192) |
| Ambient Modern | ambiental | queda (1,7 s) |
| KEXP | rock alternativo, con locutores | queda (9,2 s con AAC 64; 10,5 s con 160) |
| Rock & Soul Ichiban (WFMU) | rock and roll y soul antiguos | queda (13,5 s, MP3 128) |
| Choice Classic Rock | rock clásico 60-80, sin avisos | entra (MP3 128 con cifrado), por probar en la TV |
| Radio Swiss Pop | pop tranquilo | queda (13,2 s con 192; se usa AAC 96, por confirmar en la TV) |

Todas publican sus enlaces para otros reproductores, salvo Choice Classic Rock: no publica un enlace, pero su dueño cuenta en su página (29-jun-2026) que la radio está en varias apps de radio y que la suma a las que va conociendo. Más calidad no parte antes, así que se usan las señales livianas.

Fuera de la lista: Radio Paradise (sus cuatro canales llegan muy lento; dos no sonaron en 30 s), StillStream (cerró en 2024), SomaFM (pide expresamente que no se enlace, por el costo de sus derechos) y Radio France (sus condiciones prohíben usar sus contenidos fuera de sus sitios).

## Duración de cada video (aprobado)
- En el menú, "Duración del video": Completo (por defecto), 1, 2, 3, 5 o 10 minutos. Al cumplirse, pasa al siguiente.
- Los 114 videos medidos duran entre 1 y 15 minutos (mediana 5). Si el video termina antes del tiempo elegido, pasa al siguiente; no se repite.
- El tiempo cuenta desde que el video se ve. Si se cambia la opción a mitad de un video, se cuenta desde que ese video empezó.

## Más idiomas (aprobado)
- Se suman portugués de Brasil, francés, alemán e italiano a español e inglés. Al abrirla por primera vez usa el idioma de la TV si es uno de los seis; si no, inglés.
- Los nombres de lugares y categorías salen de los textos que publica Apple. Los textos del menú los traduce Claude; ningún hablante nativo los ha revisado.
- El servicio de la TV debe entregar los seis idiomas, así que también cambia de versión.

## Sin decidir
- Si la lista crece después, cada radio nueva se revisa igual.

## Queda al constructor
Dónde va el código de la radio, cómo se guarda la elección y el texto exacto del menú en los seis idiomas, siguiendo las reglas del proyecto (ES5, prueba primero).
