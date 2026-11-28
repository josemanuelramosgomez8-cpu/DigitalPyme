import React, { useEffect, useState } from "react"
import Button from "../common/Button"
import Icon from "../common/Icon"
import { submitLead, type ApiService } from "../../lib/api"
import { fallbackServices, separarContacto } from "../../constants/siteData"
import { useCart } from "../../context/CartContext"

export default function ContactForm({ services }: { services: ApiService[] }) {
  const {
    cartItems,
    subtotal,
    hasQuotationOnlyItems,
    formatAmount,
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
  const inversionEstimada =
    servicioSeleccionado?.precio_desde == null
      ? null
      : Number(servicioSeleccionado.precio_desde)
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
      : formatAmount(inversionEstimada))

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

    try {
      const result = await submitLead({
        nombre: nombre.trim(),
        empresa: empresa.trim(),
        servicio:
          cartItems.length > 0
            ? cartItems
                .map((item) =>
                  item.quantity > 1
                    ? `${item.nombre} (x${item.quantity})`
                    : item.nombre,
                )
                .join(", ")
            : servicio,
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

      <label>
        <span>{cartItems.length > 0 ? "Servicios seleccionados" : "Servicio"}</span>
        {cartItems.length > 0 ? (
          <div
            className="flex flex-wrap gap-2 pt-1"
            role="list"
            aria-label="Servicios añadidos al carrito"
          >
            {cartItems.map((item) => (
              <span
                key={item.slug}
                className="inline-flex items-center gap-1 rounded-full border border-[#132A24]/15 bg-[#C8F550]/25 px-3 py-1.5 text-xs font-semibold text-[#132A24]"
                role="listitem"
              >
                {item.nombre}
                {item.quantity > 1 && <span>× {item.quantity}</span>}
              </span>
            ))}
          </div>
        ) : (
          <select value={servicio} onChange={(e) => setServicio(e.target.value)}>
            {services.map((item) => (
              <option key={item.id ?? item.nombre} value={item.nombre}>
                {item.nombre}
              </option>
            ))}
          </select>
        )}
        <small aria-live="polite">
          Inversión estimada: {inversionMostrada}
        </small>
      </label>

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

      <Button
        type="submit"
        className="full-width-btn"
        disabled={estado === "enviando"}
      >
        <Icon name="send" size={17} />
        {estado === "enviando" ? "Enviando..." : "Solicitar presupuesto"}
      </Button>
    </form>
  )
}
