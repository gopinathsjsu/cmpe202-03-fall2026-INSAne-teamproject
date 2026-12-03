import { COUNTRY_OPTIONS } from "../utils/countries";

// ==========================================
// COUNTRY SELECT
// A dropdown of every country, United States
// first. The value is an ISO code ("US", "JP").
// ==========================================
export default function CountrySelect(props) {
  return (
    <select {...props}>
      {COUNTRY_OPTIONS.map((option) => (
        <option key={option.code} value={option.code}>
          {option.name}
        </option>
      ))}
    </select>
  );
}
