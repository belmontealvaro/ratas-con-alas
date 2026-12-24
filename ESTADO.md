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

### 2026-12-24 (revisión a fondo)
- Revisión completa por áreas: jugador, personajes, misiones, interfaz, mapas y gráficos.
- Vuelo: ya no sale despedida al bajar en picado ni atraviesa barandillas con pocos fps; cámara más estable junto a muros.
- Colisiones ajustadas a la forma en iglesia, estatua, quiosco, árboles, toldos, mesas, placas y arcos.
- Palomas, vecinos, coches y gato: no atraviesan edificios, no se atascan y esquivan obstáculos; la bandada vuela contigo.
- Misiones que contaban mal, partidas dañadas que impedían arrancar y «Reiniciar progreso», arreglados; más indicadores.
- Caca precisa a cualquier fps y mira que tiene en cuenta el movimiento.
- Menús sin solapes, errores de arranque explicados y aviso en móvil.
- Ultra y Alto: brillos nocturnos, nubes, lluvia, rótulos tapados, sombra de nubes y copas de árbol.

## Fallos conocidos
- Clásico: el pie de las palomas patina un poco al andar.
- Quedan balcones, toldos y cornisas de esquina metidos en parte en la casa vecina.
- Ultra: la sombra de las nubes no coincide con las que se ven; los charcos reflejan el cielo, no los edificios.
- Ultra: las tres carrocerías de coche se parecen; en el borde de las copas la paloma puede flotar.
- La primera carga en Alto y Ultra tarda unos 20 s.
- Las personas siguen los caminos del mapa y esquivan postes y gente, pero alguna roza un poste.

## Pendiente
- Interior de los edificios, si se quiere (ahora solo se entra al patio y al zaguán).
- Modo captura (`?captura=1`) y Three.js en `lib/` en vez de CDN.
