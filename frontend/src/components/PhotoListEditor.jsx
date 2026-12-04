import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Star,
  Trash2,
} from "lucide-react";

import { MAX_PHOTOS, isPhotoUrl } from "../utils/photos";

// ==========================================
// PHOTO LIST EDITOR
// Hosts add photos by URL, reorder them, and
// pick a cover. The first photo is the cover
// shown on cards and search results.
// ==========================================
export default function PhotoListEditor({
  id = "photo-url",
  photos,
  onChange,
  disabled = false,
  min = 0,
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [broken, setBroken] = useState({});

  const isFull = photos.length >= MAX_PHOTOS;

  function addPhoto() {
    const url = draft.trim();

    if (!url) return;

    if (!isPhotoUrl(url)) {
      setError("Enter a full photo URL starting with http:// or https://");
      return;
    }

    if (photos.includes(url)) {
      setError("That photo is already in this listing.");
      return;
    }

    if (isFull) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }

    onChange([...photos, url]);
    setDraft("");
    setError("");
  }

  function removePhoto(index) {
    onChange(photos.filter((_, i) => i !== index));
  }

  function movePhoto(index, offset) {
    const target = index + offset;
    if (target < 0 || target >= photos.length) return;

    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function makeCover(index) {
    if (index === 0) return;
    onChange([photos[index], ...photos.filter((_, i) => i !== index)]);
  }

  return (
    <div className="photo-editor">
      <div className="form-field">
        <label htmlFor={id}>Photo URL</label>

        <div className="photo-editor-add">
          <input
            id={id}
            type="url"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (error) setError("");
            }}
            onKeyDown={(event) => {
              // Enter adds the photo instead of submitting the form.
              if (event.key === "Enter") {
                event.preventDefault();
                addPhoto();
              }
            }}
            disabled={disabled || isFull}
            placeholder="https://example.com/property.jpg"
            aria-describedby={`${id}-help`}
            aria-invalid={error ? "true" : undefined}
          />

          <button
            type="button"
            className="host-secondary-btn"
            onClick={addPhoto}
            disabled={disabled || isFull || !draft.trim()}
          >
            <ImagePlus size={16} aria-hidden="true" />
            Add photo
          </button>
        </div>

        {error ? (
          <p id={`${id}-help`} className="photo-editor-error" role="alert">
            {error}
          </p>
        ) : (
          <p
            id={`${id}-help`}
            className={`photo-editor-help${
              photos.length < min ? " is-short" : ""
            }`}
          >
            {photos.length < min
              ? `Add at least ${min} photos (${photos.length} added). `
              : `${photos.length} of ${MAX_PHOTOS} photos. `}
            The first photo is the cover guests see in search results.
          </p>
        )}
      </div>

      {photos.length > 0 && (
        <ul className="photo-editor-grid" aria-label="Listing photos">
          {photos.map((url, index) => (
            <li
              key={url}
              className={`photo-editor-item${index === 0 ? " is-cover" : ""}`}
            >
              <div className="photo-editor-thumb">
                {broken[url] ? (
                  <span className="photo-editor-broken">
                    Can't load this photo
                  </span>
                ) : (
                  <img
                    src={url}
                    alt={`Photo ${index + 1}`}
                    onError={() =>
                      setBroken((previous) => ({ ...previous, [url]: true }))
                    }
                  />
                )}

                {index === 0 && (
                  <span className="photo-editor-cover">Cover photo</span>
                )}
              </div>

              <div className="photo-editor-actions">
                <button
                  type="button"
                  onClick={() => movePhoto(index, -1)}
                  disabled={disabled || index === 0}
                  aria-label={`Move photo ${index + 1} earlier`}
                  title="Move earlier"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => movePhoto(index, 1)}
                  disabled={disabled || index === photos.length - 1}
                  aria-label={`Move photo ${index + 1} later`}
                  title="Move later"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>

                {index !== 0 && (
                  <button
                    type="button"
                    onClick={() => makeCover(index)}
                    disabled={disabled}
                    aria-label={`Make photo ${index + 1} the cover`}
                    title="Make cover photo"
                  >
                    <Star size={16} aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  className="is-danger"
                  onClick={() => removePhoto(index)}
                  disabled={disabled}
                  aria-label={`Remove photo ${index + 1}`}
                  title="Remove"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
