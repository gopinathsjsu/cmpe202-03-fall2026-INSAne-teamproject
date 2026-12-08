const { pool } = require("../config/db");
const { notifyListingSubmitted } = require("../services/listingNotifications");

const {
  queuePropertyLocationUpdate,
} = require("../services/propertyLocationService");

const {
  getNearbyPlaces,
} = require("../services/propertyNearbyPlacesService");
const {
  getStayWeather,
  resolveStayDates,
} = require("../services/weatherService");
const {
  buildAvailability,
} = require("../services/availabilityService");

// ==========================================
// VALIDATION HELPERS
// ==========================================
const isPositiveId = (id) =>
  /^[1-9]\d*$/.test(String(id));

const isValidIsoDate = (value) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const isValidTime = (value) =>
  typeof value === "string" &&
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const localToday = () => {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

// ==========================================
// VALIDATE PROPERTY BODY
// ==========================================
const MAX_PHOTOS = 10;

function isPhotoUrl(value) {
  if (value.length > 2048) return false;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// Hosts must show guests at least this many
// photos. Admin tools and seed scripts are not
// held to it.
const MIN_HOST_PHOTOS = 4;

function hostPhotoError(values) {
  const count = values.images
    ? values.images.length
    : values.image
      ? 1
      : 0;

  if (count < MIN_HOST_PHOTOS) {
    return `Add at least ${MIN_HOST_PHOTOS} photos of your property`;
  }

  return null;
}

function validatePropertyBody(
  body,
  { creating = false } = {}
) {
  const {
    title,
    description,
    city,
    state,
    zipCode,
    country,
    price,
    guests,
    bedrooms,
    amenities,
    image,
    images,
    address,
    contactInfo,
    availableFrom,
    availableTo,
    checkInTime,
    checkOutTime,
  } = body || {};

  // Missing country: US rules. An edit without
  // a country keeps the listing's current one.
  if (
    country !== undefined &&
    country !== null &&
    (typeof country !== "string" ||
      !/^[A-Za-z]{2}$/.test(country.trim()))
  ) {
    return {
      error: "Country must be a 2-letter country code",
    };
  }

  const countryCode = country ? country.trim().toUpperCase() : null;
  const isUnitedStates = !countryCode || countryCode === "US";

  if (
    typeof title !== "string" ||
    !title.trim() ||
    typeof city !== "string" ||
    !city.trim()
  ) {
    return {
      error: "Title and city are required",
    };
  }

  if (
    state !== undefined &&
    state !== null &&
    typeof state !== "string"
  ) {
    return {
      error: "State must be text",
    };
  }

  // Many countries have no states or provinces.
  if (isUnitedStates && !state?.trim()) {
    return {
      error: "State is required for US listings",
    };
  }

  const numericPrice = Number(price);

  if (
    price === undefined ||
    price === null ||
    price === "" ||
    !Number.isFinite(numericPrice) ||
    numericPrice < 0
  ) {
    return {
      error: "Price must be a valid non-negative number",
    };
  }

  const numericGuests = Number(guests);

  if (
    guests === undefined ||
    guests === null ||
    guests === "" ||
    !Number.isInteger(numericGuests) ||
    numericGuests < 1
  ) {
    return {
      error: "Guests must be a positive whole number",
    };
  }

  const numericBedrooms = Number(bedrooms);

  if (
    bedrooms === undefined ||
    bedrooms === null ||
    bedrooms === "" ||
    !Number.isInteger(numericBedrooms) ||
    numericBedrooms < 0
  ) {
    return {
      error: "Bedrooms must be a non-negative whole number",
    };
  }

  if (
    amenities !== undefined &&
    (
      !Array.isArray(amenities) ||
      !amenities.every(
        (item) => typeof item === "string"
      )
    )
  ) {
    return {
      error: "Amenities must be an array of strings",
    };
  }

  // images: every photo in display order; the
  // first one becomes the cover (image_url).
  // Missing: keep the gallery in step with image.
  let photoList = null;

  if (images !== undefined && images !== null) {
    if (
      !Array.isArray(images) ||
      !images.every((item) => typeof item === "string")
    ) {
      return {
        error: "Images must be an array of photo URLs",
      };
    }

    photoList = [
      ...new Set(
        images
          .map((item) => item.trim())
          .filter(Boolean)
      ),
    ];

    if (photoList.length > MAX_PHOTOS) {
      return {
        error: `A listing can have at most ${MAX_PHOTOS} photos`,
      };
    }

    if (!photoList.every(isPhotoUrl)) {
      return {
        error: "Each photo must be an http(s) URL",
      };
    }
  }

  const optionalTextFields = [
    description,
    zipCode,
    image,
    address,
    contactInfo,
  ];

  if (
    optionalTextFields.some(
      (value) =>
        value !== undefined &&
        value !== null &&
        typeof value !== "string"
    )
  ) {
    return {
      error: "Optional text fields must contain strings or null",
    };
  }

  if (
    zipCode &&
    isUnitedStates &&
    !/^\d{5}$/.test(zipCode.trim())
  ) {
    return {
      error: "ZIP code must contain 5 digits",
    };
  }

  if (
    zipCode &&
    !isUnitedStates &&
    !/^[A-Za-z0-9][A-Za-z0-9 -]{0,8}[A-Za-z0-9]$/.test(zipCode.trim())
  ) {
    return {
      error: "Postal code must be 2 to 10 letters, digits, spaces, or dashes",
    };
  }

  // Existing edits without schedule fields
  // preserve the current availability window.
  const hasScheduleField = [
    availableFrom,
    availableTo,
    checkInTime,
    checkOutTime,
  ].some((value) => value !== undefined);

  if (creating || hasScheduleField) {
    if (
      !isValidIsoDate(availableFrom) ||
      !isValidIsoDate(availableTo) ||
      availableTo <= availableFrom
    ) {
      return {
        error:
          "Provide valid availability dates; Available Until must be after Available From",
      };
    }

    if (
      creating &&
      availableFrom < localToday()
    ) {
      return {
        error:
          "Availability start date cannot be in the past",
      };
    }

    if (
      !isValidTime(checkInTime) ||
      !isValidTime(checkOutTime)
    ) {
      return {
        error:
          "Check-in/out times must use HH:MM (24-hour) format",
      };
    }
  }

  return {
    values: {
      title: title.trim(),
      description: description?.trim() || null,
      city: city.trim(),
      state: state?.trim() || null,
      zipCode: zipCode?.trim() || null,
      country: countryCode,
      price: numericPrice,
      guests: numericGuests,
      bedrooms: numericBedrooms,
      amenities: JSON.stringify(amenities || []),
      image: photoList
        ? photoList[0] || null
        : image?.trim() || null,
      images: photoList,
      address: address?.trim() || null,
      contactInfo: contactInfo?.trim() || null,
      schedule:
        hasScheduleField || creating
          ? {
              availableFrom,
              availableTo,
              checkInTime,
              checkOutTime,
            }
          : null,
    },
  };
}

// ==========================================
// SHARED PROPERTY WRITES
// Used by the host routes below and by the
// admin routes (adminController.js), so both
// follow the same validation and SQL.
// ==========================================

// Inserts a validated property for hostId.
async function insertProperty(hostId, p, status) {
  const result = await pool.query(
      `INSERT INTO properties (
        host_id,
        title,
        description,
        city,
        state,
        zip_code,
        price_per_night,
        max_guests,
        bedrooms,
        amenities,
        image_url,
        status,
        address,
        contact_info,
        available_from,
        available_to,
        check_in_time,
        check_out_time,
        country,
        image_urls
      )
      VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        $20,
        $12, $13, $14, $15, $16, $17,
        $18,
        COALESCE(
          $19::text[],
          CASE WHEN $11::text IS NULL THEN '{}'::text[]
               ELSE ARRAY[$11::text] END
        )
      )
      RETURNING *`,
      [
        hostId,
        p.title,
        p.description,
        p.city,
        p.state,
        p.zipCode,
        p.price,
        p.guests,
        p.bedrooms,
        p.amenities,
        p.image,
        p.address,
        p.contactInfo,
        p.schedule.availableFrom,
        p.schedule.availableTo,
        p.schedule.checkInTime,
        p.schedule.checkOutTime,
        p.country || "US",
        p.images,
        status,
      ]
    );

  queuePropertyLocationUpdate(result.rows[0]);

  return result.rows[0];
}

// True if the new availability window would
// exclude an existing confirmed booking.
async function scheduleConflictsWithBookings(id, schedule) {
  if (!schedule) return false;

  const conflict = await pool.query(
    `SELECT 1
     FROM bookings
     WHERE property_id = $1
       AND status = 'confirmed'
       AND (
         check_in < $2::date
         OR check_out > $3::date
       )
     LIMIT 1`,
    [id, schedule.availableFrom, schedule.availableTo]
  );

  return conflict.rows.length > 0;
}

// Updates a validated property. hostId limits
// the update to that host's property (null = any
// property, for admins). status null keeps the
// current status.
async function updatePropertyRecord(
  id,
  p,
  { hostId = null, status = null } = {}
) {
  const schedule = p.schedule;

  const result = await pool.query(
    `UPDATE properties
     SET
       title = $1,
       description = $2,
       city = $3::text,
       state = $4::text,
       zip_code = $5::text,
       price_per_night = $6,
       max_guests = $7,
       bedrooms = $8,
       amenities = $9,
       image_url = $10,
       image_urls = COALESCE(
         $21::text[],
         -- No photo list sent: keep the gallery in
         -- step with the cover photo.
         CASE
           WHEN $10::text IS NULL THEN '{}'::text[]
           WHEN $10::text = ANY(image_urls)
             THEN array_prepend($10::text, array_remove(image_urls, $10::text))
           ELSE array_prepend($10::text, image_urls)
         END
       ),
       address = COALESCE($11, address),
       contact_info = COALESCE($12, contact_info),
       available_from = COALESCE($13, available_from),
       available_to = COALESCE($14, available_to),
       check_in_time = COALESCE($15, check_in_time),
       check_out_time = COALESCE($16, check_out_time),
       country = COALESCE($20::text, country),
       -- Clear stale coordinates when the location changes.
       latitude = CASE
         WHEN address IS DISTINCT FROM COALESCE($11, address)
           OR city IS DISTINCT FROM $3::text
           OR state IS DISTINCT FROM $4::text
           OR zip_code IS DISTINCT FROM $5::text
           OR country IS DISTINCT FROM COALESCE($20::text, country)
         THEN NULL
         ELSE latitude
       END,
       longitude = CASE
         WHEN address IS DISTINCT FROM COALESCE($11, address)
           OR city IS DISTINCT FROM $3::text
           OR state IS DISTINCT FROM $4::text
           OR zip_code IS DISTINCT FROM $5::text
           OR country IS DISTINCT FROM COALESCE($20::text, country)
         THEN NULL
         ELSE longitude
       END,
       status = COALESCE($19::text, status)
     WHERE id = $17
       AND ($18::bigint IS NULL OR host_id = $18)
     RETURNING *`,
    [
      p.title,
      p.description,
      p.city,
      p.state,
      p.zipCode,
      p.price,
      p.guests,
      p.bedrooms,
      p.amenities,
      p.image,
      p.address,
      p.contactInfo,
      schedule?.availableFrom || null,
      schedule?.availableTo || null,
      schedule?.checkInTime || null,
      schedule?.checkOutTime || null,
      id,
      hostId,
      status,
      p.country,
      p.images,
    ]
  );

  const property = result.rows[0] || null;

  if (property && property.latitude === null) {
    queuePropertyLocationUpdate(property);
  }

  return property;
}

// Deletes a property that has no booking history.
// hostId limits it to that host's property (null =
// any). Returns "deleted", "not_found", or
// "has_bookings".
async function deletePropertyRecord(id, hostId = null) {
  try {
    const result = await pool.query(
      `DELETE FROM properties
       WHERE id = $1
         AND ($2::bigint IS NULL OR host_id = $2)
         AND NOT EXISTS (
           SELECT 1
           FROM bookings
           WHERE property_id = properties.id
         )
       RETURNING id`,
      [id, hostId]
    );

    if (result.rows.length > 0) return "deleted";

    const found = await pool.query(
      `SELECT id
       FROM properties
       WHERE id = $1
         AND ($2::bigint IS NULL OR host_id = $2)`,
      [id, hostId]
    );

    return found.rows.length === 0
      ? "not_found"
      : "has_bookings";
  } catch (error) {
    // Reviews or conversations still reference it.
    if (error.code === "23503") return "has_bookings";
    throw error;
  }
}

// ==========================================
// POST /api/properties
// HOST: CREATE PROPERTY
// ==========================================
const createProperty = async (req, res) => {
  try {
    const validation = validatePropertyBody(
      req.body,
      { creating: true }
    );

    if (validation.error) {
      return res.status(400).json({
        message: validation.error,
      });
    }

    const photoError = hostPhotoError(validation.values);

    if (photoError) {
      return res.status(400).json({ message: photoError });
    }

    const property = await insertProperty(
      req.user.id,
      validation.values,
      "pending"
    );

    // Tell admins (Support inbox + email) without delaying the response.
    notifyListingSubmitted(property);

    return res.status(201).json({
      message: "Property submitted for approval",
      property,
    });
  } catch (error) {
    console.error("Create property error:", error);

    return res.status(500).json({
      message: "Failed to create property",
    });
  }
};

// ==========================================
// GET /api/properties/mine
// HOST: GET OWN PROPERTIES
// ==========================================
const getMyProperties = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM properties
       WHERE host_id = $1
       ORDER BY created_at DESC, id DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      properties: result.rows,
    });
  } catch (error) {
    console.error("Get host properties error:", error);

    return res.status(500).json({
      message: "Failed to retrieve properties",
    });
  }
};

// ==========================================
// PUBLIC PROPERTY COLUMNS
// Exclude private address and contact info.
// Coordinates are rounded to about 1 km so
// the map shows the area, not the exact home.
// ==========================================

const BOOKING_DAY_TIMEZONE = "America/Los_Angeles";

// ==========================================
// BOOKINGS MADE TODAY
// ==========================================
const bookedTodayColumn = `
  (
    SELECT COUNT(*)::int
    FROM bookings booked_today
    WHERE booked_today.property_id = properties.id
      AND booked_today.status = 'confirmed'
      AND booked_today.created_at >= (
        DATE_TRUNC(
          'day',
          NOW() AT TIME ZONE '${BOOKING_DAY_TIMEZONE}'
        ) AT TIME ZONE '${BOOKING_DAY_TIMEZONE}'
      )
  ) AS booked_today
`;

// ==========================================
// CUSTOMER REVIEW STATISTICS
// Calculate rating and review count from
// the existing PostgreSQL reviews table.
// ==========================================
const reviewRatingColumns = `
  (
    SELECT
      ROUND(AVG(r.rating)::numeric, 2)::float8
    FROM reviews r
    WHERE r.property_id = properties.id
  ) AS average_rating,

  (
    SELECT COUNT(*)::int
    FROM reviews r
    WHERE r.property_id = properties.id
  ) AS review_count
`;

// ==========================================
// PUBLIC PROPERTY RESPONSE FIELDS
// ==========================================
const publicColumns = `
  ${bookedTodayColumn},
  ${reviewRatingColumns},
  ROUND(latitude::numeric, 2)::float8 AS latitude,
  ROUND(longitude::numeric, 2)::float8 AS longitude,
  id,
  host_id,
  title,
  description,
  city,
  state,
  zip_code,
  country,
  price_per_night,
  max_guests,
  bedrooms,
  amenities,
  image_url,
  image_urls,
  status,
  created_at,
  available_from,
  available_to,
  check_in_time,
  check_out_time
`;

// ==========================================
// VALIDATE NEARBY SEARCH QUERY
// ?lat=37.33&lng=-121.88&radius=25
// ==========================================
const DEFAULT_RADIUS_MILES = 25;
const MAX_RADIUS_MILES = 100;
const MILES_PER_DEGREE_LAT = 69;

const isNumericParam = (value) =>
  typeof value === "string" &&
  value.trim() !== "" &&
  Number.isFinite(Number(value));

function validateNearbyQuery(query) {
  const { lat, lng, radius } = query || {};

  if (lat === undefined && lng === undefined) {
    return { values: null };
  }

  if (!isNumericParam(lat) || !isNumericParam(lng)) {
    return {
      error: "lat and lng must both be valid numbers",
    };
  }

  const latitude = Number(lat);
  const longitude = Number(lng);

  if (
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return {
      error: "lat must be -90 to 90 and lng -180 to 180",
    };
  }

  let radiusMiles = DEFAULT_RADIUS_MILES;

  if (radius !== undefined) {
    radiusMiles = Number(radius);

    if (
      !isNumericParam(radius) ||
      radiusMiles <= 0 ||
      radiusMiles > MAX_RADIUS_MILES
    ) {
      return {
        error:
          `radius must be greater than 0 ` +
          `and at most ${MAX_RADIUS_MILES} miles`,
      };
    }
  }

  return {
    values: {
      latitude,
      longitude,
      radiusMiles,
    },
  };
}

// ==========================================
// MAP AREA QUERY
// ?north=&south=&east=&west= from the map's
// visible area ("Search this area"). All four
// or none. A zoomed-out map can cross the date
// line, and then west is greater than east.
// ==========================================
const AREA_KEYS = ["north", "south", "east", "west"];

function validateAreaQuery(query) {
  const given = AREA_KEYS.filter(
    (key) => query?.[key] !== undefined
  );

  if (given.length === 0) {
    return { values: null };
  }

  if (
    given.length !== AREA_KEYS.length ||
    !AREA_KEYS.every((key) => isNumericParam(query[key]))
  ) {
    return {
      error: "north, south, east, and west must all be valid numbers",
    };
  }

  const [north, south, east, west] = AREA_KEYS.map((key) =>
    Number(query[key])
  );

  if (
    south < -90 ||
    north > 90 ||
    west < -180 ||
    west > 180 ||
    east < -180 ||
    east > 180 ||
    south >= north ||
    west === east
  ) {
    return {
      error: "The map area must have south below north and a valid west and east",
    };
  }

  return { values: { north, south, east, west } };
}

// ==========================================
// LISTING FILTERS
// ?city=Austin&state=TX&zip=78704
// City and state ignore letter case; ZIP must match.
// Blank values are ignored.
// ==========================================
function buildListingFilters(query) {
  const conditions = [];
  const values = [];

  const text = (value) =>
    typeof value === "string"
      ? value.trim()
      : "";

  const city = text(query?.city);
  const state = text(query?.state);
  const zip = text(query?.zip);
  const country = text(query?.country);

  if (country) {
    values.push(country);
    conditions.push(`country = UPPER($${values.length})`);
  }

  if (city) {
    values.push(city);

    conditions.push(
      `LOWER(city) = LOWER($${values.length})`
    );
  }

  if (state) {
    values.push(state);

    conditions.push(
      `LOWER(state) = LOWER($${values.length})`
    );
  }

  if (zip) {
    values.push(zip);

    conditions.push(
      `zip_code = $${values.length}`
    );
  }

  return { conditions, values };
}

// ==========================================
// GET /api/properties
// PUBLIC: APPROVED PROPERTIES
//
// Optional:
// ?city&state&zip
// ?lat&lng&radius
// ?sort=rating
// ==========================================
const getApprovedProperties = async (req, res) => {
  try {
    const nearby = validateNearbyQuery(req.query);

    if (nearby.error) {
      return res.status(400).json({
        message: nearby.error,
      });
    }

    // ======================================
    // NEARBY PROPERTY SEARCH
    // ======================================
    if (nearby.values) {
      return res.status(200).json({
        properties: await findNearbyProperties(
          nearby.values
        ),
      });
    }

    const area = validateAreaQuery(req.query);

    if (area.error) {
      return res.status(400).json({
        message: area.error,
      });
    }

    const filters = buildListingFilters(req.query);

    // Match on the rounded public coordinates, the
    // same ones the map pins are drawn from.
    if (area.values) {
      const { north, south, east, west } = area.values;
      const first = filters.values.length + 1;

      filters.values.push(south, north, west, east);
      filters.conditions.push(
        `ROUND(latitude::numeric, 2) BETWEEN $${first} AND $${first + 1}`,
        // Across the date line the area wraps: keep
        // everything east of west OR west of east.
        west < east
          ? `ROUND(longitude::numeric, 2) BETWEEN $${first + 2} AND $${first + 3}`
          : `(ROUND(longitude::numeric, 2) >= $${first + 2} OR ROUND(longitude::numeric, 2) <= $${first + 3})`
      );
    }

    // ======================================
    // HIGHEST RATED SORTING
    // ======================================
    const sortByRating =
      req.query.sort === "rating";

    const orderBy = sortByRating
      ? `average_rating DESC NULLS LAST,
         review_count DESC,
         created_at DESC,
         id DESC`
      : "created_at DESC, id DESC";

    const result = await pool.query(
      `SELECT ${publicColumns}
       FROM properties
       WHERE status = 'approved'
       ${filters.conditions
         .map((c) => `AND ${c}`)
         .join("\n       ")}
       ORDER BY ${orderBy}`,
      filters.values
    );

    return res.status(200).json({
      properties: result.rows,
    });
  } catch (error) {
    console.error(
      "Get approved properties error:",
      error
    );

    return res.status(500).json({
      message: "Failed to retrieve properties",
    });
  }
};

// ==========================================
// FIND NEARBY APPROVED PROPERTIES
// Distance is measured from rounded public
// coordinates to avoid revealing exact homes.
// ==========================================
async function findNearbyProperties({
  latitude,
  longitude,
  radiusMiles,
}) {
  const padding = 0.01;

  const latDelta =
    radiusMiles / MILES_PER_DEGREE_LAT + padding;

  const lngDelta =
    radiusMiles /
      (MILES_PER_DEGREE_LAT *
        Math.max(
          Math.cos((latitude * Math.PI) / 180),
          0.01
        )) +
    padding;

  const result = await pool.query(
    `SELECT *
     FROM (
       SELECT
         public_properties.*,
         ROUND((
           3958.8 * 2 * ASIN(
             LEAST(1, SQRT(
               POWER(
                 SIN(RADIANS(latitude - $1) / 2),
                 2
               ) +
               COS(RADIANS($1)) *
               COS(RADIANS(latitude)) *
               POWER(
                 SIN(RADIANS(longitude - $2) / 2),
                 2
               )
             ))
           )
         )::numeric, 1)::float8 AS distance_miles
       FROM (
         SELECT ${publicColumns}
         FROM properties
         WHERE status = 'approved'
           AND latitude BETWEEN $4 AND $5
           AND longitude BETWEEN $6 AND $7
       ) AS public_properties
     ) AS distances
     WHERE distance_miles <= $3
     ORDER BY distance_miles, created_at DESC, id DESC`,
    [
      latitude,
      longitude,
      radiusMiles,
      latitude - latDelta,
      latitude + latDelta,
      longitude - lngDelta,
      longitude + lngDelta,
    ]
  );

  return result.rows;
}

// ==========================================
// GET /api/properties/:id
// PUBLIC: APPROVED PROPERTY DETAILS
// ==========================================
const getPropertyById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({
        message: "Invalid property ID",
      });
    }

    const result = await pool.query(
      `SELECT ${publicColumns}
       FROM properties
       WHERE id = $1
         AND status = 'approved'`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    return res.status(200).json({
      property: result.rows[0],
    });
  } catch (error) {
    console.error("Get property error:", error);

    return res.status(500).json({
      message: "Failed to retrieve property",
    });
  }
};

// ==========================================
// PUT /api/properties/:id
// HOST: UPDATE OWN PROPERTY
// ==========================================
const updateProperty = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({
        message: "Invalid property ID",
      });
    }

    const validation = validatePropertyBody(req.body);

    if (validation.error) {
      return res.status(400).json({
        message: validation.error,
      });
    }

    const photoError = hostPhotoError(validation.values);

    if (photoError) {
      return res.status(400).json({ message: photoError });
    }

    // Prevent excluding already confirmed stays.
    if (
      await scheduleConflictsWithBookings(
        id,
        validation.values.schedule
      )
    ) {
      return res.status(409).json({
        message:
          "Availability change conflicts with an existing confirmed booking",
      });
    }

    // Host edits go back to admin review.
    const property = await updatePropertyRecord(
      id,
      validation.values,
      { hostId: req.user.id, status: "pending" }
    );

    if (!property) {
      return res.status(404).json({
        message:
          "Property not found or access denied",
      });
    }

    notifyListingSubmitted(property, { resubmitted: true });

    return res.status(200).json({
      message:
        "Property updated and submitted for approval",
      property,
    });
  } catch (error) {
    console.error("Update property error:", error);

    return res.status(500).json({
      message: "Failed to update property",
    });
  }
};

// ==========================================
// DELETE /api/properties/:id
// HOST: DELETE OWN PROPERTY
// ==========================================
const deleteProperty = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({
        message: "Invalid property ID",
      });
    }

    // Never delete properties with booking history.
    const outcome = await deletePropertyRecord(
      id,
      req.user.id
    );

    if (outcome === "deleted") {
      return res.status(200).json({
        message: "Property deleted successfully",
        property: { id },
      });
    }

    if (outcome === "not_found") {
      return res.status(404).json({
        message:
          "Property not found or access denied",
      });
    }

    return res.status(409).json({
      message:
        "Cannot delete a property with booking history",
    });
  } catch (error) {
    console.error("Delete property error:", error);

    return res.status(500).json({
      message: "Failed to delete property",
    });
  }
};

// ==========================================
// GET /api/properties/:id/nearby
// PUBLIC: NEARBY PLACES FOR A PROPERTY
// ==========================================
const getPropertyNearbyPlaces = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({
        message: "Invalid property ID",
      });
    }

    const exists = await pool.query(
      `SELECT 1
       FROM properties
       WHERE id = $1
         AND status = 'approved'`,
      [id]
    );

    if (exists.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    const { status, places } =
      await getNearbyPlaces(id);

    return res.status(200).json({
      status,
      places: places.map((place) => ({
        category: place.category,
        name: place.name,
        address: place.address,
        latitude: place.latitude,
        longitude: place.longitude,
        distanceMiles: place.distance_miles,
      })),
    });
  } catch (error) {
    console.error("Get nearby places error:", error);

    return res.status(500).json({
      message:
        "Failed to retrieve nearby places",
    });
  }
};

// ==========================================
// GET /api/properties/:id/weather
// Daily weather for a stay at one approved
// property. Optional ?start=&end= (YYYY-MM-DD);
// without them, the next 7 days.
// ==========================================
const getPropertyWeather = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({
        message: "Invalid property ID",
      });
    }

    const dates = resolveStayDates({
      start: req.query.start,
      end: req.query.end,
    });

    if (dates.error) {
      return res.status(400).json({
        message: dates.error,
      });
    }

    // Exact coordinates stay on the server; only
    // the weather is sent back.
    const result = await pool.query(
      `SELECT latitude, longitude
       FROM properties
       WHERE id = $1
         AND status = 'approved'`,
      [id]
    );

    const property = result.rows[0];

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    if (property.latitude === null || property.longitude === null) {
      return res.status(200).json({
        status: "no_location",
        kind: null,
        start: dates.start,
        end: dates.end,
        days: [],
      });
    }

    const weather = await getStayWeather({
      latitude: property.latitude,
      longitude: property.longitude,
      start: dates.start,
      end: dates.end,
    });

    return res.status(200).json({
      ...weather,
      start: dates.start,
      end: dates.end,
    });

  } catch (error) {
    console.error("Get property weather error:", error);

    return res.status(500).json({
      message: "Failed to retrieve weather",
    });
  }
};

// ==========================================
// GET /api/properties/:id/availability
// PUBLIC: can these dates be booked, and which
// dates are recommended instead?
// Optional ?checkIn=&checkOut= (YYYY-MM-DD) and
// ?guests=. Only booked date ranges are shared,
// never who booked them.
// ==========================================
const getPropertyAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { checkIn, checkOut, guests } = req.query;

    if (!isPositiveId(id)) {
      return res.status(400).json({
        message: "Invalid property ID",
      });
    }

    for (const value of [checkIn, checkOut]) {
      if (value !== undefined && value !== "" && !isValidIsoDate(value)) {
        return res.status(400).json({
          message: "Dates must use YYYY-MM-DD format",
        });
      }
    }

    if (
      guests !== undefined &&
      guests !== "" &&
      !/^[1-9]\d*$/.test(String(guests))
    ) {
      return res.status(400).json({
        message: "Guests must be a positive whole number",
      });
    }

    const propertyResult = await pool.query(
      `SELECT
         max_guests,
         TO_CHAR(available_from, 'YYYY-MM-DD') AS available_from,
         TO_CHAR(available_to, 'YYYY-MM-DD') AS available_to
       FROM properties
       WHERE id = $1
         AND status = 'approved'`,
      [id]
    );

    const property = propertyResult.rows[0];

    if (!property) {
      return res.status(404).json({
        message: "Property not found",
      });
    }

    const today = localToday();

    const bookingsResult = await pool.query(
      `SELECT
         TO_CHAR(check_in, 'YYYY-MM-DD') AS check_in,
         TO_CHAR(check_out, 'YYYY-MM-DD') AS check_out
       FROM bookings
       WHERE property_id = $1
         AND status = 'confirmed'
         AND check_out > $2::date
       ORDER BY check_in`,
      [id, today]
    );

    return res.status(200).json(
      buildAvailability({
        checkIn: checkIn || null,
        checkOut: checkOut || null,
        guests: guests ? Number(guests) : null,
        today,
        availableFrom: property.available_from,
        availableTo: property.available_to,
        maxGuests: Number(property.max_guests) || null,
        bookings: bookingsResult.rows.map((row) => ({
          checkIn: row.check_in,
          checkOut: row.check_out,
        })),
      })
    );

  } catch (error) {
    console.error("Get property availability error:", error);

    return res.status(500).json({
      message: "Failed to check availability",
    });
  }
};

// ==========================================
// EXPORT ALL PROPERTY CONTROLLERS
// ==========================================
module.exports = {
  MIN_HOST_PHOTOS,
  buildListingFilters,
  validateAreaQuery,
  validatePropertyBody,
  isPositiveId,
  insertProperty,
  updatePropertyRecord,
  deletePropertyRecord,
  scheduleConflictsWithBookings,
  createProperty,
  getMyProperties,
  getApprovedProperties,
  getPropertyById,
  getPropertyNearbyPlaces,
  getPropertyWeather,
  getPropertyAvailability,
  updateProperty,
  deleteProperty,
};
