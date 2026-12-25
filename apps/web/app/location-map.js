'use client';
import { trackedFetch } from './request-progress.mjs';
import { useLanguage } from './language';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Crosshair,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import 'leaflet/dist/leaflet.css';

export const QUICK_CITIES = [
  { city: 'Lucknow', locality: 'Hazratganj', lat: 26.8467, lng: 80.9462 },
  { city: 'New Delhi', locality: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
  { city: 'Mumbai', locality: 'Andheri West', lat: 19.1197, lng: 72.8464 },
  { city: 'Bengaluru', locality: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { city: 'Jaipur', locality: 'Malviya Nagar', lat: 26.8549, lng: 75.8243 },
  { city: 'Patna', locality: 'Boring Road', lat: 25.6156, lng: 85.1186 },
  { city: 'Varanasi', locality: 'Lanka', lat: 25.2797, lng: 83.0005 },
  { city: 'Pune', locality: 'Kothrud', lat: 18.5074, lng: 73.8077 },
  { city: 'Hyderabad', locality: 'Madhapur', lat: 17.4483, lng: 78.3915 },
];

export default function LocationMap({
  value,
  radiusKm = 10,
  onChange,
  onLocate,
  fullScreen = false,
  onRadiusChange,
  onConfirm,
  onClose,
}) {
  const { tr } = useLanguage();
  const element = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const circle = useRef(null);
  const leaflet = useRef(null);
  const change = useRef(onChange);
  const alive = useRef(true);
  const request = useRef(null);
  const lookupId = useRef(0);

  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [ready, setReady] = useState(false);

  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  change.current = onChange;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function safeFocusMap(coords, zoom, animate = true) {
    const instance = map.current;
    if (!instance || !Number.isFinite(coords?.[0]) || !Number.isFinite(coords?.[1])) return;
    instance.invalidateSize({ animate: false });
    const size = instance.getSize();
    if (!size || size.x <= 0 || size.y <= 0) return;

    try {
      if (animate && !prefersReducedMotion()) {
        if (zoom) {
          instance.flyTo(coords, zoom, { duration: 0.55 });
        } else if (circle.current) {
          const bounds = circle.current.getBounds();
          if (bounds?.isValid()) {
            instance.flyToBounds(bounds, { padding: [24, 24], maxZoom: 14, duration: 0.55 });
            return;
          }
        }
      }
      if (circle.current && !zoom) {
        const bounds = circle.current.getBounds();
        if (bounds?.isValid()) {
          instance.fitBounds(bounds, { padding: [24, 24], maxZoom: 14, animate: false });
          return;
        }
      }
      instance.setView(coords, zoom || 12, { animate: false });
    } catch {
      instance.setView(coords, zoom || 12, { animate: false });
    }
  }

  function placePin(coords, zoom, animate = true) {
    const L = leaflet.current;
    const instance = map.current;
    if (!L || !instance || !Number.isFinite(coords?.[0]) || !Number.isFinite(coords?.[1])) return;

    if (marker.current) {
      marker.current.setLatLng(coords);
    } else {
      const icon = L.divIcon({
        className: 'ks-map-pin',
        html: '<span class="ks-map-pin-pulse"></span><span class="ks-map-pin-core"></span>',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      marker.current = L.marker(coords, { icon, draggable: true }).addTo(instance);
      marker.current.on('dragend', () => {
        const pos = marker.current.getLatLng();
        handleCoordinatePick(pos.lat, pos.lng, { recenter: false });
      });
    }

    if (circle.current) {
      circle.current.setLatLng(coords);
      circle.current.setRadius((Number(radiusKm) || 10) * 1000);
    } else {
      circle.current = L.circle(coords, {
        radius: (Number(radiusKm) || 10) * 1000,
        color: '#6258e8',
        weight: 2.5,
        opacity: 0.85,
        fillColor: '#6258e8',
        fillOpacity: 0.14,
      }).addTo(instance);
    }

    safeFocusMap(coords, zoom, animate);
  }

  function handleCoordinatePick(rawLat, rawLng, { recenter = true, presetCity, presetLocality } = {}) {
    const lat = Number(Number(rawLat).toFixed(6));
    const lng = Number(Number(rawLng).toFixed(6));
    placePin([lat, lng], recenter ? 13 : undefined, recenter);

    const id = ++lookupId.current;
    request.current?.abort();
    setLocating(false);
    setError('');

    if (presetCity || presetLocality) {
      change.current({ lat, lng, city: presetCity || '', locality: presetLocality || '' });
      return;
    }

    change.current({ lat, lng, city: '', locality: '' });
    const controller = new AbortController();
    request.current = controller;

    trackedFetch(`${base}/locations/reverse?lat=${lat}&lng=${lng}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((result) => {
        if (alive.current && id === lookupId.current) {
          change.current({ lat, lng, city: result.city || '', locality: result.locality || '' });
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && alive.current && id === lookupId.current) {
          // Optional fallback silently keeps coordinates usable for radius search
          setError('Pin saved. Type city/locality below if needed.');
        }
      });
  }

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    let ro = null;

    import('leaflet')
      .then((module) => {
        if (cancelled || !element.current) return;
        const L = module.default || module;
        leaflet.current = L;

        const hasCoords = Number.isFinite(value?.lat) && Number.isFinite(value?.lng);
        const initial = hasCoords ? [value.lat, value.lng] : [26.8467, 80.9462];

        const instance = L.map(element.current, {
          scrollWheelZoom: Boolean(fullScreen),
          zoomControl: false,
        }).setView(initial, hasCoords ? 12 : 5);

        map.current = instance;

        L.tileLayer(process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
        }).addTo(instance);

        if (typeof ResizeObserver !== 'undefined' && element.current) {
          ro = new ResizeObserver(() => {
            instance.invalidateSize({ animate: false });
          });
          ro.observe(element.current);
        }

        if (hasCoords) {
          placePin(initial, 12, false);
        }

        instance.on('click', (e) => {
          handleCoordinatePick(e.latlng.lat, e.latlng.lng, { recenter: false });
        });

        setTimeout(() => {
          if (!cancelled && map.current) {
            instance.invalidateSize({ animate: false });
            setReady(true);
            if (hasCoords) safeFocusMap(initial, undefined, false);
          }
        }, 120);
      })
      .catch(() => {
        setError('Map could not load. Choose a quick city below or enter your area.');
      });

    return () => {
      cancelled = true;
      alive.current = false;
      request.current?.abort();
      ro?.disconnect();
      map.current?.remove();
      map.current = null;
      marker.current = null;
      circle.current = null;
    };
  }, []);

  // Keep radius circle smoothly synchronized when user changes radius dropdown or selects preset
  useEffect(() => {
    if (!ready || !map.current || !leaflet.current) return;
    if (Number.isFinite(value?.lat) && Number.isFinite(value?.lng)) {
      const coords = [value.lat, value.lng];
      if (circle.current) {
        circle.current.setLatLng(coords);
        circle.current.setRadius((Number(radiusKm) || 10) * 1000);
        safeFocusMap(coords, undefined, true);
      } else {
        placePin(coords, undefined, true);
      }
    }
  }, [radiusKm, value?.lat, value?.lng, ready]);

  function locate() {
    if (!navigator.geolocation) {
      setError('GPS unavailable in this browser. Tap the map or pick a city below.');
      return;
    }
    setLocating(true);
    setError('');
    const id = ++lookupId.current;
    request.current?.abort();

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (!alive.current || id !== lookupId.current) return;
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        let point = { lat, lng, city: '', locality: '' };
        try {
          const controller = new AbortController();
          request.current = controller;
          const timer = setTimeout(() => controller.abort(), 6000);
          try {
            const params = new URLSearchParams({
              latitude: String(lat),
              longitude: String(lng),
              localityLanguage: 'en',
            });
            const response = await trackedFetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`, {
              signal: controller.signal,
            });
            if (response.ok) {
              const result = await response.json();
              point = {
                ...point,
                city: result.city || result.locality || '',
                locality: result.locality && result.locality !== result.city ? result.locality : '',
              };
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {}

        if (!alive.current || id !== lookupId.current) return;
        placePin([lat, lng], 13, true);
        change.current(point);
        onLocate?.(point);
        setLocating(false);
      },
      (err) => {
        if (!alive.current || id !== lookupId.current) return;
        setError(
          err.code === 1
            ? 'Location permission denied. Tap the map or pick a city below.'
            : 'Location unavailable. Tap the map or pick a city below.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }

  async function searchPlace(e) {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) return;

    const localMatch = QUICK_CITIES.find(
      (c) => c.city.toLowerCase().includes(q.toLowerCase()) || c.locality.toLowerCase().includes(q.toLowerCase())
    );
    if (localMatch && q.length < 4) {
      handleCoordinatePick(localMatch.lat, localMatch.lng, {
        recenter: true,
        presetCity: localMatch.city,
        presetLocality: localMatch.locality,
      });
      return;
    }

    setSearching(true);
    setError('');
    try {
      const params = new URLSearchParams({ q, format: 'json', limit: '1', addressdetails: '1' });
      const res = await trackedFetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw Error();
      const hits = await res.json();
      if (!hits?.length) {
        if (localMatch) {
          handleCoordinatePick(localMatch.lat, localMatch.lng, {
            recenter: true,
            presetCity: localMatch.city,
            presetLocality: localMatch.locality,
          });
        } else {
          setError('Place not found. Try tapping directly on the map or selecting a city chip.');
        }
        return;
      }
      const hit = hits[0];
      const a = hit.address || {};
      const city = a.city || a.town || a.village || a.state_district || q;
      const locality = a.suburb || a.neighbourhood || a.quarter || a.road || '';
      handleCoordinatePick(Number(hit.lat), Number(hit.lon), {
        recenter: true,
        presetCity: city,
        presetLocality: locality,
      });
    } catch {
      if (localMatch) {
        handleCoordinatePick(localMatch.lat, localMatch.lng, {
          recenter: true,
          presetCity: localMatch.city,
          presetLocality: localMatch.locality,
        });
      } else {
        setError('Search unavailable right now. Tap on the map or pick a city chip.');
      }
    } finally {
      setSearching(false);
    }
  }

  function recenter() {
    if (!map.current) return;
    if (circle.current) {
      map.current.flyToBounds(circle.current.getBounds(), { padding: [24, 24], maxZoom: 14, duration: 0.5 });
    } else if (Number.isFinite(value?.lat) && Number.isFinite(value?.lng)) {
      map.current.flyTo([value.lat, value.lng], 13, { duration: 0.5 });
    }
  }

  const hasCoords = Number.isFinite(value?.lat) && Number.isFinite(value?.lng);
  const pinSummary = hasCoords
    ? [value.locality, value.city].filter(Boolean).join(', ') || `${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}`
    : tr("Pick a spot on the map");

  const locateBtn = (
    <button
      type="button"
      className="locate-button"
      data-tip="Detect your GPS location automatically"
      onClick={locate}
      disabled={locating}
    >
      <LocateFixed size={16} aria-hidden="true" />
      <span>{locating ? tr("Detecting GPS…") : tr("Use current location")}</span>
    </button>
  );

  const searchBar = (
    <form className="map-search-bar" onSubmit={searchPlace}>
      <Search size={15} aria-hidden="true" />
      <input
        type="search"
        aria-label={tr("Search city or neighbourhood")}
        placeholder={tr("Search city, town, pincode, or area...")}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
      />
      <button
        type="submit"
        data-tip="Search this place on map"
        data-tip-pos="left"
        disabled={searching || !searchText.trim()}
      >
        {searching ? '…' : tr("Find")}
      </button>
    </form>
  );

  const mapStage = (
    <div className="map-stage">
      <div
        ref={element}
        className="location-map"
        aria-label="Interactive map: tap or drag pin to select search area"
      />
      {fullScreen && (
        <div className="ks-map-top-hint" aria-hidden="true">
          <Navigation size={13} />
          <span>{tr("Tap map or drag pin to set your area")}</span>
        </div>
      )}
      <div className="map-floating-controls" role="group" aria-label="Map zoom controls">
        <button
          type="button"
          aria-label={tr("Zoom in")}
          data-tip={tr("Zoom in")}
          data-tip-pos="left"
          onClick={() => map.current?.zoomIn()}
        >
          <Plus size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={tr("Zoom out")}
          data-tip={tr("Zoom out")}
          data-tip-pos="left"
          onClick={() => map.current?.zoomOut()}
        >
          <Minus size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Center on selected pin"
          data-tip="Center map on selected pin"
          data-tip-pos="left"
          onClick={recenter}
          disabled={!hasCoords}
        >
          <Crosshair size={15} aria-hidden="true" />
        </button>
      </div>
      {fullScreen && (
        <div className="ks-map-telemetry">
          <span className="ks-map-telemetry-dot" aria-hidden="true" />
          <div className="ks-map-telemetry-text">
            <strong>{pinSummary}</strong>
            <small>
              {hasCoords ? `${value.lat.toFixed(4)}, ${value.lng.toFixed(4)} · ` : ''}
              {tr("Within")} {radiusKm} {tr("km radius")}
            </small>
          </div>
        </div>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="ks-loc-studio">
        <div className="ks-loc-sidebar">
          <div className="ks-loc-head">
            <div className="ks-loc-head-brand">
              <div className="area-drawer-icon" aria-hidden="true">
                <MapPin size={20} />
              </div>
              <div>
                <span>{tr("YOUR LOCATION")}</span>
                <strong>{tr("Find kaam nearby")}</strong>
              </div>
            </div>
            {onClose && (
              <button
                type="button"
                className="area-drawer-close"
                aria-label={tr("Close location panel")}
                data-tip={tr("Close (Esc)")}
                data-tip-pos="left"
                onClick={onClose}
              >
                <X size={19} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="ks-loc-body">
            <div className="ks-loc-hero-text">
              <div className="area-drawer-kicker">
                <span aria-hidden="true" /> {tr("YOUR NEIGHBOURHOOD")}
              </div>
              <h1 id="area-title">
                {tr("Choose your area")}<span>.</span>
              </h1>
              <p id="area-description">
                Pinpoint your location on the full-screen map, search any locality, or pick a city below.
              </p>
            </div>

            <div className="ks-loc-pin-card">
              <div className="ks-loc-pin-icon" aria-hidden="true">
                <Sparkles size={16} />
              </div>
              <div className="ks-loc-pin-meta">
                <small>{tr("ACTIVE SEARCH PIN")}</small>
                <strong>{pinSummary}</strong>
              </div>
              <span className="ks-loc-radius-badge">{radiusKm} km</span>
            </div>

            <div className="ks-loc-controls-stack">
              {locateBtn}
              {searchBar}
            </div>

            <div className="ks-loc-section">
              <span className="ks-loc-label">{tr("Quick cities")}</span>
              <div className="ks-loc-city-grid" role="group" aria-label="Quick city selection">
                {QUICK_CITIES.map((preset) => {
                  const isSelected =
                    value?.city?.toLowerCase() === preset.city.toLowerCase() &&
                    Math.abs((value?.lat ?? 0) - preset.lat) < 0.05;
                  return (
                    <button
                      key={preset.city}
                      type="button"
                      className={`ks-loc-city-card ${isSelected ? 'is-selected' : ''}`}
                      onClick={() =>
                        handleCoordinatePick(preset.lat, preset.lng, {
                          recenter: true,
                          presetCity: preset.city,
                          presetLocality: preset.locality,
                        })
                      }
                    >
                      <strong>{preset.city}</strong>
                      <small>{preset.locality}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ks-loc-section">
              <span className="ks-loc-label">{tr("Search radius")}</span>
              <div className="ks-loc-radius-pills" role="group" aria-label={tr("Search radius")}>
                {[5, 10, 25, 50, 100].map((km) => (
                  <button
                    key={km}
                    type="button"
                    aria-pressed={Number(radiusKm) === km}
                    className={Number(radiusKm) === km ? 'is-selected' : ''}
                    onClick={() => onRadiusChange?.(km)}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p role="status" className="map-error">
                {error}
              </p>
            )}
          </div>

          <div className="ks-loc-footer">
            <button
              type="button"
              disabled={!hasCoords}
              className="button dark ks-loc-confirm-btn"
              onClick={() => onConfirm?.()}
            >
              <span>{tr("Show kaam near this pin")}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ks-loc-canvas">{mapStage}</div>
      </div>
    );
  }

  return (
    <div className="location-map-wrap">
      <div className="map-toolbar">{locateBtn}</div>
      {searchBar}
      <div className="map-city-chips" role="group" aria-label="Quick city selection">
        {QUICK_CITIES.map((preset) => {
          const isSelected =
            value?.city?.toLowerCase() === preset.city.toLowerCase() &&
            Math.abs((value?.lat ?? 0) - preset.lat) < 0.05;
          return (
            <button
              key={preset.city}
              type="button"
              className={`map-chip ${isSelected ? 'is-selected' : ''}`}
              onClick={() =>
                handleCoordinatePick(preset.lat, preset.lng, {
                  recenter: true,
                  presetCity: preset.city,
                  presetLocality: preset.locality,
                })
              }
            >
              {preset.city}
            </button>
          );
        })}
      </div>

      {mapStage}

      <div className="map-meta-row">
        {!ready && !error && <small>{tr("Loading interactive map…")}</small>}
        {hasCoords ? (
          <small className="map-coordinates">
            Pin: {pinSummary} · {radiusKm} {tr("km radius")}
          </small>
        ) : (
          <small className="map-help">Tap anywhere on the map, drag the pin, or pick a city above.</small>
        )}
      </div>

      {error && (
        <p role="status" className="map-error">
          {error}
        </p>
      )}
    </div>
  );
}
