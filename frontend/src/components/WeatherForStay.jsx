import { useEffect, useState } from "react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  Thermometer,
} from "lucide-react";

import { getPropertyWeather } from "../services/backendProperties";

const CONDITION_ICONS = {
  clear: Sun,
  "partly-cloudy": CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  thunderstorm: CloudLightning,
};

function formatDay(date) {
  const value = new Date(`${date}T12:00:00Z`);

  return {
    weekday: value.toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }),
    date: value.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}

// The guest's own "today" and the 6 days after,
// so the server's UTC date does not skip ahead
// in a US evening.
function nextSevenDays() {
  const toIso = (date) =>
    [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

  const today = new Date();
  const last = new Date(today);
  last.setDate(today.getDate() + 6);

  return { start: toIso(today), end: toIso(last) };
}

const formatTemp = (value) =>
  value === null || value === undefined ? "–" : `${value}°`;

function rainText(day) {
  if (day.rainChance !== null && day.rainChance !== undefined) {
    return `${day.rainChance}% rain`;
  }

  if (day.rainInches !== null && day.rainInches !== undefined) {
    return day.rainInches > 0 ? `${day.rainInches} in rain` : "No rain";
  }

  return null;
}

// ==========================================
// WEATHER FOR YOUR STAY
// Daily weather for the chosen stay dates, or
// the next 7 days when no dates are picked.
// Further-out stays show last year's weather.
// ==========================================
function WeatherForStay({ propertyId, start, end }) {
  const hasDates = Boolean(start && end);
  const range = hasDates ? { start, end } : nextSevenDays();

  const requestKey = `${propertyId}:${range.start}:${range.end}`;

  const [result, setResult] = useState({
    key: null,
    status: "loading",
    kind: null,
    days: [],
  });

  useEffect(() => {
    let cancelled = false;

    const [, rangeStart, rangeEnd] = requestKey.split(":");

    getPropertyWeather(propertyId, {
      start: rangeStart,
      end: rangeEnd,
    })
      .then((data) => {
        if (!cancelled) {
          setResult({ key: requestKey, ...data });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({
            key: requestKey,
            status: "unavailable",
            kind: null,
            days: [],
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [propertyId, requestKey]);

  // Listings without a known location have
  // nothing to show.
  if (result.key === requestKey && result.status === "no_location") {
    return null;
  }

  // Older results stay hidden while new dates load.
  const loading = result.key !== requestKey;

  let message = null;

  if (loading) {
    message = "Loading weather...";
  } else if (result.status !== "ok" || result.days.length === 0) {
    message = "Weather is unavailable right now.";
  }

  const label =
    result.kind === "typical"
      ? "Typical weather (based on last year)"
      : "Forecast";

  return (
    <section
      className="weather-for-stay"
      aria-labelledby="weather-for-stay-title"
    >
      <div className="weather-heading">
        <h2 id="weather-for-stay-title">
          {hasDates ? "Weather for your stay" : "Weather this week"}
        </h2>

        {!message && (
          <span
            className={`weather-kind weather-kind--${result.kind}`}
          >
            {label}
          </span>
        )}
      </div>

      {!hasDates && (
        <p className="map-note">
          Pick your dates to see the weather for your stay.
        </p>
      )}

      {message ? (
        <p className="map-note" role="status">
          {message}
        </p>
      ) : (
        <ul className="weather-days">
          {result.days.map((day) => {
            const Icon = CONDITION_ICONS[day.condition] || Thermometer;
            const { weekday, date } = formatDay(day.date);
            const rain = rainText(day);

            return (
              <li key={day.date} className="weather-day">
                <span className="weather-day-name">{weekday}</span>
                <span className="weather-day-date">{date}</span>

                <Icon
                  className={`weather-icon weather-icon--${day.condition}`}
                  size={28}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />

                <span className="weather-condition">{day.label}</span>

                <span className="weather-temps">
                  <strong>{formatTemp(day.high)}</strong>
                  <span className="weather-low">
                    {formatTemp(day.low)}
                  </span>
                </span>

                {rain && (
                  <span className="weather-rain">{rain}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="weather-credit">
        Weather data by{" "}
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noreferrer"
        >
          Open-Meteo
        </a>
      </p>
    </section>
  );
}

export default WeatherForStay;
