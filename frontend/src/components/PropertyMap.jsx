import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";

import {
  MAP_ID,
  getPropertyPosition,
  importGoogleLibrary,
  isGoogleMapsEnabled,
} from "../services/googleMaps";

// Public coordinates are rounded to about 1 km,
// so the listing map shows a circle this size.
const APPROXIMATE_RADIUS_METERS = 800;

const SINGLE_PROPERTY_ZOOM = 14;

function formatMarkerPrice(price) {
  return Number(price || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

// ==========================================
// PROPERTY MAP
// Shows properties on a Google Map.
// - approximate: draw an area circle instead
//   of a pin (for a single listing's page)
// - onSelect: called when a pin is clicked
// - onSearchArea: shows a "Search this area"
//   button after the user moves the map, and
//   is called with { north, south, east, west }
// - area: the map area being searched; while
//   set, the map stays where the user put it
//   instead of fitting to the results
// Renders nothing without a key or coordinates.
// ==========================================
export default function PropertyMap({
  properties,
  approximate = false,
  onSelect,
  onSearchArea,
  area = null,
  className = "property-map",
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const overlaysRef = useRef([]);
  const onSelectRef = useRef(onSelect);

  // True while the code itself moves the map,
  // so only the user's moves show the button.
  const movingByCodeRef = useRef(false);

  // The area the map is showing right now
  // ("" when it is fitted to the results).
  const shownAreaRef = useRef("");

  const [error, setError] = useState("");
  const [mapMoved, setMapMoved] = useState(false);

  // Keep the latest callback without
  // rebuilding markers on every render.
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const mappable = properties.filter((property) =>
    getPropertyPosition(property)
  );

  // Rebuild overlays only when the set of
  // mapped properties or positions changes.
  const mappableKey = mappable
    .map((property) => {
      const { lat, lng } = getPropertyPosition(property);
      return `${property.id}:${lat}:${lng}:${property.price_per_night}`;
    })
    .join("|");

  // A searched area keeps the map on screen even
  // when nothing is inside it, so the user can
  // move it and search again.
  const shouldRender =
    isGoogleMapsEnabled() && (mappable.length > 0 || Boolean(area));

  const areaKey = area
    ? `${area.north}:${area.south}:${area.east}:${area.west}`
    : "";

  useEffect(() => {
    if (!shouldRender || error) {
      // The map container is unmounted, so a
      // new map must be created next time.
      mapRef.current = null;
      overlaysRef.current = [];
      return;
    }

    let cancelled = false;

    async function drawMap() {
      try {
        const [{ Map, Circle }, { AdvancedMarkerElement }] =
          await Promise.all([
            importGoogleLibrary("maps"),
            importGoogleLibrary("marker"),
          ]);

        const { LatLngBounds } =
          await importGoogleLibrary("core");

        if (cancelled || !containerRef.current) {
          return;
        }

        let createdMap = false;

        if (!mapRef.current) {
          movingByCodeRef.current = true;

          mapRef.current = new Map(containerRef.current, {
            mapId: MAP_ID,
            center: mappable.length
              ? getPropertyPosition(mappable[0])
              : { lat: (area.north + area.south) / 2, lng: (area.east + area.west) / 2 },
            zoom: SINGLE_PROPERTY_ZOOM,
            streetViewControl: false,
            mapTypeControl: false,
          });

          createdMap = true;

          // Show "Search this area" once the user
          // drags or zooms the map themselves.
          mapRef.current.addListener("dragstart", () => {
            setMapMoved(true);
          });

          mapRef.current.addListener("zoom_changed", () => {
            if (!movingByCodeRef.current) {
              setMapMoved(true);
            }
          });
        }

        const map = mapRef.current;

        overlaysRef.current.forEach((overlay) => {
          overlay.map = null;

          if (overlay.setMap) {
            overlay.setMap(null);
          }
        });

        overlaysRef.current = mappable.map((property) => {
          const position = getPropertyPosition(property);

          if (approximate) {
            return new Circle({
              map,
              center: position,
              radius: APPROXIMATE_RADIUS_METERS,
              strokeColor: "#ff385c",
              strokeOpacity: 0.8,
              strokeWeight: 2,
              fillColor: "#ff385c",
              fillOpacity: 0.15,
            });
          }

          const pin = document.createElement("div");
          pin.className = "map-price-marker";
          pin.textContent = formatMarkerPrice(
            property.price_per_night
          );

          const marker = new AdvancedMarkerElement({
            map,
            position,
            content: pin,
            title: property.title,
            gmpClickable: true,
          });

          marker.addEventListener("gmp-click", () => {
            onSelectRef.current?.(property);
          });

          return marker;
        });

        // Moves made here must not show the
        // "Search this area" button.
        movingByCodeRef.current = true;

        if (area) {
          // Keep the user's view. A rebuilt map, or
          // one that showed other results meanwhile
          // (a name search), goes back to the area.
          if (createdMap || shownAreaRef.current !== areaKey) {
            map.fitBounds(area, 0);
          }
          shownAreaRef.current = areaKey;
        } else if (mappable.length === 1) {
          map.setCenter(getPropertyPosition(mappable[0]));
          map.setZoom(SINGLE_PROPERTY_ZOOM);
        } else {
          const bounds = new LatLngBounds();

          mappable.forEach((property) =>
            bounds.extend(getPropertyPosition(property))
          );

          map.fitBounds(bounds, 48);
        }

        if (!area) {
          shownAreaRef.current = "";
        }

        // The map is idle once it has finished
        // moving; from then on, moves are the user's.
        const idle = map.addListener("idle", () => {
          movingByCodeRef.current = false;
          idle.remove();
        });

        setError("");

      } catch (err) {
        if (!cancelled) {
          console.error("Map error:", err);
          setError("Map could not be loaded.");
        }
      }
    }

    drawMap();

    return () => {
      cancelled = true;
    };

    // mappableKey captures the relevant
    // contents of mappable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldRender, error, mappableKey, approximate, areaKey]);

  function handleSearchArea() {
    const bounds = mapRef.current?.getBounds();

    if (!bounds) return;

    const northEast = bounds.getNorthEast();
    const southWest = bounds.getSouthWest();

    setMapMoved(false);

    const searched = {
      north: northEast.lat(),
      south: southWest.lat(),
      east: northEast.lng(),
      west: southWest.lng(),
    };

    // The map already shows this area.
    shownAreaRef.current = `${searched.north}:${searched.south}:${searched.east}:${searched.west}`;

    onSearchArea(searched);
  }

  if (!shouldRender) {
    return null;
  }

  if (error) {
    return <p className="map-error">{error}</p>;
  }

  const mapElement = (
    <div
      ref={containerRef}
      className={className}
      role="region"
      aria-label={
        approximate
          ? "Map of the approximate property location"
          : "Map of search results"
      }
    />
  );

  if (!onSearchArea) {
    return mapElement;
  }

  return (
    <div className="map-wrapper">
      {mapElement}

      {mapMoved && (
        <button
          type="button"
          className="search-area-btn"
          onClick={handleSearchArea}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Search this area
        </button>
      )}
    </div>
  );
}
