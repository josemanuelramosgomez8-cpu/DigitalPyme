import { HERO_SLIDES, type CleanHeroSlide } from "../data/heroSlides"
import { useCart } from "../context/CartContext"

interface HeroServiceMockupProps {
  slide: CleanHeroSlide
  onQuote?: (service?: string, message?: string) => void
  onSelectSlide?: (categoryKey: string) => void
}

const CHRISTMAS_GATEWAY_ITEMS = ["YAPE", "PLIN", "VISA", "STRIPE", "PAYPAL"] as const

function ChristmasServiceMiniPreview({ kind }: { kind: "paginas-web" | "tiendas" | "landing-pages" }) {
  if (kind === "paginas-web") {
    return (
      <div className="dp-christmas-mini-screen is-web" aria-hidden="true">
        <div className="dp-christmas-mini-topbar">
          <span className="dp-christmas-mini-logo" />
          <span className="dp-christmas-mini-nav" />
          <span className="dp-christmas-mini-cta" />
        </div>
        <div className="dp-christmas-mini-hero-band">
          <div className="dp-christmas-mini-lines">
            <span className="is-title" />
            <span className="is-sub" />
            <span className="is-btn" />
          </div>
          <div className="dp-christmas-mini-photo" />
        </div>
        <div className="dp-christmas-mini-cards-row">
          <span />
          <span />
          <span />
        </div>
      </div>
    )
  }

  if (kind === "tiendas") {
    return (
      <div className="dp-christmas-mini-screen is-store" aria-hidden="true">
        <div className="dp-christmas-mini-topbar">
          <span className="dp-christmas-mini-logo" />
          <span className="dp-christmas-mini-search" />
        </div>
        <div className="dp-christmas-mini-store-body">
          <div className="dp-christmas-mini-grid">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="dp-christmas-mini-cart">
            <span className="is-line" />
            <span className="is-line short" />
            <span className="is-checkout" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="dp-christmas-mini-screen is-landing" aria-hidden="true">
      <div className="dp-christmas-mini-topbar">
        <span className="dp-christmas-mini-logo" />
        <span className="dp-christmas-mini-cta" />
      </div>
      <div className="dp-christmas-mini-landing-body">
        <div className="dp-christmas-mini-form">
          <span className="is-field" />
          <span className="is-field" />
          <span className="is-btn wide" />
        </div>
        <div className="dp-christmas-mini-chart">
          <svg viewBox="0 0 80 38" fill="none" className="w-full h-full">
            <path
              d="M4 32 C18 30, 24 18, 36 21 C48 24, 58 8, 76 6"
              stroke="#FACC15"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M4 32 C18 30, 24 18, 36 21 C48 24, 58 8, 76 6 L76 36 L4 36 Z"
              fill="rgba(250, 204, 21, 0.16)"
            />
          </svg>
        </div>
      </div>
    </div>
  )
}

export default function HeroServiceMockup({
  slide,
  onSelectSlide,
}: HeroServiceMockupProps) {
  const isSeasonal = Boolean(slide.isSeasonal)
  const { formatPrice } = useCart()

  if (isSeasonal) {
    const webSlide = HERO_SLIDES.find((s) => s.categoryKey === "paginas-web")
    const storeSlide = HERO_SLIDES.find((s) => s.categoryKey === "tiendas")
    const landingSlide = HERO_SLIDES.find((s) => s.categoryKey === "landing-pages")

    const windowCards = [
      {
        key: "paginas-web" as const,
        label: webSlide?.tabLabel ?? "Páginas Web",
        amountPEN: webSlide?.amountPEN ?? 1250,
        positionClass: "dp-christmas-window--web",
      },
      {
        key: "tiendas" as const,
        label: storeSlide?.tabLabel ?? "Tiendas en Línea",
        amountPEN: storeSlide?.amountPEN ?? 1950,
        positionClass: "dp-christmas-window--store",
      },
      {
        key: "landing-pages" as const,
        label: landingSlide?.tabLabel ?? "Landing Pages",
        amountPEN: landingSlide?.amountPEN ?? 950,
        positionClass: "dp-christmas-window--landing",
      },
    ]

    return (
      <div className="dp-christmas-scene select-none">
        {/* Escena navideña con árbol geométrico luminoso, estrella dorada y regalo */}
        <div className="dp-christmas-tree-backdrop" aria-hidden="true">
          <img
            src={slide.image}
            alt=""
            loading="eager"
            className="dp-christmas-tree-img"
          />
        </div>

        {/* Tres ventanas visuales oscuras interactivas conectadas a formatPrice() */}
        <div className="dp-christmas-windows">
          {windowCards.map((card) => {
            const formattedPrice = formatPrice(card.amountPEN)
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onSelectSlide?.(card.key)}
                aria-label={`Ver ${card.label}, ${formattedPrice}`}
                className={`dp-christmas-window ${card.positionClass}`}
              >
                <ChristmasServiceMiniPreview kind={card.key} />
                <div className="dp-christmas-window-tag">
                  <span className="dp-christmas-window-title">{card.label}</span>
                  <span className="dp-christmas-window-price tabular-nums">
                    {formattedPrice}
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Píldora inferior derecha de pasarelas */}
        <div
          className="dp-christmas-gateways"
          aria-label="Pasarelas de pago disponibles"
        >
          <span className="dp-christmas-gateways-label">PASARELAS:</span>
          <span className="dp-christmas-gateways-items">
            {CHRISTMAS_GATEWAY_ITEMS.join(" | ")}
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full max-w-[530px] select-none group">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 bg-[#0f223d] shadow-[0_24px_60px_rgba(6,16,32,0.48)] transition-transform duration-500 group-hover:scale-[1.01]">
        <img
          src={slide.image}
          alt={slide.imageAlt}
          loading="eager"
          className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
        />

        {/* Viñeta sutil para integrar bordes de la fotografía con la base #142B4A */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(20, 43, 74, 0.14) 0%, transparent 22%, transparent 78%, rgba(20, 43, 74, 0.36) 100%)",
          }}
          aria-hidden="true"
        />

        {/* Borde interior limpio para nitidez sobre fondos oscuros y claros */}
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/12"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
