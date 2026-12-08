# Guía de Actualización Anual (2027 y siguientes)

En España, las **Órdenes de Vedas de pesca continental** se publican cada año (entre diciembre y marzo) en los Boletines Oficiales de las 17 Comunidades Autónomas y las 3 Diputaciones Forales del País Vasco.

Esta aplicación está diseñada para que actualizarla a **2027** (o cualquier año futuro) te lleve unos minutos y puedas hacerlo de forma repetible sin tocar el código de la interfaz.

---

## Arquitectura de los datos

1. **Comunidades con GIS oficial en abierto (`data/synced/`)**
   - **Castilla y León** (`idecyl.jcyl.es` WFS — ~2.354 tramos)
   - **Navarra** (`idena.navarra.es` WFS — ~584 tramos)
   - **Castilla-La Mancha** (`services-eu1.arcgis.com` JCCM — ~602 tramos)
   - Se actualizan automáticamente ejecutando `scripts/sync_gis.py`.

2. **Comunidades con catálogo curado (`data/manual_ccaa_2026/`)**
   - Asturias, Galicia, Cantabria, País Vasco, Aragón, Cataluña, La Rioja, Madrid, Extremadura, Andalucía, Comunidad Valenciana y Murcia.
   - Guardadas en archivos JSON individuales muy fáciles de editar o regenerar a partir del PDF del boletín oficial de 2027.

3. **Festivos nacionales (`data/holidays.json`)**
   - Necesarios para saber cuándo un día inhábil habitual (ej. lunes en Galicia o jueves en Asturias/Madrid) pasa a ser hábil por ser festivo (por ejemplo, Jueves Santo).

---

## Paso a paso para actualizar a 2027

### Paso 1: Re-sincronizar los servicios GIS oficiales
Cuando las comunidades publiquen las capas de 2027 (normalmente entre febrero y marzo), ejecuta:

```bash
python scripts/sync_gis.py --year 2027
```

*(Si quieres probar primero solo una comunidad, usa `--only cyl` o `--only navarra` o `--only clm`.)*

> **Nota:** Muchas fechas de Castilla y León vienen expresadas como `"Tercer sábado de marzo"` o `"Último sábado de marzo"`. El script `scripts/date_parser.py` las calcula matemáticamente para 2027 automáticamente.

### Paso 2: Añadir los festivos de 2027
Abre `data/holidays.json` y añade la clave `"2027"` dentro de `"years"` con los festivos nacionales de 2027 (especialmente **Jueves Santo**, **Viernes Santo**, **1 de mayo**, **15 de agosto**, **12 de octubre**, etc.).

### Paso 3: Actualizar las normativas y catálogos de 2027
1. Copia o edita `data/ccaa_meta_2026.json` -> `data/ccaa_meta_2027.json` actualizando los nombres de las órdenes (ej. `Orden ... 2027`) y sus resúmenes.
2. Copia `data/manual_ccaa_2026/` -> `data/manual_ccaa_2027/` y actualiza las fechas en cada archivo JSON.
   - Si usas expresiones relativas como `"startExpr": "Tercer domingo de marzo"`, se recalcularán solas al construir el dataset.
   - Si una fecha es fija nueva en 2027 (ej. apertura de Cataluña o La Rioja), cambia `startDate` y `endDate` (formato `YYYY-MM-DD`).

#### Plantilla de prompt para actualizar una CCAA desde el PDF del Boletín 2027
Cuando salga el PDF oficial del BOA, BOPA, DOG, BOC, etc. de 2027, puedes pasárselo a tu asistente con este prompt:

> *"Adjunto la Orden de Vedas de Pesca 2027 de [COMUNIDAD AUTÓNOMA] y el archivo actual `data/manual_ccaa_2026/[ccaa].json`. Actualiza las fechas `startDate`/`endDate`, `periods`, días inhábiles (`allowedDaysSM` / `allowedDaysCM`), tallas mínimas, cupos y `notes` manteniendo exactamente el mismo esquema JSON y añadiendo cualquier tramo nuevo relevante que aparezca en el boletín de 2027."*

### Paso 4: Reconstruir y validar el dataset
Ejecuta:

```bash
python scripts/build_dataset.py --year 2027
python scripts/validate_data.py --year 2027
```

*Nota:* si cambias el nombre del archivo final a `tramos_2027.geojson`, actualiza las rutas `/data/tramos_2026.geojson` y `/data/meta_2026.json` en `src/App.tsx` (o sustituye los archivos manteniendo el nombre de producción).

### Paso 5: Compilar y publicar la PWA
```bash
npm test
npm run build
```
Despliega la carpeta `dist/` en **Cloudflare Pages**, **Vercel** o **Netlify** (todos tienen plan gratuito). Al abrir la app instalada en tu móvil, el Service Worker de la PWA descargará automáticamente los datos de la nueva temporada.
