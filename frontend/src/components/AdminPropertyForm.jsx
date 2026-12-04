import { useEffect, useRef, useState } from "react";

import {
  PROPERTY_STATUSES,
  STATUS_LABELS,
  emptyListingForm,
  formToPayload,
  listingToForm,
  validateListingForm,
} from "../utils/adminListingForm";
import { addressLabels, isUnitedStates } from "../utils/address";
import CountrySelect from "./CountrySelect";

// ==========================================
// ADMIN ADD / EDIT PROPERTY DIALOG
// listing = null to add a new property.
// onSave(payload) must return a promise and
// throw an Error with a message on failure.
// ==========================================
export default function AdminPropertyForm({
  listing,
  hosts,
  onSave,
  onClose,
}) {
  const creating = !listing;

  const [form, setForm] = useState(() =>
    creating ? emptyListingForm() : listingToForm(listing)
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef(null);

  // Open as a modal; Escape closes it.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function update(field) {
    return (event) => {
      setError("");
      setForm((previous) => ({
        ...previous,
        [field]: event.target.value,
      }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const problem = validateListingForm(form, { creating });
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onSave(formToPayload(form, { creating }));
    } catch (err) {
      setError(err.message || "Saving failed.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="admin-dialog"
      aria-labelledby="admin-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <form onSubmit={handleSubmit} className="admin-form" noValidate>
        <header className="admin-dialog-header">
          <h2 id="admin-dialog-title">
            {creating ? "Add property" : `Edit “${listing.title}”`}
          </h2>
          <button
            type="button"
            className="admin-icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            ×
          </button>
        </header>

        <div className="admin-form-grid">
          {creating && (
            <label className="span-2">
              Host (owner)
              <select value={form.hostId} onChange={update("hostId")} required>
                <option value="">Choose a host…</option>
                {hosts.map((host) => (
                  <option key={host.id} value={host.id}>
                    {host.name} ({host.email})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="span-2">
            Title
            <input value={form.title} onChange={update("title")} required />
          </label>

          <label className="span-2">
            Description
            <textarea rows={3} value={form.description} onChange={update("description")} />
          </label>

          <label className="span-2">
            Country
            <CountrySelect value={form.country} onChange={update("country")} required />
          </label>

          <label className="span-2">
            Address or neighborhood
            <input value={form.address} onChange={update("address")} />
          </label>

          <label>
            City
            <input value={form.city} onChange={update("city")} required />
          </label>

          <label>
            {addressLabels(form.country).state}
            <input
              value={form.state}
              onChange={update("state")}
              required={isUnitedStates(form.country)}
            />
          </label>

          <label>
            {addressLabels(form.country).zipCode}
            <input
              value={form.zipCode}
              onChange={update("zipCode")}
              inputMode={isUnitedStates(form.country) ? "numeric" : "text"}
              maxLength={isUnitedStates(form.country) ? 5 : 10}
            />
          </label>

          <label>
            Price per night ($)
            <input type="number" min="0" step="0.01" value={form.price} onChange={update("price")} required />
          </label>

          <label>
            Max guests
            <input type="number" min="1" step="1" value={form.guests} onChange={update("guests")} required />
          </label>

          <label>
            Bedrooms
            <input type="number" min="0" step="1" value={form.bedrooms} onChange={update("bedrooms")} required />
          </label>

          <label className="span-2">
            Amenities (comma separated)
            <input
              value={form.amenities}
              onChange={update("amenities")}
              placeholder="WiFi, Kitchen, Pool"
            />
          </label>

          <label className="span-2">
            Photo URL
            <input
              type="url"
              value={form.image}
              onChange={update("image")}
              placeholder="https://…"
            />
          </label>

          {form.image && (
            <img className="admin-form-preview span-2" src={form.image} alt="Photo preview" />
          )}

          <label className="span-2">
            Contact info
            <input value={form.contactInfo} onChange={update("contactInfo")} />
          </label>

          <label>
            Available from
            <input type="date" value={form.availableFrom} onChange={update("availableFrom")} />
          </label>

          <label>
            Available until
            <input type="date" value={form.availableTo} onChange={update("availableTo")} />
          </label>

          <label>
            Check-in time
            <input type="time" value={form.checkInTime} onChange={update("checkInTime")} />
          </label>

          <label>
            Check-out time
            <input type="time" value={form.checkOutTime} onChange={update("checkOutTime")} />
          </label>

          <label className="span-2">
            Status
            <select value={form.status} onChange={update("status")}>
              {PROPERTY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!creating && !form.availableFrom && !form.availableTo && (
          <p className="admin-hint">
            This listing has no availability dates. Leave them empty to keep it that way.
          </p>
        )}

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        <footer className="admin-dialog-footer">
          <button type="button" className="admin-secondary-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Saving…" : creating ? "Add property" : "Save changes"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
