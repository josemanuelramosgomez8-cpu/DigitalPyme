import { useEffect } from "react"
import { useCart } from "../../context/CartContext"
import Icon from "../common/Icon"
import { useScrollLock } from "../../hooks/useScrollLock"

export default function CartDrawer({
  onQuote,
  onNavigate,
}: {
  onQuote: (serviceNames: string[]) => void
  onNavigate: (path: string) => void
}) {
  const {
    cartItems,
    totalItems,
    isCartOpen,
    closeCart,
    currency,
    formatPrice,
    formatAmount,
    subtotal,
    hasQuotationOnlyItems,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart()

  // Lock body scroll when drawer is open
  useScrollLock(isCartOpen)

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isCartOpen) {
        closeCart()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isCartOpen, closeCart])

  if (!isCartOpen) return null

  const handleCheckoutQuote = () => {
    if (cartItems.length === 0) return
    const names = cartItems.map((item) => item.nombre)
    closeCart()
    onQuote(names)
  }

  const handleGoToCatalog = () => {
    closeCart()
    onNavigate("/catalogo-servicios")
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      aria-labelledby="cart-drawer-title"
      role="dialog"
      aria-modal="true"
    >
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-[#142B4A]/65 backdrop-blur-sm transition-opacity duration-300"
        aria-hidden="true"
        onClick={closeCart}
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-6 sm:pl-10">
        <aside className="w-screen max-w-md bg-[#FFFFFF] shadow-2xl flex flex-col border-l border-[#DCE4EE] text-[#253247]">
          {/* Header */}
          <div className="p-5 border-b border-[#DCE4EE] bg-[#F3F6FA] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#142B4A] text-[#2DD4BF] flex items-center justify-center shrink-0 shadow-xs">
                <Icon name="cart" size={20} />
              </div>
              <div className="min-w-0">
                <h2
                  id="cart-drawer-title"
                  className="text-base font-bold text-[#142B4A] leading-tight truncate"
                >
                  Carrito de Servicios
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#E6F7F5] text-[#0F9D8E] border border-[#99E2D8]">
                    {totalItems} {totalItems === 1 ? "servicio" : "servicios"}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-[#DCE4EE] text-[#142B4A]">
                    {currency}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#253247] hover:text-[#142B4A] hover:bg-[#DCE4EE]/60 transition-colors cursor-pointer shrink-0"
              onClick={closeCart}
              aria-label="Cerrar carrito"
            >
              <Icon name="x" size={20} />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F3F6FA]/60">
            {cartItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="w-16 h-16 rounded-2xl bg-white border border-[#DCE4EE] text-[#0F9D8E] flex items-center justify-center mb-4">
                  <Icon name="cart" size={30} />
                </div>
                <h3 className="text-base font-bold text-[#142B4A] mb-1">
                  Tu carrito está vacío
                </h3>
                <p className="text-xs text-[#253247] max-w-xs mb-6 leading-relaxed">
                  Aún no has agregado ningún servicio tecnológico. Explora
                  nuestro catálogo y selecciona las soluciones digitales que tu
                  empresa necesita.
                </p>
                <button
                  type="button"
                  onClick={handleGoToCatalog}
                  className="dp-cta-btn px-5 py-2.5 text-xs"
                >
                  <Icon name="spark" size={16} />
                  Ver catálogo de servicios
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-[#253247] px-1">
                  <span>Servicios seleccionados</span>
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-rose-700 hover:text-rose-900 font-semibold hover:underline cursor-pointer"
                  >
                    Vaciar todo
                  </button>
                </div>

                <div className="space-y-3">
                  {cartItems.map((item) => (
                    <article
                      key={item.slug}
                      className="p-3.5 rounded-xl bg-white border border-[#DCE4EE] shadow-2xs hover:border-[#0F9D8E]/60 transition-colors flex gap-3.5 items-start"
                    >
                      {/* Image Thumbnail */}
                      <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F3F6FA] border border-[#DCE4EE] shrink-0">
                        <img
                          src={item.imagen || "/images/services/servicio-digital.jpg"}
                          alt={item.nombre}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            ;(e.target as HTMLImageElement).src =
                              "/images/services/servicio-digital.jpg"
                          }}
                        />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] bg-[#E6F7F5] px-2 py-0.5 rounded-md border border-[#99E2D8] inline-block">
                            {item.categoria || "Servicio digital"}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.slug)}
                            className="text-[#526175] hover:text-rose-600 p-1 transition-colors cursor-pointer"
                            aria-label={`Eliminar ${item.nombre} del carrito`}
                            title="Eliminar del carrito"
                          >
                            <Icon name="trash" size={15} />
                          </button>
                        </div>

                        <h4 className="text-sm font-bold text-[#142B4A] mt-1 truncate">
                          {item.nombre}
                        </h4>

                        {item.duracion && (
                          <p className="text-[11px] text-[#526175] mt-0.5">
                            Tiempo estimado: {item.duracion}
                          </p>
                        )}

                        <div className="mt-2.5 flex items-center justify-between">
                          <strong className="text-xs font-bold text-[#142B4A]">
                            {formatPrice(item.precio_desde)}
                          </strong>

                          {/* Quantity control */}
                          <div className="flex items-center border border-[#DCE4EE] rounded-lg bg-[#F3F6FA] overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.slug, item.quantity - 1)
                              }
                              className="w-7 h-7 flex items-center justify-center text-[#142B4A] hover:bg-[#DCE4EE] transition-colors cursor-pointer"
                              aria-label="Disminuir cantidad"
                            >
                              <Icon name="minus" size={12} />
                            </button>
                            <span className="w-7 text-center text-xs font-bold text-[#142B4A] select-none">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.slug, item.quantity + 1)
                              }
                              className="w-7 h-7 flex items-center justify-center text-[#142B4A] hover:bg-[#DCE4EE] transition-colors cursor-pointer"
                              aria-label="Aumentar cantidad"
                            >
                              <Icon name="plus" size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Drawer Footer */}
          {cartItems.length > 0 && (
            <div className="p-5 border-t border-[#DCE4EE] bg-white space-y-3.5">
              {/* Subtotal summary */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#253247] font-medium">
                    Inversión estimada referencial
                  </span>
                  <strong className="text-base font-extrabold text-[#142B4A] tabular-nums">
                    {subtotal > 0
                      ? formatAmount(subtotal)
                      : "A cotizar según alcance"}
                  </strong>
                </div>
                {hasQuotationOnlyItems && (
                  <p className="text-[11px] text-[#526175] leading-tight">
                    * La inversión final dependerá del alcance técnico definido en
                    la cotización formal.
                  </p>
                )}
              </div>

              {/* Informative Assurance Note */}
              <div className="p-2.5 rounded-lg bg-[#E6F7F5] border border-[#99E2D8] text-[11px] text-[#142B4A] flex items-center gap-2">
                <span className="text-[#0F9D8E] shrink-0 font-bold">✓</span>
                <span>
                  <strong>Cotización sin compromiso:</strong> Revisaremos tu
                  solicitud y te entregaremos una propuesta formal personalizada.
                </span>
              </div>

              {/* Action Buttons: single primary Amber CTA */}
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCheckoutQuote}
                  className="dp-cta-btn w-full py-3 text-xs uppercase tracking-wider"
                >
                  <Icon name="send" size={16} />
                  Solicitar cotización formal ({totalItems})
                </button>

                <button
                  type="button"
                  onClick={handleGoToCatalog}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F3F6FA] text-[#142B4A] border border-[#DCE4EE] hover:border-[#0F9D8E] font-bold text-xs transition-colors cursor-pointer text-center"
                >
                  Ver catálogo completo
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
