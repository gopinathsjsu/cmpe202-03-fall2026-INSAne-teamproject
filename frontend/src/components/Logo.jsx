// ==========================================
// INSANE STAYS LOGO
// The logo image (original colors) on a pink circle plus
// the name. Used in the header and the footer.
// Image: public/logo-mark.png (transparent PNG).
// ==========================================
export default function Logo() {
  return (
    <>
      <span className="logo-mark" aria-hidden="true">
        <img src="/logo-mark.png" alt="" width="17" height="36" decoding="async" />
      </span>
      <span className="logo-text">
        Insane<span>Stays</span>
      </span>
    </>
  );
}
