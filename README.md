# PescaMapa España · Vedas y Tramos 2026

Aplicación web progresiva (**PWA**) diseñada para móvil para consultar sobre el mapa los tramos de pesca continental en toda España, saber si son **aguas trucheras**, sus **periodos hábiles** (incluidos tramos con 2 periodos en el año), **días inhábiles / festivos**, si requieren **permiso**, y consultar un **glosario integrado** (`AREC`, `EDS`, `ZPC`, `AAL`, etc.).

## Cobertura de datos (Temporada 2026)

- **3.591 tramos** en toda España peninsular:
  - **GIS oficial sincronizado en directo**: Castilla y León (IDECyL WFS), Navarra (IDENA WFS) y Castilla-La Mancha (ArcGIS JCCM).
  - **Catálogo verificado 2026**: Asturias, Galicia, Cantabria, País Vasco (Álava, Bizkaia, Gipuzkoa), Aragón, Cataluña, La Rioja, Comunidad de Madrid, Extremadura, Andalucía, Comunidad Valenciana y Región de Murcia.

> **Aviso legal:** Esta aplicación es una herramienta de ayuda. Ante cualquier duda o sanción, el único documento con validez jurídica es la **Orden de Vedas vigente** publicada en el Boletín Oficial de la comunidad autónoma correspondiente.

## Uso en desarrollo y en el móvil

```bash
# 1. Instalar dependencias
npm install

# 2. Arrancar en modo desarrollo accesible desde el móvil en tu misma red Wi-Fi
npm run dev -- --host
```

Abre en Safari (iPhone) o Chrome (Android) la URL de red local que muestra Vite (por ejemplo `http://192.168.1.X:5173`) y pulsa **"Añadir a pantalla de inicio"** / **"Instalar aplicación"** para usarla como app nativa con soporte offline.

## Scripts útiles

- `npm test` — Ejecuta los tests unitarios del motor de vedas y filtros (`vitest`).
- `npm run build` — Compila TypeScript y genera el paquete PWA en `dist/`.
- `npm run sync:gis` — Descarga de nuevo las capas WFS/ArcGIS oficiales.
- `npm run build:data` — Regenera `public/data/tramos_2026.geojson` y valida el dataset.

Consulta [ACTUALIZACION_ANUAL.md](ACTUALIZACION_ANUAL.md) para ver cómo actualizar la aplicación cuando salgan las normativas de **2027**.
