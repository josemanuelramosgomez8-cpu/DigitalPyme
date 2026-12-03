import { useCallback, useEffect, useState } from "react"
import { HERO_SLIDES } from "../data/heroSlides"
import HeroServiceMockup from "./HeroServiceMockup"
import { useCart } from "../context/CartContext"
import Icon from "./common/Icon"

interface HeroCarouselProps {
  onQuote: (service?: string, message?: string) => void
  onNavigate?: (path: string) => void
  hasProjects?: boolean
}

function HeroCarouselArrows({
  onPrev,
  onNext,
  christmas,
}: {
  onPrev: () => void
  onNext: () => void
  christmas: boolean
}) {
  const baseClass = christmas
    ? "dp-hero-arrow--navidad hidden xl:flex absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full items-center justify-center transition-colors z-30 cursor-pointer"
    : "hidden xl:flex absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 items-center justify-center transition-colors z-30 cursor-pointer"

  return (
    <>
      <button
        type="button"
        onClick={onPrev}
        aria-label="Diapositiva anterior"
        className={`left-5 ${baseClass}`}
      >
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.2"
            d="M15 19l-7-7 7-7"
          />
        </svg>
      </button>

      <button
        type="button"
        onClick={onNext}
        aria-label="Diapositiva siguiente"
        className={`right-5 ${baseClass}`}
      >
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.2"
            d="M9 5l7 7-7 7"
          />
        </svg>
      </button>
    </>
  )
}

export default function HeroCarousel({
  onQuote,
  onNavigate,
}: HeroCarouselProps) {
  const [activeSlide, setActiveSlide] = useState<number>(0)
  const { currency, formatPrice, formatAmount } = useCart()
  const [isPaused, setIsPaused] = useState<boolean>(false)
  const [manualPaused, setManualPaused] = useState<boolean>(false)
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  )

  const slideCount = HERO_SLIDES.length
  const currentSlide = HERO_SLIDES[activeSlide] ?? HERO_SLIDES[0]
  const isChristmasSlide = Boolean(currentSlide.isSeasonal)

  useEffect(() => {
    if (typeof window === "undefined") return
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mediaQuery.addEventListener("change", onChange)
    return () => mediaQuery.removeEventListener("change", onChange)
  }, [])

  const goToNext = useCallback(() => {
    setActiveSlide((prev) => (prev + 1) % slideCount)
  }, [slideCount])

  const goToPrev = useCallback(() => {
    setActiveSlide((prev) => (prev - 1 + slideCount) % slideCount)
  }, [slideCount])

  useEffect(() => {
    if (isPaused || manualPaused || reducedMotion) return
    const interval = window.setInterval(goToNext, 6500)
    return () => window.clearInterval(interval)
  }, [isPaused, manualPaused, reducedMotion, goToNext])

  const syncedPrice = formatPrice(currentSlide.amountPEN)
  const syncedRegularPrice = currentSlide.regularAmountPEN
    ? formatAmount(currentSlide.regularAmountPEN)
    : null

  const buildHeroQuoteMessage = () => {
    if (currentSlide.isSeasonal) {
      return `Campaña Navideña 20% OFF · Plan Profesional de Landing pages (${currency}) - Promoción: ${syncedPrice}${syncedRegularPrice ? ` (Antes ${syncedRegularPrice})` : ""}`
    }
    if (currentSlide.categoryKey === "landing-pages") {
      return `Quiero cotizar el plan Profesional de Planes de landing pages (${syncedPrice}).`
    }
    if (currentSlide.categoryKey === "paginas-web") {
      return `Quiero cotizar el plan Profesional de Planes de páginas web (${syncedPrice}).`
    }
    if (currentSlide.categoryKey === "tiendas") {
      return `Quiero cotizar el plan Profesional de Planes de tiendas virtuales (${syncedPrice}).`
    }
    return `Interés en ${currentSlide.tabLabel} (${currency}) - Inversión: ${syncedPrice}`
  }

  const handleSecondaryAction = () => {
    if (!onNavigate) {
      onQuote(
        currentSlide.serviceTarget,
        `Orientación sobre ${currentSlide.tabLabel} (${currency})`,
      )
      return
    }
    if (currentSlide.secondaryCtaPath) {
      onNavigate(currentSlide.secondaryCtaPath)
      return
    }
    if (currentSlide.secondaryCtaLabel?.toLowerCase().includes("planes")) {
      onNavigate("/precios")
    } else {
      onNavigate("/#servicios")
    }
  }

  const handleSelectSlideByKey = useCallback((categoryKey: string) => {
    const idx = HERO_SLIDES.findIndex((s) => s.categoryKey === categoryKey)
    if (idx >= 0) setActiveSlide(idx)
  }, [])

  return (
    <section
      id="inicio"
      aria-roledescription="carrusel"
      aria-label="Promociones y soluciones principales de DigitalPyme"
      className={isChristmasSlide ? "dp-hero dp-hero--navidad" : "dp-hero"}
      style={
        isChristmasSlide ? undefined : { background: currentSlide.theme.bgGradient }
      }
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(e) => {
        if (
          !(e.relatedTarget instanceof Node) ||
          !e.currentTarget.contains(e.relatedTarget)
        ) {
          setIsPaused(false)
        }
      }}
    >
      <div
        className={isChristmasSlide ? "dp-hero-stage--navidad" : undefined}
        style={
          isChristmasSlide
            ? { background: currentSlide.theme.bgGradient }
            : undefined
        }
      >
        {/* Retícula / destellos sutiles sobre el fondo del Hero */}
        <div
          className={`absolute inset-0 pointer-events-none ${
            isChristmasSlide ? "dp-hero-pattern--navidad" : ""
          }`}
          style={
            isChristmasSlide
              ? undefined
              : {
                  backgroundImage:
                    "radial-gradient(rgba(255,255,255,0.045) 1px, transparent 1px)",
                  backgroundSize: "30px 30px",
                }
          }
          aria-hidden="true"
        />

        {/* Flechas de navegación */}
        <HeroCarouselArrows
          onPrev={goToPrev}
          onNext={goToNext}
          christmas={isChristmasSlide}
        />

        {/* Contenido principal (misma altura en los 5 slides) */}
        <div className="dp-hero-inner">
          <div key={activeSlide} className="hero-slide-copy">
            <div className="flex flex-wrap items-center gap-2">
              {isChristmasSlide ? (
                <div className="dp-hero-badge dp-hero-badge--navidad">
                  <span>
                    {currentSlide.badgeText}
                    {currentSlide.badgeDiscount
                      ? ` - ${currentSlide.badgeDiscount}`
                      : ""}
                  </span>
                </div>
              ) : (
                <div className="dp-hero-badge">
                  <span>{currentSlide.badgeText}</span>
                  {currentSlide.badgeDiscount && (
                    <span className="dp-hero-tag">
                      {currentSlide.badgeDiscount}
                    </span>
                  )}
                </div>
              )}
            </div>

            <h1 className="dp-hero-headline">
              {currentSlide.headlinePrefix}{" "}
              <span className={currentSlide.theme.tagColor}>
                {currentSlide.headlineHighlight}
              </span>{" "}
              {currentSlide.headlineSuffix}
            </h1>

            <p className="dp-hero-subtitle">{currentSlide.subtitle}</p>

            {isChristmasSlide ? (
              <div className="dp-hero-actions dp-hero-actions--navidad">
                <button
                  type="button"
                  onClick={() =>
                    onQuote(currentSlide.serviceTarget, buildHeroQuoteMessage())
                  }
                  className="dp-hero-cta dp-hero-cta--navidad"
                >
                  <span>{currentSlide.ctaLabel}</span>
                </button>

                <div className="dp-hero-price--navidad">
                  <div className="dp-hero-price-row--navidad">
                    <span className="dp-hero-price-label--navidad">
                      INVERSIÓN:
                    </span>
                    <strong className="tabular-nums">{syncedPrice}</strong>
                  </div>
                  {syncedRegularPrice && (
                    <del className="dp-hero-price-before--navidad tabular-nums">
                      Antes {syncedRegularPrice}
                    </del>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Bloque de inversión sincronizado con moneda PEN / USD */}
                <div className="mb-6 inline-flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl bg-[#0E2038]/85 border border-white/15">
                  <span className="text-xs font-semibold text-[#DCE4EE] uppercase tracking-wider">
                    Inversión:
                  </span>
                  <strong className="text-lg font-extrabold tabular-nums text-white">
                    {syncedPrice}
                  </strong>
                  {syncedRegularPrice && (
                    <del className="text-xs text-[#CBD5E1]/80 tabular-nums">
                      Antes {syncedRegularPrice}
                    </del>
                  )}
                </div>

                <div className="dp-hero-actions">
                  <button
                    type="button"
                    onClick={() =>
                      onQuote(
                        currentSlide.serviceTarget,
                        buildHeroQuoteMessage(),
                      )
                    }
                    className="dp-hero-cta"
                  >
                    <Icon name="spark" size={17} />
                    <span>{currentSlide.ctaLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSecondaryAction}
                    className="min-h-[50px] px-5 rounded-xl border border-white/25 bg-white/8 hover:bg-white/15 text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center gap-2"
                  >
                    <span>
                      {currentSlide.secondaryCtaLabel || "Explorar soluciones"}
                    </span>
                    <Icon name="arrow" size={15} />
                  </button>
                </div>
              </>
            )}
          </div>

          <div
            key={`media-${activeSlide}`}
            className="hero-media-column flex items-center justify-center"
          >
            <HeroServiceMockup
              slide={currentSlide}
              onQuote={onQuote}
              onSelectSlide={handleSelectSlideByKey}
            />
          </div>
        </div>
      </div>

      {/* Barra inferior unificada de pestañas y control de rotación */}
      <div
        className={
          isChristmasSlide
            ? "dp-hero-tabs-bar--navidad"
            : "relative z-25 w-full max-w-[1240px] mx-auto px-4 pb-5 flex flex-wrap items-center justify-between gap-3"
        }
      >
        <div
          className={
            isChristmasSlide
              ? "dp-hero-tabs-bar-inner--navidad"
              : "w-full flex flex-wrap items-center justify-between gap-3"
          }
        >
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Categorías destacadas del banner"
          >
            {HERO_SLIDES.map((slide, index) => {
              const isActive = index === activeSlide
              const isSeasonalTab = Boolean(slide.isSeasonal)
              return (
                <button
                  key={slide.categoryKey}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSlide(index)}
                  className={
                    isChristmasSlide
                      ? `dp-hero-tab--navidad-bar ${
                          isActive
                            ? isSeasonalTab
                              ? "is-seasonal-active"
                              : "is-active"
                            : ""
                        }`
                      : `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          isActive
                            ? "bg-[#0F9D8E] text-white shadow-xs"
                            : "bg-white/10 text-[#DCE4EE] hover:bg-white/18 hover:text-white"
                        }`
                  }
                >
                  {isSeasonalTab ? (
                    <>
                      <span>Navidad</span>
                      <span
                        className={
                          isChristmasSlide
                            ? "dp-hero-tab-badge--navidad"
                            : "px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none bg-[#FACC15]/20 text-[#FDE047]"
                        }
                      >
                        {slide.badgeDiscount || "20% OFF"}
                      </span>
                    </>
                  ) : (
                    slide.tabLabel
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                isChristmasSlide ? "text-[#526175]" : "text-[#CBD5E1]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  reducedMotion || manualPaused
                    ? "bg-amber-400"
                    : "bg-emerald-500"
                }`}
                aria-hidden="true"
              />
              {reducedMotion
                ? "Movimiento reducido"
                : manualPaused
                  ? "Rotación pausada"
                  : "Rotación activa"}
            </span>

            <button
              type="button"
              onClick={() => setManualPaused((prev) => !prev)}
              disabled={reducedMotion}
              aria-pressed={manualPaused || reducedMotion}
              aria-label={
                reducedMotion
                  ? "Rotación automática desactivada por preferencia de movimiento reducido"
                  : manualPaused
                    ? "Reanudar rotación automática del banner"
                    : "Pausar rotación automática del banner"
              }
              className={`px-3 py-1.5 rounded-lg border text-[11px] font-bold ${
                reducedMotion
                  ? "opacity-60 cursor-not-allowed"
                  : "cursor-pointer"
              } ${
                isChristmasSlide
                  ? "dp-hero-pause-btn--navidad"
                  : "bg-white/10 hover:bg-white/18 border-white/15 text-[#DCE4EE]"
              }`}
            >
              {reducedMotion || manualPaused ? "▶ Reanudar" : "❚❚ Pausar"}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
