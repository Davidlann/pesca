import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Layers, LocateFixed, Info } from 'lucide-react';
import type { FishingStretchFeature, StretchEvaluation } from '../types/fishing';
import { isStatusOpen } from '../lib/regulations';

type BasemapId = 'ign' | 'topo' | 'sat' | 'osm';

interface FishingMapProps {
  features: FishingStretchFeature[];
  matchCount?: number;
  evalMap: Map<string, StretchEvaluation>;
  selectedId: string | null;
  flyTo: { center: [number, number]; zoom?: number; ts: number } | null;
  fitBounds: { bounds: [[number, number], [number, number]]; ts: number } | null;
  userCoords: [number, number] | null;
  onSelectStretch: (id: string) => void;
  onLocateUser: () => void;
}

const BASEMAPS: Record<BasemapId, { label: string; tiles: string[]; attribution: string }> = {
  ign: {
    label: 'IGN Base',
    tiles: [
      'https://www.ign.es/wmts/ign-base?layer=IGNBaseTodo&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}',
    ],
    attribution: '© Instituto Geográfico Nacional (IGN)',
  },
  topo: {
    label: 'IGN Topo',
    tiles: [
      'https://www.ign.es/wmts/mapa-raster?layer=MTN&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}',
    ],
    attribution: '© IGN · MTN',
  },
  sat: {
    label: 'Satélite',
    tiles: [
      'https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}',
    ],
    attribution: '© PNOA · IGN España',
  },
  osm: {
    label: 'OSM',
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
  },
};

function getStretchEndpoints(geom: FishingStretchFeature['geometry']): [[number, number], [number, number]] | null {
  if (geom.type === 'LineString') {
    const pts = geom.coordinates as number[][];
    if (pts.length >= 2) {
      return [
        [pts[0][0], pts[0][1]],
        [pts[pts.length - 1][0], pts[pts.length - 1][1]],
      ];
    }
  } else if (geom.type === 'MultiLineString') {
    const lines = geom.coordinates as number[][][];
    if (lines.length >= 1 && lines[0].length >= 1) {
      const firstLine = lines[0];
      const lastLine = lines[lines.length - 1];
      if (lastLine.length >= 1) {
        return [
          [firstLine[0][0], firstLine[0][1]],
          [lastLine[lastLine.length - 1][0], lastLine[lastLine.length - 1][1]],
        ];
      }
    }
  }
  return null;
}

function getLineTotalLength(pts: number[][]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return total;
}

function getLineMidpoint(pts: number[][]): [number, number] | null {
  if (pts.length === 0) return null;
  if (pts.length === 1) return [pts[0][0], pts[0][1]];
  const total = getLineTotalLength(pts);
  if (total === 0) return [pts[0][0], pts[0][1]];
  const half = total / 2;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const seg = Math.hypot(dx, dy);
    if (acc + seg >= half && seg > 0) {
      const t = (half - acc) / seg;
      return [pts[i - 1][0] + dx * t, pts[i - 1][1] + dy * t];
    }
    acc += seg;
  }
  const mid = pts[Math.floor(pts.length / 2)];
  return [mid[0], mid[1]];
}

function getStretchMidpoint(geom: FishingStretchFeature['geometry']): [number, number] | null {
  if (geom.type === 'LineString') {
    return getLineMidpoint(geom.coordinates as number[][]);
  }
  if (geom.type === 'MultiLineString') {
    const lines = geom.coordinates as number[][][];
    if (lines.length === 0) return null;
    let bestLine = lines[0];
    let bestLen = getLineTotalLength(bestLine);
    for (let i = 1; i < lines.length; i++) {
      const len = getLineTotalLength(lines[i]);
      if (len > bestLen) {
        bestLen = len;
        bestLine = lines[i];
      }
    }
    return getLineMidpoint(bestLine);
  }
  return null;
}

function getCategorySpecificity(category: string): number {
  if (category === 'vedado' || category === 'refugio') return 3;
  if (
    category === 'coto' ||
    category === 'coto_sin_muerte' ||
    category === 'coto_intensivo' ||
    category === 'arec' ||
    category === 'eds' ||
    category === 'tpc' ||
    category === 'tpe' ||
    category === 'zpc' ||
    category === 'privado'
  ) {
    return 2;
  }
  if (category === 'libre_excepcion' || category === 'are') return 1;
  return 0;
}

function getVisualStatus(status: string, needsPermit: boolean): string {
  if (status === 'vedado') return 'vedado';
  if (status === 'closed_season') return 'closed_season';
  if (status === 'closed_weekday') return 'closed_weekday';
  if (status === 'open_partial') return 'open_partial';
  if (needsPermit) return 'open_permit';
  if (status === 'open_cm') return 'open_free_cm';
  return 'open_free_sm';
}

function formatMapLabel(props: FishingStretchFeature['properties']): {
  text: string;
  kind: 'coto' | 'permit' | 'vedado' | 'free';
} {
  const name = props.name.trim();
  const low = name.toLowerCase();
  const cat = props.category;

  if (cat === 'coto' || cat === 'coto_sin_muerte' || cat === 'coto_intensivo' || cat === 'zpc') {
    const hasPrefix = low.includes('coto') || low.startsWith('zpc');
    return { kind: 'coto', text: hasPrefix ? name : `Coto · ${name}` };
  }
  if (cat === 'arec' || cat === 'eds' || cat === 'tpc' || cat === 'tpe' || cat === 'privado') {
    const tag = cat === 'privado' ? 'Privado' : cat.toUpperCase();
    return {
      kind: 'permit',
      text: low.startsWith(tag.toLowerCase()) ? name : `${tag} · ${name}`,
    };
  }
  if (cat === 'vedado' || cat === 'refugio') {
    const tag = cat === 'refugio' ? 'Refugio' : 'Vedado';
    const hasPrefix = low.startsWith('vedado') || low.startsWith('refugio');
    return { kind: 'vedado', text: hasPrefix ? name : `${tag} · ${name}` };
  }
  return { kind: 'free', text: low.startsWith('libre') ? name : `Libre · ${name}` };
}

export function FishingMap({
  features,
  matchCount,
  evalMap,
  selectedId,
  flyTo,
  fitBounds,
  userCoords,
  onSelectStretch,
  onLocateUser,
}: FishingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const onSelectRef = useRef(onSelectStretch);
  onSelectRef.current = onSelectStretch;

  const [mapReady, setMapReady] = useState(false);
  const [basemap, setBasemap] = useState<BasemapId>('ign');
  const [showLegend, setShowLegend] = useState(true);

  const staticGeomMeta = useMemo(() => {
    return features.map((f) => {
      const ends = getStretchEndpoints(f.geometry);
      const mid = getStretchMidpoint(f.geometry);
      const { text, kind } = formatMapLabel(f.properties);
      return {
        feature: f,
        id: f.properties.id,
        ends,
        mid,
        labelText: text,
        labelKind: kind,
        spec: getCategorySpecificity(f.properties.category),
        needsPermit: f.properties.needsPermit,
        name: f.properties.name,
        categoryCode: f.properties.categoryCode,
      };
    });
  }, [features]);

  const enrichedGeoJson = useMemo(() => {
    const baseStatusOrder: Record<string, number> = {
      vedado: 0,
      closed_season: 1,
      closed_weekday: 2,
      open_partial: 3,
      open_sm: 4,
      open_cm: 5,
    };
    return {
      type: 'FeatureCollection' as const,
      features: staticGeomMeta.map((m) => {
        const status = evalMap.get(m.id)?.status ?? 'closed_season';
        const visualStatus = getVisualStatus(status, m.needsPermit);
        const base = baseStatusOrder[status] ?? 1;
        const sortKey = m.spec === 3 ? 20 : m.spec === 2 ? 10 + base : base;
        return {
          ...m.feature,
          properties: {
            ...m.feature.properties,
            _status: status,
            _visualStatus: visualStatus,
            _specificity: m.spec,
            _sortKey: sortKey,
          },
        };
      }),
    };
  }, [staticGeomMeta, evalMap]);

  const endpointsGeoJson = useMemo(() => {
    const pts: Array<{
      type: 'Feature';
      geometry: { type: 'Point'; coordinates: [number, number] };
      properties: { id: string; _status: string; _visualStatus: string };
    }> = [];
    for (const m of staticGeomMeta) {
      if (!m.ends) continue;
      const st = evalMap.get(m.id)?.status ?? 'closed_season';
      const vs = getVisualStatus(st, m.needsPermit);
      pts.push(
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: m.ends[0] },
          properties: { id: m.id, _status: st, _visualStatus: vs },
        },
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: m.ends[1] },
          properties: { id: m.id, _status: st, _visualStatus: vs },
        }
      );
    }
    return { type: 'FeatureCollection' as const, features: pts };
  }, [staticGeomMeta, evalMap]);

  const labelPointsGeoJson = useMemo(() => {
    const pts: Array<{
      type: 'Feature';
      geometry: { type: 'Point'; coordinates: [number, number] };
      properties: {
        id: string;
        name: string;
        categoryCode: string;
        _status: string;
        _labelText: string;
        _labelKind: 'coto' | 'permit' | 'vedado' | 'free';
        _labelSortKey: number;
      };
    }> = [];
    for (const m of staticGeomMeta) {
      if (!m.mid) continue;
      const status = evalMap.get(m.id)?.status ?? 'closed_season';
      const isOpen = isStatusOpen(status);
      const labelSortKey =
        m.spec === 2
          ? isOpen
            ? 1
            : 3
          : m.spec === 3
            ? 2
            : m.spec === 1
              ? isOpen
                ? 4
                : 6
              : isOpen
                ? 5
                : 7;
      pts.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: m.mid },
        properties: {
          id: m.id,
          name: m.name,
          categoryCode: m.categoryCode,
          _status: status,
          _labelText: m.labelText,
          _labelKind: m.labelKind,
          _labelSortKey: labelSortKey,
        },
      });
    }
    return { type: 'FeatureCollection' as const, features: pts };
  }, [staticGeomMeta, evalMap]);

  const selectedEndpointsGeoJson = useMemo(() => {
    if (!selectedId) return { type: 'FeatureCollection' as const, features: [] };
    const feat = features.find((f) => f.properties.id === selectedId);
    if (!feat) return { type: 'FeatureCollection' as const, features: [] };
    const ends = getStretchEndpoints(feat.geometry);
    if (!ends) return { type: 'FeatureCollection' as const, features: [] };
    return {
      type: 'FeatureCollection' as const,
      features: [
        { type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: ends[0] }, properties: { label: 'INICIO' } },
        { type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: ends[1] }, properties: { label: 'FIN' } },
      ],
    };
  }, [features, selectedId]);

  const openCount = useMemo(
    () =>
      features.reduce((acc, f) => {
        const st = evalMap.get(f.properties.id)?.status;
        return acc + (st && isStatusOpen(st) ? 1 : 0);
      }, 0),
    [features, evalMap]
  );

  // Initialize MapLibre once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: [-3.7, 40.4],
      zoom: 5.5,
      minZoom: 4.5,
      maxZoom: 17,
      attributionControl: false,
      style: {
        version: 8,
        glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
        sources: {
          basemap: {
            type: 'raster',
            tiles: BASEMAPS.ign.tiles,
            tileSize: 256,
            attribution: BASEMAPS.ign.attribution,
          },
          stretches: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          endpoints: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          selectedEndpoints: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
          stretchLabels: {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          },
        },
        layers: [
          {
            id: 'basemap-layer',
            type: 'raster',
            source: 'basemap',
          },
          // Soft white halo for crisp contrast over topo/satellite
          {
            id: 'stretches-casing',
            type: 'line',
            source: 'stretches',
            filter: ['!=', ['get', '_visualStatus'], 'vedado'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#ffffff',
              'line-width': ['interpolate', ['linear'], ['zoom'], 5, 4.4, 8, 5.8, 11, 7.2, 14, 9.2],
              'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.45, 9, 0.75, 12, 0.9],
            },
          },
          // Main color-coded river line
          {
            id: 'stretches-line',
            type: 'line',
            source: 'stretches',
            filter: ['!=', ['get', '_visualStatus'], 'vedado'],
            layout: {
              'line-cap': 'round',
              'line-join': 'round',
              'line-sort-key': ['get', '_sortKey'],
            },
            paint: {
              'line-color': [
                'match',
                ['get', '_visualStatus'],
                'open_free_cm',
                '#059669',
                'open_free_sm',
                '#0284c7',
                'open_permit',
                '#7c3aed',
                'open_partial',
                '#65a30d',
                'closed_weekday',
                '#d97706',
                '#64748b',
              ],
              'line-width': ['interpolate', ['linear'], ['zoom'], 5, 3.2, 8, 4.2, 11, 5.0, 14, 6.5],
              'line-opacity': ['match', ['get', '_status'], 'closed_season', 0.8, 0.98],
            },
          },
          // Vedados y refugios en rojo visibles solo al acercar el mapa (minzoom 9.5)
          {
            id: 'stretches-vedado-casing',
            type: 'line',
            source: 'stretches',
            minzoom: 9.5,
            filter: ['==', ['get', '_visualStatus'], 'vedado'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#ffffff',
              'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 5.8, 12, 7.6, 14, 9.2],
              'line-opacity': 0.85,
            },
          },
          {
            id: 'stretches-vedado-line',
            type: 'line',
            source: 'stretches',
            minzoom: 9.5,
            filter: ['==', ['get', '_visualStatus'], 'vedado'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#dc2626',
              'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 3.8, 12, 5.2, 14, 6.5],
              'line-opacity': 0.96,
            },
          },
          // Delimitadores de inicio/fin de cada tramo al hacer zoom
          {
            id: 'stretches-endpoints',
            type: 'circle',
            source: 'endpoints',
            minzoom: 9,
            filter: ['!=', ['get', '_visualStatus'], 'vedado'],
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.6, 12, 4.5, 16, 6.5],
              'circle-color': '#ffffff',
              'circle-stroke-width': 2.2,
              'circle-stroke-color': [
                'match',
                ['get', '_visualStatus'],
                'open_free_cm',
                '#059669',
                'open_free_sm',
                '#0284c7',
                'open_permit',
                '#7c3aed',
                'open_partial',
                '#65a30d',
                'closed_weekday',
                '#d97706',
                'vedado',
                '#dc2626',
                '#475569',
              ],
            },
          },
          // Etiquetas prioritarias de Cotos y Permisos especiales (desde zoom 7.5)
          {
            id: 'stretches-labels-special',
            type: 'symbol',
            source: 'stretchLabels',
            minzoom: 7.5,
            filter: [
              'all',
              ['!=', ['get', '_labelKind'], 'free'],
              ['!=', ['get', '_labelKind'], 'vedado'],
            ],
            layout: {
              'text-field': ['get', '_labelText'],
              'text-font': ['Noto Sans Bold'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 7.5, 10.5, 10, 12, 14, 13.5],
              'text-max-width': 12,
              'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
              'text-radial-offset': 0.55,
              'text-padding': 3,
              'symbol-sort-key': ['get', '_labelSortKey'],
            },
            paint: {
              'text-color': [
                'match',
                ['get', '_labelKind'],
                'coto',
                '#5b21b6',
                'permit',
                '#6d28d9',
                '#0f172a',
              ],
              'text-halo-color': '#ffffff',
              'text-halo-width': 2.4,
              'text-halo-blur': 0.5,
            },
          },
          // Etiquetas de Vedados y Refugios (visibles solo al hacer zoom)
          {
            id: 'stretches-labels-vedado',
            type: 'symbol',
            source: 'stretchLabels',
            minzoom: 9.5,
            filter: ['==', ['get', '_labelKind'], 'vedado'],
            layout: {
              'text-field': ['get', '_labelText'],
              'text-font': ['Noto Sans Bold'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 9.5, 10, 12, 11.5, 14, 13],
              'text-max-width': 12,
              'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
              'text-radial-offset': 0.55,
              'text-padding': 3,
              'symbol-sort-key': ['get', '_labelSortKey'],
            },
            paint: {
              'text-color': '#991b1b',
              'text-halo-color': '#ffffff',
              'text-halo-width': 2.2,
              'text-halo-blur': 0.5,
            },
          },
          // Etiquetas de tramos libres (desde zoom 9.2 para no tapar los cotos)
          {
            id: 'stretches-labels-free',
            type: 'symbol',
            source: 'stretchLabels',
            minzoom: 9.2,
            filter: ['==', ['get', '_labelKind'], 'free'],
            layout: {
              'text-field': ['get', '_labelText'],
              'text-font': ['Noto Sans Bold'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 9.2, 9.5, 12, 10.8, 14, 12],
              'text-max-width': 11,
              'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
              'text-radial-offset': 0.5,
              'text-padding': 4,
              'symbol-sort-key': ['get', '_labelSortKey'],
            },
            paint: {
              'text-color': '#334155',
              'text-halo-color': '#ffffff',
              'text-halo-width': 2.0,
              'text-halo-blur': 0.4,
            },
          },
          // Selected stretch highlight
          {
            id: 'stretches-selected',
            type: 'line',
            source: 'stretches',
            filter: ['==', ['get', 'id'], ''],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#fbbf24',
              'line-width': ['interpolate', ['linear'], ['zoom'], 5, 6, 10, 9, 14, 12],
              'line-opacity': 0.95,
            },
          },
          // Selected stretch INICIO / FIN markers
          {
            id: 'selected-endpoints-circle',
            type: 'circle',
            source: 'selectedEndpoints',
            paint: {
              'circle-radius': 7,
              'circle-color': '#0f172a',
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#fbbf24',
            },
          },
          {
            id: 'selected-endpoints-label',
            type: 'symbol',
            source: 'selectedEndpoints',
            layout: {
              'text-field': ['get', 'label'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 10,
              'text-offset': [0, -1.5],
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#0f172a',
              'text-halo-color': '#fef08a',
              'text-halo-width': 2.5,
            },
          },
          // Invisible wide hit-target for effortless mobile thumb tapping
          {
            id: 'stretches-hit',
            type: 'line',
            source: 'stretches',
            filter: ['!=', ['get', '_visualStatus'], 'vedado'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#000000',
              'line-width': 20,
              'line-opacity': 0,
            },
          },
          {
            id: 'stretches-vedado-hit',
            type: 'line',
            source: 'stretches',
            minzoom: 9.5,
            filter: ['==', ['get', '_visualStatus'], 'vedado'],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
              'line-color': '#000000',
              'line-width': 20,
              'line-opacity': 0,
            },
          },
        ],
      },
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    map.on('load', () => {
      setMapReady(true);
    });

    map.on('click', 'stretches-hit', (e) => {
      if (map.queryRenderedFeatures(e.point, { layers: ['stretches-vedado-hit'] }).length > 0) {
        return;
      }
      const feats = e.features ?? [];
      if (feats.length === 0) return;
      let best = feats[0];
      let bestSpec = Number(best.properties?._specificity ?? 0);
      let bestSort = Number(best.properties?._sortKey ?? 0);
      for (let i = 1; i < feats.length; i++) {
        const f = feats[i];
        const spec = Number(f.properties?._specificity ?? 0);
        const sort = Number(f.properties?._sortKey ?? 0);
        if (spec > bestSpec || (spec === bestSpec && sort > bestSort)) {
          best = f;
          bestSpec = spec;
          bestSort = sort;
        }
      }
      const id = best.properties?.id;
      if (id) {
        onSelectRef.current(String(id));
      }
    });

    map.on('click', 'stretches-vedado-hit', (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (id) {
        onSelectRef.current(String(id));
      }
    });

    for (const hitLayer of ['stretches-hit', 'stretches-vedado-hit'] as const) {
      map.on('mouseenter', hitLayer, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', hitLayer, () => {
        map.getCanvas().style.cursor = '';
      });
    }

    for (const labelLayer of [
      'stretches-labels-special',
      'stretches-labels-vedado',
      'stretches-labels-free',
    ] as const) {
      map.on('click', labelLayer, (e) => {
        const feat = e.features?.[0];
        const id = feat?.properties?.id;
        if (id) {
          onSelectRef.current(String(id));
        }
      });
      map.on('mouseenter', labelLayer, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', labelLayer, () => {
        map.getCanvas().style.cursor = '';
      });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update GeoJSON data whenever features or date evaluation changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('stretches') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(enrichedGeoJson as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
    }
    const endSrc = map.getSource('endpoints') as maplibregl.GeoJSONSource | undefined;
    if (endSrc) {
      endSrc.setData(endpointsGeoJson as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
    }
    const labelSrc = map.getSource('stretchLabels') as maplibregl.GeoJSONSource | undefined;
    if (labelSrc) {
      labelSrc.setData(labelPointsGeoJson as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
    }
  }, [enrichedGeoJson, endpointsGeoJson, labelPointsGeoJson, mapReady]);

  // Update selected highlight filter & INICIO/FIN markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (map.getLayer('stretches-selected')) {
      map.setFilter('stretches-selected', ['==', ['get', 'id'], selectedId ?? '']);
    }
    const selEndSrc = map.getSource('selectedEndpoints') as maplibregl.GeoJSONSource | undefined;
    if (selEndSrc) {
      selEndSrc.setData(selectedEndpointsGeoJson as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
    }
  }, [selectedId, selectedEndpointsGeoJson, mapReady]);

  // Switch basemap tiles dynamically
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('basemap') as maplibregl.RasterTileSource | undefined;
    if (src && typeof src.setTiles === 'function') {
      src.setTiles(BASEMAPS[basemap].tiles);
    }
  }, [basemap, mapReady]);

  // Fly to requested target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTo) return;
    map.flyTo({
      center: flyTo.center,
      zoom: flyTo.zoom ?? Math.max(map.getZoom(), 11.8),
      duration: 700,
    });
  }, [flyTo]);

  // Fit bounds when searching a river, basin or province
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !fitBounds) return;
    map.fitBounds(fitBounds.bounds, {
      padding: { top: 165, bottom: 110, left: 36, right: 36 },
      maxZoom: 13.5,
      duration: 750,
    });
  }, [fitBounds]);

  // User GPS marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userCoords) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      const el = document.createElement('div');
      el.className = 'h-4 w-4 rounded-full border-2 border-white bg-indigo-600 shadow-lg ring-4 ring-indigo-500/30';
      userMarkerRef.current = new maplibregl.Marker({ element: el }).setLngLat(userCoords).addTo(map);
    } else {
      userMarkerRef.current.setLngLat(userCoords);
    }
  }, [userCoords]);

  const cycleBasemap = () => {
    setBasemap((prev) =>
      prev === 'ign' ? 'topo' : prev === 'topo' ? 'sat' : prev === 'sat' ? 'osm' : 'ign'
    );
  };

  return (
    <div className="relative h-full w-full bg-slate-200">
      <div ref={containerRef} className="h-full w-full" />

      {/* Bottom-left legend + live counter pill */}
      <div className="pointer-events-none fixed left-3 bottom-20 z-10 flex flex-col items-start gap-2 sm:bottom-24">
        {showLegend && (
          <div className="pointer-events-auto w-64 rounded-2xl border border-slate-200/90 bg-white/95 p-3 text-[11px] shadow-lg backdrop-blur-md">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="font-bold text-slate-900">Leyenda de colores</p>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Ocultar leyenda"
              >
                Ocultar
              </button>
            </div>
            <ul className="space-y-1 text-slate-700">
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-sky-600" />
                <span>Libre · Sin muerte (solo licencia)</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-emerald-600" />
                <span>Libre · Con muerte / Mixto</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-violet-600" />
                <span>Coto / Requiere permiso o pase</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-lime-600" />
                <span>Abierto parcial (finde/rango)</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-amber-600" />
                <span>Cerrado hoy · Día inhábil</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-slate-500" />
                <span>Cerrado · Fuera de periodo</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-2 w-4 shrink-0 rounded-full bg-red-600" />
                <span>Refugio / Vedado (al hacer zoom)</span>
              </li>
            </ul>
          </div>
        )}

        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-md backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>
            {(matchCount ?? features.length).toLocaleString('es-ES')} tramos ·{' '}
            <span className="text-emerald-700">{openCount.toLocaleString('es-ES')} abiertos</span>
          </span>
        </div>
      </div>

      {/* Right floating map controls */}
      <div className="fixed right-3 bottom-20 z-10 flex flex-col gap-2 sm:bottom-24">
        <button
          onClick={() => setShowLegend((v) => !v)}
          className={`flex h-11 w-11 items-center justify-center rounded-2xl border shadow-lg backdrop-blur-md active:scale-95 ${
            showLegend
              ? 'border-teal-300 bg-teal-600 text-white'
              : 'border-slate-200 bg-white/95 text-slate-700'
          }`}
          title="Mostrar u ocultar leyenda de colores"
          aria-label="Leyenda"
        >
          <Info className="h-5 w-5" />
        </button>

        <button
          onClick={cycleBasemap}
          className="flex h-11 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white/95 px-2 text-slate-700 shadow-lg backdrop-blur-md active:scale-95"
          title="Cambiar mapa base (IGN Base / IGN Topo / Satélite / OSM)"
        >
          <Layers className="h-4 w-4 text-teal-700" />
          <span className="text-[9px] font-bold leading-none mt-0.5">{BASEMAPS[basemap].label}</span>
        </button>

        <button
          onClick={onLocateUser}
          className={`flex h-11 w-11 items-center justify-center rounded-2xl border shadow-lg backdrop-blur-md active:scale-95 ${
            userCoords
              ? 'border-indigo-300 bg-indigo-600 text-white'
              : 'border-slate-200 bg-white/95 text-slate-700'
          }`}
          title="Centrar en mi ubicación GPS"
          aria-label="Mi ubicación"
        >
          <LocateFixed className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
