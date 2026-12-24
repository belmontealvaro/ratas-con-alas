# Ratas con Alas — simulador de paloma en 3D

**▶ Jugar:** https://belmontealvaro.github.io/ratas-con-alas/

![Ratas con Alas](media/portada.png)

Juego de navegador (teclado y ratón) hecho con Three.js y módulos ES, sin paso de compilación.
Para jugar en local: `python servidor.py` y abre http://localhost:8771.

## Controles

| Tecla | Acción |
|---|---|
| W A S D | Andar / dirigir el vuelo |
| Ratón | Mirar. En vuelo, mirar arriba/abajo hace subir/bajar |
| Mayús | Correr · turbo en vuelo |
| Espacio | Despegar · aletear para subir |
| C / Z | Bajar en picado |
| F · clic izquierdo | Cagar (la mira blanca indica dónde caerá; roja = diana) |
| E · clic derecho | Comer, coger, beber, tocar la campana, rebuscar, cortejar |
| G | Soltar lo que llevas en el pico |
| Q | Arrullar (las palomas cercanas te siguen) |
| X | Sentarse (recupera energía más rápido) |
| Rueda | Zoom de cámara |
| L / N | Lluvia sí o no / minimapa |
| H / P / M / Esc | Ayuda / modo foto / silencio / pausa |

## Mapas

Se eligen en el menú y cada uno guarda su propio progreso (`?mapa=plaza` o `?mapa=residencia` en la URL también vale):

- **La plaza**: la plaza del pueblo, con su iglesia y su campanario.
- **La residencia**: el patio andaluz de una residencia de estudiantes, con la residencia de mayores y el hospital de al lado.

## Gráficos

Se eligen en el menú (o con `?graficos=clasico|alto|ultra`) y la página se recarga:

- **Clásico**: el aspecto original, dibujado por código. No descarga nada extra.
- **Alto** y **Ultra**: texturas fotográficas, cielo físico, sombras en cascada, personas con esqueleto, paloma con plumas y vegetación con viento.

Los niveles están en `js/data/calidad.js`. Cada pieza vive en `js/graficos/<pieza>/` y exporta `preparar(Q)`; si una falla, esa parte se ve en clásico. Para depurar una sola: `?graficos=ultra&solo=paloma`.

## Estructura

```
index.html            HUD y menús (DOM) + importmap de three
css/style.css         estilos de la interfaz
js/
  main.js             arranque
  config.js           ★ TODOS los números ajustables, objetos y frases
  core/
    Game.js           orquestador: crea sistemas y los actualiza en orden (lista SYSTEMS)
    EventBus.js       eventos entre sistemas (on/emit)
    Input.js          teclado/ratón; mapa de teclas en BINDINGS
    utils.js          helpers de matemáticas, mallas y texturas
  world/
    World.js          monta el escenario con "builders" y fusiona mallas estáticas
    layout.js         reexporta los datos del mapa elegido
    mapas/            ★ un archivo por mapa (datos puros): plaza, residencia · index.js elige · caminos.js ayuda con el grafo
    Physics.js        colisiones: cajas, cilindros y anillos con tapa posable · Rayos.js los rayos
    Perches.js        posaderos en altura para la IA
    textures.js       texturas procedurales (canvas)
    builders/         ground, buildings, church, fountain, statue, props, cafe (plaza)
    builders/residencia/  terreno, residencia, patio, fuente, mayores, hospital, mural, entorno, mobiliario, piezas
  entities/
    PigeonModel.js    malla y animación de paloma (jugador y NPC)
    Player.js         controlador de la paloma del jugador (jugador/vuelo.js y jugador/acciones.js)
    NpcPigeons.js     gestor de la bandada · palomas/ tiene la IA y el vuelo de cada una
    HumanModel.js     malla y animación de humano
    humans/
      Humans.js       gestor: crea a todos a partir de los roles
      caminos.js      rutas por el grafo del mapa
      Human.js        lo común: andar, reaccionar a la caca, paraguas, globo, cabeza posable
      roles/          ★ un archivo por rol: walker, kid, feeder, reader, diner, tourist, busker, director
    Cars.js           coches con recorrido y frenado
    Cats.js           el gato que acecha
  graficos/             ★ piezas realistas: superficies, fachadas, cielo, paloma, persona, vegetacion, vehiculos
    registro.js         nivel elegido (Q) y piezas cargadas (G) · calentar.js precompila sombreadores
  systems/
    DayCycle.js       sol, cielo, farolas, ventanas encendidas
    Weather.js        nubes y lluvia (tecla L)
    Nest.js           el nido del campanario (ramitas)
    PostFX.js         resplandor, viñeta y color (opción «Efectos de luz»)
    Items.js          objetos sueltos (migas, cruasanes…)
    PoopSystem.js     proyectiles, manchas y mira
    CameraRig.js      cámara en tercera persona con colisión
    Missions.js       progreso y guardado de misiones
    Audio.js          sonidos sintetizados con WebAudio
    FX.js             partículas, plumas, corazones
  data/missions.js    ★ misiones de la plaza (datos)
  data/misiones-residencia.js  ★ misiones de la residencia
  ui/HUD.js           marcador, misiones, indicador de objetivo, menús
  ui/Indicador.js     flecha hacia el objetivo de la misión
  ui/Bubbles.js       bocadillos y puntos flotantes
  ui/Minimap.js       minimapa
```

## Cómo ampliar

- **Nuevo mapa**: copia `js/world/mapas/residencia.js` (medidas, caminos, zonas de la IA, minimapa y textos), regístralo en `mapas/index.js`, crea sus builders en `builders/<mapa>/` y elígelos en `World.js`. Los builders deben dejar en `ctx.anchors`: `fountain`, `belfry` (dónde va el nido), `highestPoint`, `benches`, `cafeTables` y `statue` o `foco`. Los muros solo pueden ser cajas alineadas con los ejes o cilindros.
- **Ajustar el juego**: casi todo está en `js/config.js` (velocidades, energía, número de NPCs, duración del día…).
- **Nueva misión**: añade una entrada en `js/data/missions.js`. Usa un `event` del bus (ver abajo) con un `filter`, o un `check(game)` que se sondea cada frame. Con `distinto(e, game)`, que devuelve una clave, lo mismo no cuenta dos veces; con `valor(game)` el contador sigue un número que sube y baja.
- **Nuevo objeto en el escenario**: crea un builder en `js/world/builders/` (recibe `ctx`), y añádelo a `BUILDERS` en `World.js`. Con `ctx.solid(mesh, 'etiqueta')` cualquier malla pasa a ser sólida y posable. Con `ctx.interactable({...})` responde a la tecla E. Marca con `userData.dynamic = true` lo que se anime (para que no se fusione).
- **Nuevo objeto comible/cogible**: añade el tipo en `ITEM_TYPES` (config) y su forma en `MESHES` (`systems/Items.js`).
- **Nuevo sistema** (p. ej. lluvia): clase con `constructor(game)` y `update(dt)`, y regístrala en `SYSTEMS` (`core/Game.js`). Queda accesible como `game.<nombre>`.
- **Nuevo rol de humano**: crea `js/entities/humans/roles/<rol>.js` (con `spawn(mgr)` y `update(h, dt)`) y regístralo en `roles/index.js`. El comentario de ese archivo explica todas las opciones.
- **Cosas a las que se puede cagar**: empuja a `game.targets` un objeto `{ kind, hit(p), onSplat(p) }`.
- **Superficies móviles** (cabezas, techos de coche): empuja a `game.platforms` `{ tag, topAt(x,z,yMax), delta, onLand }`.

### Eventos del bus

`eat, pickup, drop, poop, splat, land, takeoff, bathe, drink, coo, court, bell, rummage, binned, steal, deliver, photobomb, balloon, tip, timbre, director, nest-twig, nest-built, combo, ride, ride-car, cat-catch, cat-miss, cat-scared, bonk, feeder-throw, score, mission, toast`

### Robustez

Cada sistema se actualiza dentro de un `try/catch`: si uno falla, se registra en consola y el resto del juego sigue. Lo mismo para cada NPC, humano, gato y para cada sonido. `window.__game` da acceso a todo desde la consola para depurar (p. ej. `__game.day.setHour(22)` o `__game.player.teleport(0, 20, 0)`).

## Créditos

Los contornos de los edificios del mapa de la residencia parten de datos de © colaboradores de OpenStreetMap (ODbL). El aspecto clásico, el mural y los sonidos están generados por código.

Los gráficos realistas usan recursos libres que conservan su propia licencia, detallados en `assets/*/CREDITOS.md`: texturas y modelos CC0 de Poly Haven y ambientCG, y avatares de Microsoft Rocketbox (MIT, aviso en `assets/persona/LICENSE-rocketbox.txt`).

## Licencia

Código público bajo la licencia [PolyForm Noncommercial 1.0.0](LICENSE.md): puedes jugarlo, estudiarlo, modificarlo y compartirlo, pero no usarlo con fines comerciales (nada de venderlo, cobrar por él, meterle anuncios ni publicarlo en tiendas de pago). Las copias deben conservar el aviso de autoría y la licencia.

© 2026 Álvaro Belmonte. Para cualquier uso comercial hace falta permiso expreso del autor.
