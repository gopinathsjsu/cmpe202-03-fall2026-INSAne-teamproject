// ==========================================
// ADMIN LISTING FORM HELPERS
// Convert between a property row from the API
// (snake_case) and the admin form's fields, and
// build the request body the admin API expects.
// ==========================================

import { validateAddress } from "./address.js";
import { DEFAULT_COUNTRY } from "./countries.js";

export const PROPERTY_STATUSES = ["approved", "pending", "rejected"];

export const STATUS_LABELS = {
  approved: "Published",
  pending: "Pending review",
  rejected: "Hidden",
};

const dateOnly = (value) => (value ? String(value).slice(0, 10) : "");
const timeOnly = (value) => (value ? String(value).slice(0, 5) : "");

// Empty form for a new listing.
export function emptyListingForm() {
  return {
    hostId: "",
    title: "",
    description: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: DEFAULT_COUNTRY,
    price: "",
    guests: "",
    bedrooms: "",
    amenities: "",
    image: "",
    contactInfo: "",
    availableFrom: "",
    availableTo: "",
    checkInTime: "15:00",
    checkOutTime: "11:00",
    status: "approved",
  };
}

// Form values from an existing property row.
export function listingToForm(listing) {
  const amenities = Array.isArray(listing.amenities)
    ? listing.amenities.join(", ")
    : "";

  return {
    hostId: listing.host_id ? String(listing.host_id) : "",
    title: listing.title || "",
    description: listing.description || "",
    address: listing.address || "",
    city: listing.city || "",
    state: listing.state || "",
    zipCode: listing.zip_code || "",
    country: listing.country || DEFAULT_COUNTRY,
    price: listing.price_per_night ?? "",
    guests: listing.max_guests ?? "",
    bedrooms: listing.bedrooms ?? "",
    amenities,
    image: listing.image_url || "",
    contactInfo: listing.contact_info || "",
    availableFrom: dateOnly(listing.available_from),
    availableTo: dateOnly(listing.available_to),
    checkInTime: timeOnly(listing.check_in_time),
    checkOutTime: timeOnly(listing.check_out_time),
    status: listing.status || "approved",
  };
}

// Request body for create (includes hostId) or update.
// Schedule fields are only sent when at least one is
// filled, so editing an older listing without dates
// keeps its current availability.
export function formToPayload(form, { creating = false } = {}) {
  const text = (value) => String(value ?? "").trim();

  const payload = {
    title: text(form.title),
    description: text(form.description) || null,
    address: text(form.address) || null,
    city: text(form.city),
    state: text(form.state) || null,
    zipCode: text(form.zipCode) || null,
    country: text(form.country) || DEFAULT_COUNTRY,
    price: form.price === "" ? "" : Number(form.price),
    guests: form.guests === "" ? "" : Number(form.guests),
    bedrooms: form.bedrooms === "" ? "" : Number(form.bedrooms),
    amenities: text(form.amenities)
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    image: text(form.image) || null,
    contactInfo: text(form.contactInfo) || null,
    status: form.status,
  };

  const schedule = {
    availableFrom: text(form.availableFrom),
    availableTo: text(form.availableTo),
    checkInTime: text(form.checkInTime),
    checkOutTime: text(form.checkOutTime),
  };

  const hasDates = schedule.availableFrom || schedule.availableTo;

  if (creating || hasDates) {
    Object.assign(payload, schedule);
  }

  if (creating) {
    payload.hostId = text(form.hostId);
  }

  return payload;
}

// Checks the form before sending. Returns an error
// message, or "" when the form looks complete. The
// backend validates again.
export function validateListingForm(form, { creating = false } = {}) {
  if (creating && !String(form.hostId || "").trim()) {
    return "Choose the host who owns this listing.";
  }

  if (!String(form.title).trim()) return "Enter a title.";
  const addressError = validateAddress(form);
  if (addressError) return addressError;

  const price = Number(form.price);
  if (form.price === "" || !Number.isFinite(price) || price < 0) {
    return "Enter a nightly price of 0 or more.";
  }

  const guests = Number(form.guests);
  if (!Number.isInteger(guests) || guests < 1) {
    return "Guests must be a whole number of at least 1.";
  }

  const bedrooms = Number(form.bedrooms);
  if (form.bedrooms === "" || !Number.isInteger(bedrooms) || bedrooms < 0) {
    return "Bedrooms must be a whole number of 0 or more.";
  }

  const hasDates = form.availableFrom || form.availableTo;

  if (creating || hasDates) {
    if (!form.availableFrom || !form.availableTo) {
      return "Enter both availability dates.";
    }
    if (form.availableTo <= form.availableFrom) {
      return "Available until must be after available from.";
    }
    if (!form.checkInTime || !form.checkOutTime) {
      return "Enter check-in and check-out times.";
    }
  }

  return "";
}
