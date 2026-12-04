import { Search, X } from "lucide-react";

// ==========================================
// HOST SEARCH BAR
// Text search used on the host's My Listings
// and My Reservations pages. Filtering happens
// in the page; this only renders the input.
// ==========================================
export default function HostSearchBar({
  id,
  value,
  onChange,
  placeholder,
  label = "Search",
  resultText,
  disabled = false,
}) {
  return (
    <div className="host-search">
      <label className="host-search-field" htmlFor={id}>
        <Search size={18} aria-hidden="true" />

        <span className="visually-hidden">{label}</span>

        <input
          id={id}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onChange("");
          }}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
        />

        {value && (
          <button
            type="button"
            className="host-search-clear"
            onClick={() => onChange("")}
            aria-label="Clear search"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </label>

      {resultText && (
        <p className="host-search-count" role="status">
          {resultText}
        </p>
      )}
    </div>
  );
}
