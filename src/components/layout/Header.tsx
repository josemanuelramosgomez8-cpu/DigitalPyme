import { useEffect, useState } from "react"
import Brand from "../common/Brand"
import Icon from "../common/Icon"
import { useCart } from "../../context/CartContext"

const NAV_ITEMS = [
  { label: "Servicios", href: "/#servicios" },
  { label: "Catálogo", href: "/catalogo-servicios" },
  { label: "Precios", href: "/precios" },
  { label: "Proyectos", href: "/#proyectos" },
  { label: "Contacto", href: "/#contacto" },
] as const

const MOBILE_EXTRA_NAV = [
  { label: "Cómo trabajamos", href: "/#proceso" },
] as const

export default function Header({
  onQuote,
  onPortal,
  onNavigate,
}: {
  onQuote: () => void
  onPortal: () => void
  onNavigate: (path: string) => void
}) {
  const [open, setOpen] = useState(false)
  const { totalItems, openCart, currency, setCurrency } = useCart()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open])

  const handleLinkClick = (path: string) => {
    setOpen(false)
    onNavigate(path)
  }

  const currentPath =
    typeof window !== "undefined" ? window.location.pathname : "/"

  const isNavItemActive = (href: string) => {
    if (href.startsWith("/#")) return false
    return currentPath === href
  }

  return (
    <header className="dp-header">
      <div className="dp-header-inner">
        <a
          href="/#inicio"
          className="brand-link"
          aria-label="DigitalPyme inicio"
          onClick={(event) => {
            event.preventDefault()
            handleLinkClick("/#inicio")
          }}
        >
          <Brand />
        </a>

        <nav aria-label="Navegación principal" className="dp-nav">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item.href)
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`dp-nav-link ${active ? "is-active" : ""}`}
                onClick={(event) => {
                  event.preventDefault()
                  handleLinkClick(item.href)
                }}
              >
                {item.label}
              </a>
            )
          })}
        </nav>

        <div className="dp-header-actions">
          {/* Único selector global de moneda PEN / USD (Variante A) */}
          <div
            className="dp-currency-switch"
            role="group"
            aria-label="Selector de moneda"
          >
            <button
              type="button"
              onClick={() => setCurrency("PEN")}
              aria-pressed={currency === "PEN"}
              title="Mostrar precios en Soles (PEN)"
            >
              PEN
            </button>
            <button
              type="button"
              onClick={() => setCurrency("USD")}
              aria-pressed={currency === "USD"}
              title="Mostrar precios en Dólares (USD)"
            >
              USD
            </button>
          </div>

          <button
            type="button"
            className="dp-portal-btn dp-header-portal-desktop"
            onClick={() => {
              setOpen(false)
              onPortal()
            }}
          >
            <Icon name="user" size={16} />
            <span>Ingresar</span>
          </button>

          <button
            type="button"
            onClick={openCart}
            className="dp-cart-btn"
            aria-label={`Ver carrito de compras con ${totalItems} servicios`}
            title="Ver carrito de servicios"
          >
            <Icon name="cart" size={18} />
            <span className="hidden md:inline">Carrito</span>
            {totalItems > 0 && (
              <span className="dp-cart-badge" aria-hidden="true">
                {totalItems}
              </span>
            )}
          </button>

          <button
            type="button"
            className="dp-cta-btn dp-header-cta-desktop"
            onClick={() => {
              setOpen(false)
              onQuote()
            }}
          >
            Cotizar
          </button>

          <button
            className="dp-menu-btn"
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="primary-navigation-mobile"
          >
            <Icon name={open ? "x" : "menu"} size={20} />
          </button>
        </div>
      </div>

      {/* Panel móvil limpio */}
      <nav
        id="primary-navigation-mobile"
        aria-label="Navegación móvil"
        className={`dp-mobile-panel ${open ? "is-open" : ""}`}
      >
        {[...NAV_ITEMS, ...MOBILE_EXTRA_NAV].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="py-1.5 text-sm font-semibold text-[#253247] hover:text-[#0F9D8E]"
            onClick={(event) => {
              event.preventDefault()
              handleLinkClick(item.href)
            }}
          >
            {item.label}
          </a>
        ))}

        <div className="pt-2 border-t border-slate-200 flex flex-col gap-2.5">
          <button
            type="button"
            className="dp-portal-btn justify-center w-full"
            onClick={() => {
              setOpen(false)
              onPortal()
            }}
          >
            <Icon name="user" size={16} />
            <span>Ingresar al portal</span>
          </button>

          <button
            type="button"
            className="dp-cta-btn w-full"
            onClick={() => {
              setOpen(false)
              onQuote()
            }}
          >
            Solicitar cotización
          </button>
        </div>
      </nav>
    </header>
  )
}
