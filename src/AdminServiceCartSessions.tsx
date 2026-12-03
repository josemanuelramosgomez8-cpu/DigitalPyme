import { useCallback, useEffect, useState } from "react"
import {
  getAdminAbandonedServiceCarts,
  sendAdminServiceCartReminder,
  type AdminAbandonedServiceCart,
} from "./lib/api"

function whatsappUrl(cart: AdminAbandonedServiceCart): string | null {
  if (!cart.phone || !cart.communications_consented) return null
  const digits = cart.phone.replace(/\D/g, "")
  if (digits.length < 8 || digits.length > 15) return null

  const serviceList = cart.items
    .map((item) => `${item.name} × ${item.quantity}`)
    .join(", ")
  const message = [
    `Hola${cart.customer_name ? ` ${cart.customer_name}` : ""}, guardamos tu selección de servicios de DigitalPyme.`,
    `Servicios: ${serviceList}.`,
    `Moneda de referencia: ${cart.currency}.`,
    "Si aún te interesa, puedes retomar tu cotización aquí:",
    cart.restore_url,
  ].join(" ")

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

export default function AdminServiceCartSessions({ token }: { token: string }) {
  const [carts, setCarts] = useState<AdminAbandonedServiceCart[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const refresh = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setCarts(await getAdminAbandonedServiceCarts(token))
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudieron cargar las cotizaciones pendientes.",
      )
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const sendReminder = async (cart: AdminAbandonedServiceCart) => {
    setBusyId(cart.id)
    setError("")
    setNotice("")
    try {
      const result = await sendAdminServiceCartReminder(token, cart.id)
      setCarts((current) =>
        current.map((item) =>
          item.id === cart.id
            ? { ...item, reminders_sent: result.reminders_sent }
            : item,
        ),
      )
      setNotice(result.mensaje)
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "No se pudo preparar el recordatorio.",
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="portal-panel admin-service-carts">
      <div className="panel-head">
        <div>
          <h2>Cotizaciones de servicios sin finalizar</h2>
          <p>
            Selecciones con al menos una hora sin actividad. Solo se puede
            contactar a quien autorizó expresamente un recordatorio.
          </p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          disabled={loading}
          onClick={() => void refresh()}
        >
          {loading ? "Actualizando..." : "Actualizar"}
        </button>
      </div>

      {error && <p className="form-status error">{error}</p>}
      {notice && <p className="form-status success">{notice}</p>}
      {loading && <p>Cargando selecciones pendientes...</p>}
      {!loading && carts.length === 0 && (
        <p>No hay selecciones de servicios abandonadas por el momento.</p>
      )}

      {carts.map((cart) => {
        const whatsapp = whatsappUrl(cart)
        const canEmail =
          cart.communications_consented &&
          Boolean(cart.email) &&
          cart.reminders_sent < 1
        const currencyLabel = cart.currency === "USD" ? "$ USD" : "S/ PEN"

        return (
          <article className="admin-service-cart" key={cart.id}>
            <div>
              <h3>{cart.customer_name || "Cliente sin nombre"}</h3>
              <p>
                Última actividad:{" "}
                {new Date(cart.last_activity_at).toLocaleString("es-PE")}
                {" · "}
                Moneda: {currencyLabel}
              </p>
              <ul>
                {cart.items.map((item) => (
                  <li key={item.slug}>
                    {item.name} × {item.quantity}
                  </li>
                ))}
              </ul>
              <p>
                {cart.email || "Sin correo"}
                {" · "}
                {cart.phone || "Sin WhatsApp"}
                {" · "}
                {cart.communications_consented
                  ? "Autorizó recordatorio"
                  : "Sin autorización de contacto"}
              </p>
            </div>
            <div className="admin-service-cart-actions">
              <button
                className="button"
                type="button"
                disabled={!canEmail || busyId === cart.id}
                onClick={() => void sendReminder(cart)}
              >
                {busyId === cart.id
                  ? "Enviando..."
                  : cart.reminders_sent > 0
                    ? "Recordatorio enviado"
                    : "Enviar correo"}
              </button>
              {whatsapp && (
                <a
                  className="button button-secondary"
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Preparar WhatsApp
                </a>
              )}
              <a
                className="admin-service-cart-link"
                href={cart.restore_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Revisar enlace de recuperación
              </a>
            </div>
          </article>
        )
      })}
    </section>
  )
}
