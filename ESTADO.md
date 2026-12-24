# Estado

**Estado:** en desarrollo · versión 0.5 alfa (mapa «La residencia» en construcción)

## Sesiones

### 2026-12-23 (rama `mapa-residencia`)
- Segundo mapa, «La residencia»: patio, residencia de mayores, hospital, mural, aparcamiento, parque y calles.
- Selector de mapa en el menú; cada mapa guarda su progreso.
- El director: ronda por el patio, protesta y sale al llamar al timbre.
- 35 misiones para el mapa nuevo (8 propias).
- Los datos de cada mapa viven en `js/world/mapas/`; la lógica ya no depende de la plaza.
- Licencia y `.gitignore`.

### 2026-12-23 (rama `graficos-realistas`)
- Niveles de gráficos Clásico, Alto y Ultra, elegibles en el menú.
- Ultra y Alto: materiales fotográficos, fachadas con relieve, cielo y luz físicos, paloma, gato, personas, vegetación, coches y mobiliario realistas (39 MB en `assets/`).
- Sombreadores precompilados en paralelo al arrancar.
- `servidor.py` para jugar en local.

### 2026-12-24 (rama `graficos-realistas`)
- Los turistas van de monumento en monumento y tiran ráfagas de tres fotos con destello (antes, casi nunca hacían fotos).

## Fallos conocidos
- Ultra: las nubes no dan sombra en el suelo y los charcos reflejan el cielo, no los edificios.
- Ultra: las tres carrocerías de coche se parecen; la copa de los árboles por dentro es oscura.
- La primera carga en Alto y Ultra tarda 10-20 s.
- Las personas no chocan con muros: siguen los caminos del mapa.

## Pendiente
- Interior de los edificios, si se quiere (ahora solo se entra al patio y al zaguán).
- Modo captura (`?captura=1`) y Three.js en `lib/` en vez de CDN.
