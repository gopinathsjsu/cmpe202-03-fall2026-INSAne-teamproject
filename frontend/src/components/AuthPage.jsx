import HeroSlideshow from "./HeroSlideshow";

// ==========================================
// LOG IN / SIGN UP PAGE LAYOUT
// The account card sits over the same photo
// slideshow as the home page. The photo holds
// still while the visitor is typing in the form.
// ==========================================
export default function AuthPage({ children }) {
  return (
    <main className="auth-page has-slideshow">
      <HeroSlideshow
        root=".auth-page.has-slideshow"
        holdWhile=".auth-card"
        className="is-backdrop"
      />
      {children}
    </main>
  );
}
