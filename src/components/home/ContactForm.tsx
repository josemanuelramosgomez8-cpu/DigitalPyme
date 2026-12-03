import React, { useEffect, useState } from "react"
import Icon from "../common/Icon"
import { submitLead, type ApiService } from "../../lib/api"
import {
  fallbackServices,
  resolveServicePresentation,
  separarContacto,
} from "../../constants/siteData"
import { useCart } from "../../context/CartContext"

export default function ContactForm({
  services,
  onOpenQuote,
}: {
  services: ApiService[]
  onOpenQuote?: () => void
}) {
  const {
    cartItems,
    subtotal,
    hasQuotationOnlyItems,
    formatAmount,
    openCart,
    currency,
  } = useCart()
  const [nombre, setNombre] = useState("")
  const [empresa, setEmpresa] = useState("")
  const [servicio, setServicio] = useState(fallbackServices[0].nombre)
  const [contacto, setContacto] = useState("")
  const [estado, setEstado] = useState<"idle" | "enviando" | "ok" | "error">(
    "idle",
  )
  const [error, setError] = useState("")
  const [respuesta, setRespuesta] = useState<{
    emailEnviado: boolean
    whatsappUrl: string | null
  } | null>(null)

  const servicioSeleccionado = services.find((item) => item.nombre === servicio)
  const resolvedSelected = servicioSeleccionado
    ? resolveServicePresentation(servicioSeleccionado)
    : null
  const inversionEstimada = resolvedSelected?.effectivePricePen ?? null
  const inversionDelCarrito =
    cartItems.length === 0
      ? null
      : subtotal > 0
        ? `${formatAmount(subtotal)}${
            hasQuotationOnlyItems ? " + servicios a cotizar" : ""
          }`
        : "A cotizar según alcance"
  const inversionMostrada =
    inversionDelCarrito ??
    (inversionEstimada === null
      ? "A cotizar"
      : `${formatAmount(inversionEstimada)}${
          resolvedSelected?.isMonthly ? " / mes" : ""
        }`)

  useEffect(() => {
    if (
      services.length > 0 &&
      !services.some((item) => item.nombre === servicio)
    ) {
      setServicio(services[0].nombre)
    }
  }, [services, servicio])

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!nombre.trim()) {
      setEstado("error")
      setError("Escribe tu nombre para poder registrar la solicitud.")
      return
    }
    if (!contacto.trim()) {
      setEstado("error")
      setError("Escribe un correo o número de WhatsApp para poder contactarte.")
      return
    }
    if (
      contacto.includes("@") &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacto.trim())
    ) {
      setEstado("error")
      setError(
        "Revisa el formato del correo electrónico o ingresa tu número de WhatsApp.",
      )
      return
    }
    setEstado("enviando")

    const serviceSummary =
      cartItems.length > 0
        ? cartItems
            .map((item) =>
              item.quantity > 1
                ? `${item.nombre} (x${item.quantity})`
                : item.nombre,
            )
            .join(", ")
        : servicio

    const cartContextNote =
      cartItems.length > 0
        ? `Consulta desde contacto con carrito (${currency}): ${serviceSummary}. Inversión referencial: ${inversionMostrada}.`
        : `Servicio de interés (${currency}): ${servicio}. Inversión referencial: ${inversionMostrada}.`

    try {
      const result = await submitLead({
        nombre: nombre.trim(),
        empresa: empresa.trim(),
        servicio: serviceSummary,
        mensaje: cartContextNote,
        ...separarContacto(contacto),
      })
      setRespuesta({
        emailEnviado: result.email_enviado,
        whatsappUrl: result.whatsapp_url,
      })
      setEstado("ok")
      setNombre("")
      setEmpresa("")
      setServicio(services[0]?.nombre ?? "")
      setContacto("")
    } catch (submitError) {
      setRespuesta(null)
      setEstado("error")
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo enviar la solicitud. Verifica tu conexión e inténtalo otra vez.",
      )
    }
  }

  return (
    <form className="contact-form" onSubmit={enviar}>
      <div className="field-row">
        <label>
          <span>Nombre</span>
          <input
            required
            maxLength={255}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Tu nombre"
          />
        </label>
        <label>
          <span>Empresa</span>
          <input
            value={empresa}
            onChange={(e) => setEmpresa(e.target.value)}
            placeholder="Nombre de tu negocio"
          />
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#142B4A]">
            {cartItems.length > 0
              ? `Servicios en tu carrito (${cartItems.length})`
              : "Servicio de interés"}
          </span>
          {cartItems.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={openCart}
                className="text-[11px] font-bold text-[#0F9D8E] hover:underline cursor-pointer"
              >
                Editar carrito
              </button>
              {onOpenQuote && (
                <button
                  type="button"
                  onClick={onOpenQuote}
                  className="text-[11px] font-bold text-[#142B4A] hover:text-[#0F9D8E] underline cursor-pointer"
                >
                  Ir al cotizador →
                </button>
              )}
            </div>
          )}
        </div>

        {cartItems.length > 0 ? (
          <div
            className="flex flex-wrap gap-2 pt-1"
            role="list"
            aria-label="Servicios añadidos al carrito"
          >
            {cartItems.map((item) => (
              <span
                key={item.slug}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#99E2D8] bg-[#E6F7F5] px-3 py-1.5 text-xs font-bold text-[#142B4A]"
                role="listitem"
              >
                <span>{item.nombre}</span>
                {item.quantity > 1 && (
                  <span className="text-[#0F9D8E]">× {item.quantity}</span>
                )}
              </span>
            ))}
          </div>
        ) : (
          <select
            value={servicio}
            onChange={(e) => setServicio(e.target.value)}
            className="w-full py-2.5 border-b border-[#DCE4EE] bg-transparent text-sm text-[#142B4A] focus:outline-none focus:border-[#0F9D8E]"
            aria-label="Servicio de interés"
          >
            {services.map((item) => (
              <option key={item.id ?? item.nombre} value={item.nombre}>
                {item.nombre}
              </option>
            ))}
          </select>
        )}

        <small
          className="block text-left text-xs font-semibold text-[#526175]"
          aria-live="polite"
        >
          Inversión estimada ({currency}):{" "}
          <strong className="text-[#142B4A]">{inversionMostrada}</strong>
        </small>
      </div>

      <label>
        <span>Correo o WhatsApp</span>
        <input
          required
          maxLength={255}
          value={contacto}
          onChange={(e) => setContacto(e.target.value)}
          placeholder="ej. hola@digitalpyme.pe o 987654321"
        />
      </label>

      {estado === "ok" && (
        <p className="form-status success">
          ¡Gracias! Tu solicitud fue enviada correctamente.
          {respuesta &&
            !respuesta.emailEnviado &&
            " No pudimos enviar el aviso por correo."}
          {respuesta?.whatsappUrl && (
            <>
              {" "}
              <a href={respuesta.whatsappUrl} target="_blank" rel="noreferrer">
                Continuar por WhatsApp
              </a>
            </>
          )}
        </p>
      )}
      {estado === "error" && (
        <p className="form-status error">
          {error || "No pudimos enviar tu mensaje. Inténtalo otra vez."}
        </p>
      )}

      <button
        type="submit"
        className="dp-cta-btn w-full"
        disabled={estado === "enviando"}
      >
        <Icon name="send" size={17} />
        {estado === "enviando" ? "Enviando..." : "Solicitar presupuesto"}
      </button>
    </form>
  )
}
