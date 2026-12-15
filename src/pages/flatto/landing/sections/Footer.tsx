import { landingContent } from "../content/landingContent";
import { Logo } from "../ui/Logo";

const { header, footer } = landingContent;

// The footer is a flat: the picture of a living room ends in a flat strip of floor, and the links
// stand on that floor below it, so the footer grows downward with its links.
export const Footer = () => (
  <footer className="footer" data-hides-sticky-cta>
    <div className="footer__room" aria-hidden="true">
      <img
        src="/flatto/images/living-room-2000.webp"
        srcSet="/flatto/images/living-room-1000.webp 1000w, /flatto/images/living-room-2000.webp 2000w"
        sizes="100vw"
        width="2000"
        height="457"
        alt=""
        loading="lazy"
        decoding="async"
      />
    </div>
    <div className="footer__floor">
      <div className="wrap footer__grid">
        <div className="footer__brand">
          <Logo name={header.brand} />
          <p>{footer.tagline}</p>
        </div>
        <nav className="footer__links" aria-label="Footer">
          {footer.links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
          <a href={footer.credit.href}>{footer.credit.label}</a>
        </nav>
        <p className="footer__note">{footer.note}</p>
      </div>
    </div>
  </footer>
);
