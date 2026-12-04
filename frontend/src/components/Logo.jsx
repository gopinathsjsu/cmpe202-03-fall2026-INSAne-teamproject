// ==========================================
// INSANE STAYS LOGO
// A house mark in a brand-colored tile plus the
// name. Used in the header and the footer.
// ==========================================
export default function Logo() {
  return (
    <>
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20">
          <path
            d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"
            fill="currentColor"
          />
        </svg>
      </span>
      <span className="logo-text">
        Insane<span>Stays</span>
      </span>
    </>
  );
}
