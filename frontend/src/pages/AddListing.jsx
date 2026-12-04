import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  CalendarDays,
  Check,
  CircleDollarSign,
  House,
  Image as ImageIcon,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createHostProperty } from "../services/hostProperties";
import AddressAutocomplete from "../components/AddressAutocomplete";
import CountrySelect from "../components/CountrySelect";
import PhotoListEditor from "../components/PhotoListEditor";
import { MIN_PHOTOS } from "../utils/photos";
import {
  addressLabels,
  isUnitedStates,
  validateAddress,
} from "../utils/address";
import { DEFAULT_COUNTRY } from "../utils/countries";

// ==========================================
// INITIAL FORM DATA
// ==========================================
const initialForm = {
  title: "",
  description: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  country: DEFAULT_COUNTRY,
  contactInfo: "",
  price: "",
  guests: 1,
  bedrooms: 1,
  amenities: [],
  images: [],
  availableFrom: "",
  availableTo: "",
  checkInTime: "15:00",
  checkOutTime: "11:00",
};

const amenityOptions = [
  "WiFi",
  "Pool",
  "Parking",
  "Kitchen",
  "Air Conditioning",
  "Hot Tub",
  "Pet Friendly",
  "Workspace",
];

// ==========================================
// GET TODAY IN LOCAL TIME
// ==========================================
function getToday() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// ==========================================
// ADD LISTING
// ==========================================
export default function AddListing({ user }) {
  const navigate = useNavigate();

  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // ==========================================
  // UPDATE INPUT VALUES
  // ==========================================
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // ==========================================
  // FILL LOCATION FROM A GOOGLE SUGGESTION
  // ==========================================
  function handleAddressSelect(place) {
    setForm((previous) => ({
      ...previous,
      address: place.streetAddress || place.formattedAddress,
      city: place.city || previous.city,
      state: place.state || previous.state,
      zipCode: place.zipCode || previous.zipCode,
      country: place.country || previous.country,
    }));
  }

  // ==========================================
  // TOGGLE AMENITIES
  // ==========================================
  function toggleAmenity(amenity) {
    setForm((previous) => ({
      ...previous,
      amenities: previous.amenities.includes(amenity)
        ? previous.amenities.filter(
            (item) => item !== amenity
          )
        : [...previous.amenities, amenity],
    }));
  }

  // ==========================================
  // SUBMIT PROPERTY TO POSTGRESQL
  // ==========================================
  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!user || user.role !== "host") {
      setError("Only hosts can create properties.");
      return;
    }

    if (!form.title.trim()) {
      setError("Property name is required.");
      return;
    }

    const addressError = validateAddress(form);

    if (addressError) {
      setError(addressError);
      return;
    }

    const price = Number(form.price);
    const guests = Number(form.guests);
    const bedrooms = Number(form.bedrooms);

    if (
      form.price === "" ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      setError("Price must be greater than zero.");
      return;
    }

    if (!Number.isInteger(guests) || guests < 1) {
      setError(
        "Maximum guests must be at least 1."
      );
      return;
    }

    if (!Number.isInteger(bedrooms) || bedrooms < 1) {
      setError("Bedrooms must be at least 1.");
      return;
    }

    if (form.images.length < MIN_PHOTOS) {
      setError(
        `Add at least ${MIN_PHOTOS} photos of your property (${form.images.length} added).`
      );
      document.getElementById("image")?.focus();
      return;
    }

    // Ensure the availability window is valid.
    if (
      !form.availableFrom ||
      !form.availableTo ||
      form.availableTo <= form.availableFrom
    ) {
      setError(
        "Available Until must be after Available From."
      );
      return;
    }

    if (form.availableFrom < getToday()) {
      setError(
        "Availability cannot begin in the past."
      );
      return;
    }

    const timePattern =
      /^([01]\d|2[0-3]):[0-5]\d$/;

    if (
      !timePattern.test(form.checkInTime) ||
      !timePattern.test(form.checkOutTime)
    ) {
      setError(
        "Please select valid check-in and check-out times."
      );
      return;
    }

    // Exact JSON field names expected by Express.
    const propertyData = {
      title: form.title.trim(),
      description: form.description.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      zipCode: form.zipCode.trim(),
      country: form.country,
      contactInfo: form.contactInfo.trim(),
      price,
      guests,
      bedrooms,
      amenities: form.amenities,
      images: form.images,
      availableFrom: form.availableFrom,
      availableTo: form.availableTo,
      checkInTime: form.checkInTime,
      checkOutTime: form.checkOutTime,
    };

    setLoading(true);

    try {
      await createHostProperty(propertyData);

      // New property is pending admin approval.
      navigate("/host");

    } catch (err) {
      console.error("Create property error:", err);

      setError(
        err.message || "Failed to submit listing."
      );

    } finally {
      setLoading(false);
    }
  }

  const unitedStates = isUnitedStates(form.country);
  const labels = addressLabels(form.country);

  const previewLocation = [form.city, form.state]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");

  const previewPrice = Number(form.price);

  return (
    <main className="host-page add-listing-page">

      <div className="host-page-head">
        <h1>Add a new listing</h1>
      </div>

      <form
        className="listing-builder"
        onSubmit={handleSubmit}
      >
        <div className="listing-builder-main">

          {/* ================= BASICS ================= */}
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-card-icon" aria-hidden="true">
                <House size={18} />
              </span>
              <h2>Property Details</h2>
            </div>

            <div className="form-field">
              <label htmlFor="title">Property name</label>
              <input
                id="title"
                name="title"
                value={form.title}
                onChange={handleChange}
                disabled={loading}
                placeholder="e.g. Mountain View Retreat"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                value={form.description}
                onChange={handleChange}
                disabled={loading}
                rows={5}
                placeholder="Describe the property, its layout, and key features"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="contactInfo">Contact information</label>
              <input
                id="contactInfo"
                name="contactInfo"
                value={form.contactInfo}
                onChange={handleChange}
                disabled={loading}
                placeholder="Host phone or email"
                required
              />
            </div>
          </section>

          {/* ================= LOCATION ================= */}
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-card-icon" aria-hidden="true">
                <MapPin size={18} />
              </span>
              <h2>Property Address</h2>
            </div>

            <div className="form-field">
              <label htmlFor="country">Country</label>
              <CountrySelect
                id="country"
                name="country"
                value={form.country}
                onChange={handleChange}
                disabled={loading}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="address">Street address</label>
              <AddressAutocomplete
                id="address"
                name="address"
                value={form.address}
                onChange={handleChange}
                onPlaceSelect={handleAddressSelect}
                country={form.country}
                disabled={loading}
                required
              />
            </div>

            <div className="form-grid form-grid-3">
              <div className="form-field">
                <label htmlFor="city">City</label>
                <input
                  id="city"
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="state">{labels.state}</label>
                <input
                  id="state"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  disabled={loading}
                  required={unitedStates}
                />
              </div>

              <div className="form-field">
                <label htmlFor="zipCode">{labels.zipCode}</label>
                <input
                  id="zipCode"
                  name="zipCode"
                  value={form.zipCode}
                  onChange={handleChange}
                  disabled={loading}
                  maxLength={unitedStates ? 5 : 10}
                  inputMode={unitedStates ? "numeric" : "text"}
                  required={unitedStates}
                />
              </div>
            </div>
          </section>

          {/* ================= PRICE + CAPACITY ================= */}
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-card-icon" aria-hidden="true">
                <CircleDollarSign size={18} />
              </span>
              <h2>Pricing &amp; Occupancy</h2>
            </div>

            <div className="form-grid form-grid-3">
              <div className="form-field">
                <label htmlFor="price">Price per night</label>
                <div className="input-with-prefix">
                  <span aria-hidden="true">$</span>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={handleChange}
                    disabled={loading}
                    placeholder="0"
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="guests">Maximum guests</label>
                <input
                  id="guests"
                  name="guests"
                  type="number"
                  min="1"
                  step="1"
                  value={form.guests}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="bedrooms">Bedrooms</label>
                <input
                  id="bedrooms"
                  name="bedrooms"
                  type="number"
                  min="1"
                  step="1"
                  value={form.bedrooms}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>
            </div>
          </section>

          {/* ================= AMENITIES ================= */}
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-card-icon" aria-hidden="true">
                <Sparkles size={18} />
              </span>
              <h2>Amenities &amp; Features</h2>
              <span className="form-card-hint">
                {form.amenities.length} selected
              </span>
            </div>

            <div className="amenity-chips" role="group" aria-label="Amenities">
              {amenityOptions.map((amenity) => {
                const selected = form.amenities.includes(amenity);

                return (
                  <label
                    key={amenity}
                    className={`amenity-chip${selected ? " is-selected" : ""}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleAmenity(amenity)}
                      disabled={loading}
                    />
                    {selected && <Check size={15} aria-hidden="true" />}
                    {amenity}
                  </label>
                );
              })}
            </div>
          </section>

          {/* ================= PHOTO ================= */}
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-card-icon" aria-hidden="true">
                <ImageIcon size={18} />
              </span>
              <h2>Property Photos</h2>
              <span className="form-card-hint">
                {form.images.length} of {MIN_PHOTOS} required
              </span>
            </div>

            <PhotoListEditor
              id="image"
              photos={form.images}
              onChange={(images) =>
                setForm((previous) => ({ ...previous, images }))
              }
              disabled={loading}
              min={MIN_PHOTOS}
            />
          </section>

          {/* ================= AVAILABILITY ================= */}
          <section className="form-card">
            <div className="form-card-head">
              <span className="form-card-icon" aria-hidden="true">
                <CalendarDays size={18} />
              </span>
              <h2>Availability &amp; Check-in</h2>
            </div>

            <p className="form-card-note">
              Guests can only book stays that fall completely between these
              dates. "Available until" is the last checkout date.
            </p>

            <div className="form-grid form-grid-2">
              <div className="form-field">
                <label htmlFor="availableFrom">Available from</label>
                <input
                  id="availableFrom"
                  name="availableFrom"
                  type="date"
                  min={getToday()}
                  value={form.availableFrom}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="availableTo">Available until</label>
                <input
                  id="availableTo"
                  name="availableTo"
                  type="date"
                  min={form.availableFrom || getToday()}
                  value={form.availableTo}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="checkInTime">Check-in time</label>
                <input
                  id="checkInTime"
                  name="checkInTime"
                  type="time"
                  value={form.checkInTime}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="checkOutTime">Checkout time</label>
                <input
                  id="checkOutTime"
                  name="checkOutTime"
                  type="time"
                  value={form.checkOutTime}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>
            </div>
          </section>
        </div>

        {/* ================= LIVE PREVIEW + SUBMIT ================= */}
        <aside className="listing-builder-side">
          <div className="listing-preview">
            <p className="listing-preview-label">Listing preview</p>

            <div className="listing-preview-media">
              {form.images.length > 0 ? (
                <>
                  <img src={form.images[0]} alt="Listing preview" />
                  {form.images.length > 1 && (
                    <span className="listing-preview-count">
                      1 / {form.images.length}
                    </span>
                  )}
                </>
              ) : (
                <div className="listing-preview-empty">
                  <ImageIcon size={28} aria-hidden="true" />
                  <span>Your photo will appear here</span>
                </div>
              )}
            </div>

            <div className="listing-preview-body">
              <strong>{form.title.trim() || "Your property name"}</strong>
              <span>{previewLocation || "City, state"}</span>
              <span>
                {Number.isFinite(previewPrice) && previewPrice > 0 ? (
                  <>
                    <b>${previewPrice.toLocaleString("en-US")}</b> night
                  </>
                ) : (
                  "Set a nightly price"
                )}
                {" · "}
                {form.guests || 1} {Number(form.guests) === 1 ? "guest" : "guests"}
              </span>
            </div>
          </div>

          <div className="listing-submit-card">
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="host-primary-btn host-btn-block"
              disabled={loading}
            >
              {loading ? "Submitting…" : "Submit for review"}
            </button>

            <Link to="/host" className="host-secondary-btn host-btn-block">
              Cancel
            </Link>

            <p className="listing-submit-note">
              <ShieldCheck size={15} aria-hidden="true" />
              An admin approves new listings before they show in search.
            </p>
          </div>
        </aside>
      </form>
    </main>
  );
}
