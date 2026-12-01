# Ratas con Alas — simulador de paloma en 3D

**▶ Jugar:** https://belmontealvaro.github.io/ratas-con-alas/

![Ratas con Alas](media/portada.png)

Juego de navegador (teclado y ratón) hecho con Three.js y módulos ES, sin paso de compilación.
Abre `index.html` desde cualquier servidor estático (`python3 -m http.server`) y a jugar.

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
| H / P / M / Esc | Ayuda / modo foto / silencio / pausa |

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
    layout.js         ★ dónde está cada cosa (datos puros) + grafo de caminos peatonales
    Physics.js        colisiones: cajas, cilindros y anillos con tapa posable
    Perches.js        posaderos en altura para la IA
    textures.js       texturas procedurales (canvas)
    builders/         ground, buildings, church, fountain, statue, props, cafe
  entities/
    PigeonModel.js    malla y animación de paloma (jugador y NPC)
    Player.js         controlador de la paloma del jugador
    NpcPigeons.js     bandada con IA (comer, huir, posarse, seguir, cortejo)
    HumanModel.js     malla y animación de humano
    humans/
      Humans.js       gestor: crea a todos a partir de los roles
      Human.js        lo común: andar, reaccionar a la caca, paraguas, globo, cabeza posable
      roles/          ★ un archivo por rol: walker, kid, feeder, reader, diner, tourist, busker
    Cars.js           coches con recorrido y frenado
    Cats.js           el gato que acecha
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
  data/missions.js    ★ lista de misiones (datos)
  ui/HUD.js           marcador, misiones, indicador de objetivo, menús
  ui/Bubbles.js       bocadillos y puntos flotantes
  ui/Minimap.js       minimapa
```

## Cómo ampliar

- **Ajustar el juego**: casi todo está en `js/config.js` (velocidades, energía, número de NPCs, duración del día…).
- **Nueva misión**: añade una entrada en `js/data/missions.js`. Usa un `event` del bus (ver abajo) con un `filter`, o un `check(game)` que se sondea cada frame.
- **Nuevo objeto en el escenario**: crea un builder en `js/world/builders/` (recibe `ctx`), y añádelo a `BUILDERS` en `World.js`. Con `ctx.solid(mesh, 'etiqueta')` cualquier malla pasa a ser sólida y posable. Con `ctx.interactable({...})` responde a la tecla E. Marca con `userData.dynamic = true` lo que se anime (para que no se fusione).
- **Nuevo objeto comible/cogible**: añade el tipo en `ITEM_TYPES` (config) y su forma en `MESHES` (`systems/Items.js`).
- **Nuevo sistema** (p. ej. lluvia): clase con `constructor(game)` y `update(dt)`, y regístrala en `SYSTEMS` (`core/Game.js`). Queda accesible como `game.<nombre>`.
- **Nuevo rol de humano**: crea `js/entities/humans/roles/<rol>.js` (con `spawn(mgr)` y `update(h, dt)`) y regístralo en `roles/index.js`. El comentario de ese archivo explica todas las opciones.
- **Cosas a las que se puede cagar**: empuja a `game.targets` un objeto `{ kind, hit(p), onSplat(p) }`.
- **Superficies móviles** (cabezas, techos de coche): empuja a `game.platforms` `{ tag, topAt(x,z,yMax), delta, onLand }`.

### Eventos del bus

`eat, pickup, drop, poop, splat, land, takeoff, bathe, drink, coo, court, bell, rummage, binned, steal, deliver, photobomb, balloon, tip, nest-twig, nest-built, combo, ride, ride-car, cat-catch, cat-miss, cat-scared, bonk, feeder-throw, score, mission, toast`

### Robustez

Cada sistema se actualiza dentro de un `try/catch`: si uno falla, se registra en consola y el resto del juego sigue. Lo mismo para cada NPC, humano, gato y para cada sonido. `window.__game` da acceso a todo desde la consola para depurar (p. ej. `__game.day.setHour(22)` o `__game.player.teleport(0, 20, 0)`).
