import { useEffect, useState } from "react"
import type { ApiService } from "./lib/api"
import {
  SERVICE_CART_KEY,
  addServicesToCart,
  readServiceCart,
  serviceImage,
} from "./utils/serviceCartStorage"
import { resolveServicePresentation } from "./constants/siteData"
import { useCart } from "./context/CartContext"
import Icon from "./components/common/Icon"
import { applyPageMetadata } from "./utils/siteSettings"

export { SERVICE_CART_KEY, addServicesToCart, readServiceCart, serviceImage }

export default function ServiceCart({
  services: _services,
  onQuote,
  onClosePortal,
  onNavigate,
  hideHeader = true,
}: {
  services: ApiService[]
  onQuote: (serviceNames: string[]) => void
  onClosePortal: () => void
  onNavigate?: (path: string) => void
  hideHeader?: boolean
}) {
  const [cartNotice, setCartNotice] = useState("")

  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    clearCart,
    formatPrice,
    formatAmount,
    subtotal,
    hasQuotationOnlyItems,
    totalItems,
    currency,
  } = useCart()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("service_reminders") === "off") {
      setCartNotice("Se retiró tu autorización para recibir recordatorios.")
    }

    const restored = () =>
      setCartNotice("Tu selección de servicios se restauró correctamente.")
    const restoreFailed = (event: Event) => {
      const message = (event as CustomEvent<string>).detail
      setCartNotice(message || "No se pudo restaurar la selección de servicios.")
    }

    window.addEventListener("digitalpyme:service-cart-restored", restored)
    window.addEventListener(
      "digitalpyme:service-cart-restore-error",
      restoreFailed,
    )
    return () => {
      window.removeEventListener("digitalpyme:service-cart-restored", restored)
      window.removeEventListener(
        "digitalpyme:service-cart-restore-error",
        restoreFailed,
      )
    }
  }, [])

  useEffect(() => {
    applyPageMetadata({
      title: "Carrito de servicios | DigitalPyme",
      description:
        "Revisa los servicios seleccionados antes de enviar tu solicitud de cotización a DigitalPyme.",
      canonicalPath: "/carrito-servicios",
      robots: "noindex, follow",
    })
  }, [])

  const goToCatalog = () => {
    if (onNavigate) {
      onNavigate("/catalogo-servicios")
      return
    }
    window.history.pushState({}, "", "/catalogo-servicios")
    window.dispatchEvent(new PopStateEvent("popstate"))
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {!hideHeader && (
        <div className="mb-6 flex items-center justify-between">
          <strong className="text-lg font-extrabold text-[#142B4A]">
            DigitalPyme
          </strong>
          <button
            type="button"
            onClick={onClosePortal}
            className="text-xs font-bold text-[#142B4A] hover:text-[#0F9D8E] cursor-pointer"
          >
            Volver al inicio
          </button>
        </div>
      )}

      {/* Subnavegación alineada a .dp-public */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8 pb-4 border-b border-[#DCE4EE]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToCatalog}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-[#142B4A] hover:border-[#0F9D8E] border border-[#DCE4EE] transition-colors cursor-pointer"
          >
            Explorar catálogo
          </button>
          <span className="px-4 py-2 rounded-xl text-xs font-bold bg-[#142B4A] text-white inline-flex items-center gap-2">
            <Icon name="cart" size={14} />
            Carrito de servicios ({totalItems})
          </span>
        </div>

        <button
          type="button"
          onClick={onClosePortal}
          className="text-xs font-bold text-[#526175] hover:text-[#142B4A] transition-colors cursor-pointer"
        >
          ← Volver a la página principal
        </button>
      </div>

      {cartNotice && (
        <p
          className="mb-6 p-3.5 rounded-xl bg-[#E6F7F5] border border-[#99E2D8] text-[#142B4A] text-xs font-semibold"
          role="status"
        >
          {cartNotice}
        </p>
      )}

      <div className="mb-8 space-y-2">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#DCE4EE] text-xs font-bold uppercase tracking-wider text-[#0F9D8E]">
          Tu selección · Moneda {currency}
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#142B4A] m-0">
          Carrito de servicios
        </h1>
        <p className="text-sm text-[#253247] max-w-2xl m-0">
          Revisa los servicios o planes que seleccionaste, ajusta cantidades y
          solicita tu propuesta formal sin compromiso.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          className="lg:col-span-8 bg-white rounded-2xl border border-[#DCE4EE] overflow-hidden shadow-2xs"
          aria-label="Servicios seleccionados"
        >
          <div className="px-5 py-4 border-b border-[#DCE4EE] bg-[#F3F6FA] flex items-center justify-between gap-4">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#142B4A]">
              Detalle de servicios ({totalItems})
            </span>
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
              >
                Vaciar carrito
              </button>
            )}
          </div>

          {cartItems.length === 0 ? (
            <div className="p-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F3F6FA] border border-[#DCE4EE] text-[#0F9D8E] flex items-center justify-center">
                <Icon name="cart" size={26} />
              </div>
              <h2 className="text-lg font-bold text-[#142B4A] m-0">
                Tu carrito está vacío
              </h2>
              <p className="text-xs sm:text-sm text-[#253247] max-w-sm mx-auto m-0">
                Agrega los servicios o planes que te interesan para preparar tu
                solicitud de cotización.
              </p>
              <button
                className="dp-cta-btn text-xs"
                type="button"
                onClick={goToCatalog}
              >
                Explorar catálogo de servicios
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#DCE4EE]">
              {cartItems.map((item) => {
                const resolved = resolveServicePresentation({
                  nombre: item.nombre,
                  slug: item.slug,
                  categoria: item.categoria ?? null,
                  precio_desde: item.precio_desde ?? null,
                  duracion: item.duracion ?? null,
                  descripcion: item.descripcion ?? null,
                  activo: true,
                  orden: 1,
                })
                return (
                  <article
                    key={item.slug}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <img
                        src={item.imagen || "/images/services/servicio-digital.jpg"}
                        alt={item.nombre}
                        className="w-16 h-16 rounded-xl object-cover border border-[#DCE4EE] bg-[#F3F6FA] shrink-0"
                        onError={(e) => {
                          ;(e.target as HTMLImageElement).src =
                            "/images/services/servicio-digital.jpg"
                        }}
                      />
                      <div className="min-w-0 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E] text-[10px] font-bold uppercase tracking-wider">
                          {item.categoria || resolved.categoryLabel}
                        </span>
                        <h3 className="text-base font-bold text-[#142B4A] m-0 truncate">
                          {item.nombre}
                        </h3>
                        {(item.duracion || resolved.deliveryLabel) && (
                          <p className="text-xs text-[#526175] m-0">
                            Tiempo estimado:{" "}
                            {item.duracion || resolved.deliveryLabel}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <strong className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                        {formatPrice(
                          item.precio_desde ?? resolved.effectivePricePen,
                        )}
                      </strong>

                      <div className="flex items-center border border-[#DCE4EE] rounded-lg bg-[#F3F6FA]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.slug, item.quantity - 1)
                          }
                          aria-label={`Disminuir cantidad de ${item.nombre}`}
                          className="w-8 h-8 flex items-center justify-center text-[#142B4A] hover:bg-[#DCE4EE] cursor-pointer"
                        >
                          <Icon name="minus" size={12} />
                        </button>
                        <span className="w-8 text-center text-xs font-bold text-[#142B4A]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.slug, item.quantity + 1)
                          }
                          aria-label={`Aumentar cantidad de ${item.nombre}`}
                          className="w-8 h-8 flex items-center justify-center text-[#142B4A] hover:bg-[#DCE4EE] cursor-pointer"
                        >
                          <Icon name="plus" size={12} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.slug)}
                        aria-label={`Quitar ${item.nombre} del carrito`}
                        className="p-2 rounded-lg text-[#526175] hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE4EE] p-6 space-y-4 shadow-2xs">
          <h2 className="text-lg font-bold text-[#142B4A] m-0">
            Resumen de solicitud
          </h2>

          <div className="space-y-2.5 text-sm border-y border-[#DCE4EE] py-4">
            <div className="flex items-center justify-between text-[#253247]">
              <span>Servicios seleccionados</span>
              <strong className="text-[#142B4A]">{totalItems}</strong>
            </div>
            <div className="flex items-center justify-between text-[#253247]">
              <span>Inversión estimada ({currency})</span>
              <strong className="text-base font-extrabold text-[#142B4A] tabular-nums">
                {subtotal > 0 ? formatAmount(subtotal) : "A cotizar"}
              </strong>
            </div>
            {hasQuotationOnlyItems && (
              <p className="text-[11px] text-[#526175] m-0">
                * Incluye servicios cuyo monto final se define según alcance.
              </p>
            )}
          </div>

          <div className="p-3 rounded-xl bg-[#E6F7F5] border border-[#99E2D8] text-xs text-[#142B4A]">
            Enviar la solicitud no genera ningún cobro automático; recibirás
            una propuesta formal para revisar y aprobar.
          </div>

          <button
            className="dp-cta-btn w-full text-xs uppercase tracking-wider"
            type="button"
            disabled={cartItems.length === 0}
            onClick={() =>
              onQuote(cartItems.map((item) => item.nombre))
            }
          >
            Solicitar cotización formal
          </button>

          <button
            type="button"
            onClick={goToCatalog}
            className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#DCE4EE] hover:border-[#0F9D8E] text-[#142B4A] text-xs font-bold cursor-pointer"
          >
            Seguir explorando servicios
          </button>
        </aside>
      </div>
    </div>
  )
}
