import React, { useEffect, useState } from "react"
import Icon from "../common/Icon"
import Brand from "../common/Brand"
import {
  requestQuoteVerificationCode,
  submitProposal,
  verifyQuoteEmailCode,
  type ApiService,
  type SolicitudResponse,
  type VisualTemplateId,
} from "../../lib/api"
import type { LegalKind } from "../../lib/api"
import {
  formatCurrency,
  pricingCategories,
  quoteCountries,
  quoteModules,
  quotePaymentOptions,
  quoteTypes,
  visualTemplates,
  type QuotePaymentChoice,
} from "../../constants/siteData"
import { serviceImage } from "../../ServiceCart"
import { useCart } from "../../context/CartContext"
import { useScrollLock } from "../../hooks/useScrollLock"

export function QuotePaymentIcon({
  method,
}: {
  method: QuotePaymentChoice | "later"
}) {
  if (method === "bank_transfer" || method === "yape" || method === "plin") {
    const source =
      method === "bank_transfer"
        ? "/payment-methods/bcp.svg"
        : method === "yape"
          ? "/payment-methods/yape.png"
          : "/payment-methods/plin.png"
    return (
      <img
        className={`quote-payment-icon quote-payment-icon-${method}`}
        src={source}
        alt=""
        aria-hidden="true"
      />
    )
  }

  const commonProps = {
    className: `quote-payment-icon quote-payment-icon-${method}`,
    viewBox: "0 0 40 40",
    "aria-hidden": true as const,
  }

  return (
    <svg {...commonProps}>
      <circle className="quote-payment-icon-badge" cx="20" cy="20" r="17" />
      <path d="M14 15h.5M20 15h.5M26 15h.5M14 21h.5M20 21h.5M26 21h.5M14 27h.5M20 27h.5M26 27h.5" />
    </svg>
  )
}

export default function QuoteBuilder({
  services,
  initialServices,
  initialMessage,
  privacyPublished,
  onClose,
  onOpenLegal,
}: {
  services: ApiService[]
  initialServices: string[]
  initialMessage: string
  privacyPublished: boolean
  onClose: () => void
  onOpenLegal: (kind: LegalKind) => void
}) {
  useScrollLock(true)
  const {
    cartItems,
    currency,
    setCurrency,
    subtotal,
    hasQuotationOnlyItems,
    formatPrice,
    formatAmount,
    totalItems,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart()

  const [savedServices] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(
        localStorage.getItem("digitalpyme.cart") ?? "[]",
      )
      return Array.isArray(saved)
        ? saved.filter((name): name is string => typeof name === "string")
        : []
    } catch {
      return []
    }
  })

  const isServiceCartRequest =
    initialMessage === "Servicios seleccionados desde el carrito"
  const requestedServices = [
    ...new Set(
      isServiceCartRequest
        ? cartItems.map((item) => item.nombre)
        : [...savedServices, ...initialServices],
    ),
  ]
  const supportsVisualTemplate = isServiceCartRequest
    ? requestedServices.some((name) =>
        /web|tienda|landing|cat[aá]logo/i.test(name),
      )
    : true
  const initialType = requestedServices.some((name) => /tienda/i.test(name))
    ? "store"
    : /landing/i.test(initialMessage)
      ? "landing"
      : "website"
  const requestedPlan = initialMessage.match(
    /plan\s+(Profesional|Empresarial|Corporativo)/i,
  )?.[1]
  const [typeId, setTypeId] = useState(initialType)
  const [selectedPlanName, setSelectedPlanName] = useState(
    requestedPlan ?? "Empresarial",
  )
  const [selectedModules, setSelectedModules] = useState<string[]>([])
  const [visualTemplate, setVisualTemplate] =
    useState<VisualTemplateId>("sin-preferencia")
  const [primaryColor, setPrimaryColor] = useState("#102c2c")
  const [accentColor, setAccentColor] = useState("#c9f45b")
  const [projectGoals, setProjectGoals] = useState("")
  const [targetAudience, setTargetAudience] = useState("")
  const [promotedServices, setPromotedServices] = useState("")
  const [requiredPages, setRequiredPages] = useState("")
  const [integrations, setIntegrations] = useState("")
  const [availableContent, setAvailableContent] = useState("")
  const [desiredDeadline, setDesiredDeadline] = useState("")
  const [maxBudget, setMaxBudget] = useState("")
  const [referenceSites, setReferenceSites] = useState("")
  const [projectNotes, setProjectNotes] = useState("")
  const [step, setStep] = useState(isServiceCartRequest ? 3 : 0)
  const [nombre, setNombre] = useState("")
  const [apellido, setApellido] = useState("")
  const [empresa, setEmpresa] = useState("")
  const [email, setEmail] = useState("")
  const [telefono, setTelefono] = useState("")
  const [pais, setPais] = useState("Perú|+51")
  const [mensaje, setMensaje] = useState("")
  const [metodoPagoPreferido, setMetodoPagoPreferido] =
    useState<QuotePaymentChoice>("undecided")
  const [paymentTab, setPaymentTab] = useState<"card" | "wallet" | "bank">(
    "wallet",
  )
  const [paymentPhone, setPaymentPhone] = useState("")
  const [receiptType, setReceiptType] = useState<"boleta" | "factura">(
    "boleta",
  )
  const [documentType, setDocumentType] = useState<"dni" | "ruc">("dni")
  const [documentNumber, setDocumentNumber] = useState("")
  const [billingCompany, setBillingCompany] = useState("")
  const [billingAddress, setBillingAddress] = useState("")
  const [aceptaTerminos, setAceptaTerminos] = useState(false)
  const [aceptaPrivacidad, setAceptaPrivacidad] = useState(false)
  const [website, setWebsite] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [verificationToken, setVerificationToken] = useState("")
  const [verificationStatus, setVerificationStatus] = useState("")
  const [codeSent, setCodeSent] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [verifyingCode, setVerifyingCode] = useState(false)
  const [resendCountdown, setResendCountdown] = useState(0)
  const [estado, setEstado] = useState<"idle" | "enviando" | "ok" | "error">(
    "idle",
  )
  const [error, setError] = useState("")
  const [respuesta, setRespuesta] = useState<SolicitudResponse | null>(null)
  const [paymentReceiptFile, setPaymentReceiptFile] = useState<File | null>(
    null,
  )

  const selectedType =
    quoteTypes.find((type) => type.id === typeId) ?? quoteTypes[0]
  const selectedVisualTemplate =
    visualTemplates.find((template) => template.id === visualTemplate) ??
    visualTemplates[0]
  const planCategory = pricingCategories.find(
    (category) => category.title === selectedType.pricingCategory,
  )
  const selectedPlan = isServiceCartRequest
    ? null
    : (planCategory?.plans.find((plan) => plan.name === selectedPlanName) ??
      planCategory?.plans[1] ??
      null)
  const chosenModules = isServiceCartRequest
    ? []
    : quoteModules.filter((module) => selectedModules.includes(module.id))
  const estimatedTotal =
    (selectedPlan?.price ?? 0) +
    chosenModules.reduce((total, module) => total + (module.price ?? 0), 0)
  const hasUnpricedModules = chosenModules.some(
    (module) => module.price === null,
  )
  const hasPublishedPrice =
    selectedPlan !== null ||
    chosenModules.some((module) => module.price !== null)
  const annualRenewal = selectedPlan?.renewal ?? null

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose])

  useEffect(() => {
    if (resendCountdown <= 0) return
    const timer = window.setTimeout(
      () => setResendCountdown((current) => current - 1),
      1000,
    )
    return () => window.clearTimeout(timer)
  }, [resendCountdown])

  const toggleModule = (id: string) => {
    setSelectedModules((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const validateRegistration = (): boolean => {
    if (
      !nombre.trim() ||
      !apellido.trim() ||
      !empresa.trim() ||
      !email.trim() ||
      !telefono.trim()
    ) {
      setError("Completa todos los campos obligatorios del registro comercial.")
      return false
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Ingresa un correo electrónico válido.")
      return false
    }
    const digits = telefono.replace(/\D/g, "")
    if (digits.length < 7 || digits.length > 15) {
      setError(
        "Revisa el número de WhatsApp e incluye el código de país correcto.",
      )
      return false
    }
    if (!aceptaTerminos || !aceptaPrivacidad) {
      setError(
        "Debes aceptar los términos y autorizar el uso de tus datos para continuar.",
      )
      return false
    }
    return true
  }

  const sendVerificationCode = async () => {
    setError("")
    setVerificationStatus("")
    if (!validateRegistration()) return

    setSendingCode(true)
    try {
      const result = await requestQuoteVerificationCode({
        email: email.trim(),
        website,
      })
      setCodeSent(true)
      setVerificationToken("")
      setVerificationCode("")
      setResendCountdown(60)
      setVerificationStatus(result.mensaje)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo enviar el código de verificación.",
      )
    } finally {
      setSendingCode(false)
    }
  }

  const verifyEmailCode = async () => {
    setError("")
    setVerificationStatus("")
    if (!/^\d{6}$/.test(verificationCode)) {
      setError("Ingresa el código de seis dígitos que enviamos a tu correo.")
      return
    }

    setVerifyingCode(true)
    try {
      const result = await verifyQuoteEmailCode({
        email: email.trim(),
        code: verificationCode,
        website,
      })
      if (!result.verification_token) {
        throw new Error(
          "No se recibió la confirmación de seguridad. Solicita un nuevo código.",
        )
      }
      setVerificationToken(result.verification_token)
      setVerificationStatus(result.mensaje)
    } catch (verificationError) {
      setError(
        verificationError instanceof Error
          ? verificationError.message
          : "No se pudo verificar el código.",
      )
    } finally {
      setVerifyingCode(false)
    }
  }

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isServiceCartRequest && cartItems.length === 0) {
      setError("Agrega al menos un servicio antes de enviar la solicitud.")
      return
    }
    if (step < 3) {
      setError("")
      setStep((current) => Math.min(current + 1, 3))
      return
    }
    if (!email.trim() && !telefono.trim()) {
      setError("Ingresa tu correo o WhatsApp para que podamos contactarte.")
      return
    }
    if (!verificationToken) {
      setError(
        "Verifica tu correo con el código de seis dígitos antes de enviar la solicitud.",
      )
      return
    }

    setEstado("enviando")
    setError("")

    try {
      const serviceNames = [
        ...new Set(
          requestedServices.length ? requestedServices : [selectedType.service],
        ),
      ]
      const unavailableServices = serviceNames.filter(
        (name) => !services.some((service) => service.nombre === name),
      )
      if (unavailableServices.length > 0) {
        setError(
          `No encontramos estos servicios en el catálogo actual: ${unavailableServices.join(", ")}. Actualiza la página e inténtalo nuevamente.`,
        )
        setEstado("error")
        return
      }
      const moduleSummary = chosenModules.length
        ? chosenModules
            .map(
              (module) =>
                `- ${module.name}${
                  module.price === null
                    ? " (a cotizar)"
                    : module.price === 0
                      ? " (incluido)"
                      : ` (S/ ${formatCurrency(module.price)})`
                }`,
            )
            .join("\n")
        : "- Sin módulos adicionales"
      const details = [
        `Tipo de proyecto: ${
          isServiceCartRequest ? "Servicios seleccionados" : selectedType.name
        }`,
        `Plan: ${
          isServiceCartRequest
            ? "Cotización a medida"
            : (selectedPlan?.name ?? "Personalizado")
        }`,
        `Precio publicado del plan: ${
          selectedPlan
            ? `S/ ${formatCurrency(selectedPlan.price)}`
            : "A cotizar"
        }`,
        selectedPlan
          ? `Renovación anual referencial: S/ ${formatCurrency(selectedPlan.renewal)}`
          : "",
        `Módulos adicionales:\n${moduleSummary}`,
        isServiceCartRequest || !hasPublishedPrice
          ? "Inversión: a cotizar según el alcance."
          : `Inversión referencial: S/ ${formatCurrency(estimatedTotal)}${
              hasUnpricedModules ? " más los módulos a cotizar" : ""
            }.`,
        `Método de pago preferido (referencial): ${
          quotePaymentOptions.find(
            (option) => option.value === metodoPagoPreferido,
          )?.label ?? "Aún no lo sé"
        }.`,
        isServiceCartRequest
          ? `Moneda de referencia para la cotización: ${currency}. El monto final se confirmará en la propuesta.`
          : "",
        paymentPhone.trim() &&
        (metodoPagoPreferido === "yape" || metodoPagoPreferido === "plin")
          ? `Número de celular registrado en ${metodoPagoPreferido === "yape" ? "Yape" : "Plin"}: ${paymentPhone.trim()}`
          : "",
        `Factura y comprobante: ${receiptType === "factura" ? "Factura" : "Boleta"} (${documentType.toUpperCase()}${documentNumber.trim() ? ` ${documentNumber.trim()}` : ""}${billingCompany.trim() ? ` · Razón social: ${billingCompany.trim()}` : ""})`,
        mensaje.trim() ? `Detalles del proyecto: ${mensaje.trim()}` : "",
        projectGoals.trim()
          ? `Objetivos principales: ${projectGoals.trim()}`
          : "",
        targetAudience.trim()
          ? `Público objetivo: ${targetAudience.trim()}`
          : "",
        promotedServices.trim()
          ? `Productos o servicios a promocionar: ${promotedServices.trim()}`
          : "",
        requiredPages.trim()
          ? `Páginas o secciones requeridas: ${requiredPages.trim()}`
          : "",
        integrations.trim()
          ? `Integraciones requeridas: ${integrations.trim()}`
          : "",
        availableContent.trim()
          ? `Contenido disponible: ${availableContent.trim()}`
          : "",
        desiredDeadline.trim()
          ? `Plazo deseado de entrega: ${desiredDeadline.trim()}`
          : "",
        maxBudget.trim()
          ? `Presupuesto máximo: ${maxBudget.trim()}`
          : "",
        referenceSites.trim()
          ? `Referencias o competidores: ${referenceSites.trim()}`
          : "",
        projectNotes.trim()
          ? `Observaciones adicionales: ${projectNotes.trim()}`
          : "",
        initialMessage.trim()
          ? `Referencia de la página: ${initialMessage.trim()}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n")

      const result = await submitProposal({
        nombre: `${nombre.trim()} ${apellido.trim()}`.trim(),
        apellido: apellido.trim(),
        empresa: empresa.trim(),
        pais: pais.split("|")[0],
        email: email.trim(),
        telefono: `${pais.split("|")[1]}${telefono.replace(/\D/g, "")}`,
        servicios: serviceNames,
        verification_token: verificationToken,
        acepta_terminos: aceptaTerminos,
        acepta_privacidad: aceptaPrivacidad,
        website,
        metodo_pago_preferido:
          quotePaymentOptions.find(
            (option) => option.value === metodoPagoPreferido,
          )?.apiPreference ?? "undecided",
        plantilla_visual: supportsVisualTemplate ? visualTemplate : undefined,
        color_primario:
          supportsVisualTemplate && visualTemplate === "personalizada"
            ? primaryColor
            : undefined,
        color_acento:
          supportsVisualTemplate && visualTemplate === "personalizada"
            ? accentColor
            : undefined,
        mensaje: details,
      })
      setRespuesta(result)
      setEstado("ok")
      localStorage.removeItem("digitalpyme.cart")
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo enviar la propuesta.",
      )
      setEstado("error")
    }
  }

  return (
    <div
      className={`quote-configurator-backdrop${
        isServiceCartRequest ? " quote-configurator-backdrop--checkout" : ""
      }`}
    >
      <section
        className={`quote-configurator${
          isServiceCartRequest ? " quote-configurator--checkout" : ""
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-title"
      >
        {isServiceCartRequest ? (
          <>
            <header className="quote-checkout-brandbar">
              <div className="quote-checkout-brand-block">
                <Brand />
                <small>Digital services for PYMEs</small>
              </div>
              <span className="quote-checkout-secure">
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <rect x="4" y="8" width="12" height="9" rx="2" />
                  <path d="M7 8V5a3 3 0 0 1 6 0v3" />
                </svg>
                Solicitud segura
              </span>
              <button
                className="modal-close"
                type="button"
                aria-label="Cerrar cotizador"
                onClick={onClose}
              >
                <Icon name="x" />
              </button>
            </header>
            <div className="quote-checkout-title">
              <span className="kicker">COTIZACIÓN DE SERVICIOS</span>
              <h1 id="quote-title">Finaliza tu solicitud</h1>
              <p>
                Revisa los servicios y comparte tus datos para recibir una
                propuesta personalizada.
              </p>
            </div>
            <nav
              className="quote-checkout-progress"
              aria-label="Etapas de la solicitud"
            >
              <ol>
                <li className="complete">
                  <span>1</span>
                  Pedido
                </li>
                <li className="active">
                  <span>2</span>
                  Detalles
                </li>
                <li>
                  <span>3</span>
                  Pago
                </li>
                <li>
                  <span>4</span>
                  Propuesta
                </li>
              </ol>
            </nav>
          </>
        ) : (
          <header className="quote-configurator-header">
            <div>
              <span className="kicker">Cotizador digital</span>
              <h2 id="quote-title">Configura tu proyecto</h2>
            </div>
            <button
              className="modal-close"
              type="button"
              aria-label="Cerrar cotizador"
              onClick={onClose}
            >
              <Icon name="x" />
            </button>
          </header>
        )}

        {estado === "ok" ? (
          <div className="quote-success quote-configurator-success">
            {!isServiceCartRequest && (
              <ol
                className="quote-wizard-steps"
                aria-label="Pasos de cotización"
              >
                {["Pedido", "Detalle", "Pago", "Facturación"].map((label, index) => (
                  <li key={label} className="complete">
                    <span>{index + 1}</span>
                    {label}
                  </li>
                ))}
              </ol>
            )}
            <h2 className="quote-invoice-confirmation-title">
              Confirmación de Pago y Factura Electrónica
            </h2>
            <section className="quote-invoice-confirmation" aria-label="Confirmación de solicitud y facturación">
              <div className="quote-invoice-confirmation-status">
                <span aria-hidden="true">✓</span>
                <div>
                  <strong>Solicitud registrada correctamente</strong>
                  <small>No se realizó ningún cobro</small>
                </div>
                <b>
                  {currency === "USD" ? "$ " : "S/ "}
                  {isServiceCartRequest && subtotal > 0
                    ? formatAmount(subtotal)
                    : hasPublishedPrice
                      ? formatCurrency(estimatedTotal)
                      : "0.00"}
                </b>
              </div>
              <div className="quote-invoice-confirmation-grid">
                <div>
                  <strong>Facturado a:</strong>
                  <span>
                    {nombre.trim()} {apellido.trim()}
                    {billingCompany.trim() ? ` · ${billingCompany.trim()}` : ""}
                  </span>
                  {documentNumber.trim() && (
                    <small>
                      {documentType.toUpperCase()}: {documentNumber.trim()}
                    </small>
                  )}
                  {billingAddress.trim() && <small>{billingAddress.trim()}</small>}
                </div>
                <div>
                  <strong>Detalles de la solicitud:</strong>
                  <small>
                    Fecha: {new Date().toLocaleDateString("es-PE")}
                  </small>
                  <small>Vencimiento: A confirmar en la propuesta</small>
                  <small>Número: DP-{String(Date.now()).slice(-10)}</small>
                </div>
              </div>
              <div className="quote-invoice-confirmation-lines">
                <div className="quote-invoice-confirmation-head">
                  <strong>Servicio</strong>
                  <strong>Descripción</strong>
                  <strong>Cantidad</strong>
                  <strong>Total</strong>
                </div>
                {requestedServices.map((name) => (
                  <div key={name}>
                    <span>{name}</span>
                    <span>Servicio solicitado</span>
                    <span>1</span>
                    <strong>A cotizar</strong>
                  </div>
                ))}
                <div className="quote-invoice-confirmation-subtotal">
                  <span />
                  <span />
                  <strong>Subtotal</strong>
                  <strong>
                    {currency === "USD" ? "$ " : "S/ "}
                    {isServiceCartRequest && subtotal > 0
                      ? formatAmount(subtotal)
                      : "0.00"}
                  </strong>
                </div>
                <div className="quote-invoice-confirmation-subtotal">
                  <span />
                  <span />
                  <strong>IGV (18%)</strong>
                  <strong>
                    {currency === "USD" ? "$ " : "S/ "}
                    {isServiceCartRequest && subtotal > 0
                      ? formatAmount(subtotal * 0.18)
                      : "0.00"}
                  </strong>
                </div>
                <div className="quote-invoice-confirmation-subtotal quote-invoice-confirmation-total">
                  <span />
                  <span />
                  <strong>Total</strong>
                  <strong>
                    {currency === "USD" ? "$ " : "S/ "}
                    {isServiceCartRequest && subtotal > 0
                      ? formatAmount(subtotal * 1.18)
                      : "0.00"}
                  </strong>
                </div>
              </div>
              <div className="quote-invoice-confirmation-footer">
                <div className="quote-invoice-qr" aria-label="Código QR ilustrativo">
                  <span>▦</span>
                  <small>Validar comprobante</small>
                </div>
                <div className="quote-invoice-method">
                  <strong>Método de pago:</strong>
                  <span>
                    {quotePaymentOptions.find(
                      (option) => option.value === metodoPagoPreferido,
                    )?.label ?? "A confirmar"}
                  </span>
                </div>
                <div className="quote-invoice-actions">
                  <button type="button" onClick={() => window.print()}>
                    Descargar PDF
                  </button>
                  <button type="button" onClick={() => window.print()}>
                    Enviar por correo
                  </button>
                  <span>Estado:</span>
                  <strong>{receiptType === "factura" ? "Pendiente de emisión" : "Pendiente de emisión"}</strong>
                </div>
              </div>
            </section>
            <p>
              Revisaremos el alcance de tu proyecto y te contactaremos para
              enviarte una propuesta.
              {isServiceCartRequest && (
                <> No se ha realizado ningún cobro.</>
              )}{" "}
              Método elegido:{" "}
              <strong>
                {quotePaymentOptions.find(
                  (option) => option.value === metodoPagoPreferido,
                )?.label ?? "Aún no lo sé"}
              </strong>
              .
              {respuesta && !respuesta.email_enviado
                ? " El aviso por correo no pudo enviarse."
                : ""}
            </p>
            {supportsVisualTemplate &&
              visualTemplate !== "sin-preferencia" && (
                <p className="quote-template-success">
                  Registramos tu referencia visual:{" "}
                  <strong>{selectedVisualTemplate.name}</strong>
                  {visualTemplate === "personalizada"
                    ? ` (${primaryColor} / ${accentColor})`
                    : ""}
                  . La propuesta final confirmará el diseño y sus contrastes.
                </p>
              )}
            {!isServiceCartRequest &&
              (metodoPagoPreferido === "yape" ||
              metodoPagoPreferido === "plin" ||
              metodoPagoPreferido === "bank_transfer") && (
              <section
                className="quote-payment-confirmation"
                aria-label="Instrucciones de pago"
              >
                <div className="quote-payment-confirmation-total">
                  <span>{hasPublishedPrice ? "Monto estimado" : "Monto"}</span>
                  <strong>
                    {respuesta?.inversion_estimada != null
                      ? `S/ ${formatCurrency(Number(respuesta.inversion_estimada))}`
                      : hasPublishedPrice
                        ? `S/ ${formatCurrency(estimatedTotal)}${
                            hasUnpricedModules ? " + módulos a cotizar" : ""
                          }`
                        : "A cotizar"}
                  </strong>
                  <small>El importe final se confirmará en la propuesta.</small>
                </div>
                {metodoPagoPreferido === "yape" || metodoPagoPreferido === "plin" ? (
                  <div className="quote-payment-confirmation-details">
                    <h3>
                      Paga con {metodoPagoPreferido === "yape" ? "Yape" : "Plin"}
                    </h3>
                    <img
                      src={
                        metodoPagoPreferido === "yape"
                          ? "/images/yape-qr.png"
                          : "/images/yape-qr.png"
                      }
                      alt={`Código QR de pago de DigitalPyme por ${metodoPagoPreferido === "yape" ? "Yape" : "Plin"}`}
                    />
                    <p>
                      Titular: <strong>Juan Joseph Yacila Mogollon</strong>
                    </p>
                    <p>
                      Escanea el QR desde{" "}
                      {metodoPagoPreferido === "yape" ? "Yape" : "Plin"} e
                      ingresa el monto indicado.
                    </p>
                  </div>
                ) : (
                  <div className="quote-payment-confirmation-details">
                    <h3>Transfiere por BCP</h3>
                    <p>
                      Titular: <strong>Juan Joseph Yacila Mogollon</strong>
                    </p>
                    <p>
                      Cuenta: <strong>4557881878532185</strong>
                    </p>
                    <p>
                      CCI: <strong>00257511695581204198</strong>
                    </p>
                    <p>
                      Transfiere el monto indicado y conserva tu constancia.
                    </p>
                  </div>
                )}
                <label className="quote-payment-receipt">
                  Adjunta tu constancia (PDF, JPG o PNG; máximo 10 MB)
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null
                      if (file && file.size > 10 * 1024 * 1024) {
                        setPaymentReceiptFile(null)
                        event.currentTarget.value = ""
                        setError("La constancia no puede superar los 10 MB.")
                        return
                      }
                      setError("")
                      setPaymentReceiptFile(file)
                    }}
                  />
                </label>
                {error && (
                  <p className="form-status error" role="alert">
                    {error}
                  </p>
                )}
                {paymentReceiptFile && (
                  <p className="quote-payment-receipt-name">
                    Archivo seleccionado: {paymentReceiptFile.name}
                  </p>
                )}
                <p className="quote-payment-confirmation-note">
                  El archivo queda seleccionado en esta pantalla, pero todavía
                  no se envía al sistema para verificación. No cierres esta
                  ventana si necesitas conservar la selección.
                </p>
              </section>
            )}
            {respuesta?.whatsapp_url && (
              <a
                className="button"
                href={respuesta.whatsapp_url}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="whatsapp" size={17} /> Continuar por WhatsApp
              </a>
            )}
          </div>
        ) : (
          <>
            {!isServiceCartRequest && (
              <ol
                className="quote-wizard-steps"
                aria-label="Pasos de cotización"
              >
                {["Pedido", "Detalle", "Pago", "Facturación"].map((label, index) => (
                  <li
                    key={label}
                    className={
                      step === index
                        ? "active"
                        : step > index
                          ? "complete"
                          : ""
                    }
                  >
                    <span>{index + 1}</span>
                    {label}
                  </li>
                ))}
              </ol>
            )}
            {isServiceCartRequest && (
              <p className="quote-request-status" role="status">
                Tu pedido se está cotizando. Completa el registro y verifica tu
                correo para formalizar la solicitud; no se realizará ningún
                cobro todavía.
              </p>
            )}
            <div
              className={`quote-wizard-layout${
                isServiceCartRequest ? " quote-checkout-layout" : ""
              }`}
            >
              <form
                className="quote-wizard-main"
                onSubmit={(event) => void enviar(event)}
              >
                {step === 0 && (
                  <section>
                    <h3>Pedido</h3>
                    <p className="quote-step-intro">
                      Elige el tipo de proyecto que mejor se ajuste a tu
                      objetivo.
                    </p>
                    <div className="quote-type-grid">
                      {quoteTypes.map((type) => (
                        <button
                          key={type.id}
                          type="button"
                          className={typeId === type.id ? "selected" : ""}
                          aria-pressed={typeId === type.id}
                          onClick={() => {
                            setTypeId(type.id)
                            setSelectedPlanName("Empresarial")
                          }}
                        >
                          <span className="quote-type-icon" aria-hidden="true">
                            {type.icon}
                          </span>
                          <strong>{type.name}</strong>
                          <small>{type.description}</small>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {step === 1 && (
                  <section>
                    <h3>Detalle</h3>
                    <p className="quote-step-intro">
                      Marca las funciones que te interesan y elige una
                      referencia visual para tu proyecto.
                    </p>
                    <div className="quote-module-grid">
                      {quoteModules.map((module) => {
                        const checked = selectedModules.includes(module.id)
                        return (
                          <label
                            key={module.id}
                            className={checked ? "selected" : ""}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleModule(module.id)}
                            />
                            <span>
                              <strong>{module.name}</strong>
                              <small>{module.description}</small>
                            </span>
                            <b>
                              {module.price === null
                                ? "A cotizar"
                                : module.price === 0
                                  ? "Incluido"
                                  : `S/ ${formatCurrency(module.price)}`}
                            </b>
                          </label>
                        )
                      })}
                    </div>
                    {supportsVisualTemplate && (
                      <fieldset className="quote-template-picker">
                        <legend>Preferencia de diseño visual (opcional)</legend>
                        <p>
                          Elige una referencia para tu web o tienda. Es una guía
                          para la propuesta, no una plantilla publicada.
                        </p>
                        <div className="quote-template-grid">
                          {visualTemplates.map((template) => (
                            <label
                              key={template.id}
                              className={`quote-template-option${
                                visualTemplate === template.id ? " selected" : ""
                              }`}
                            >
                              <input
                                type="radio"
                                name="plantilla-visual"
                                value={template.id}
                                checked={visualTemplate === template.id}
                                onChange={() => setVisualTemplate(template.id)}
                              />
                              <span className="quote-template-option-content">
                                <span
                                  className="quote-template-swatches"
                                  aria-hidden="true"
                                >
                                  {template.palette.map((color, index) => (
                                    <span
                                      key={`${template.id}-${index}`}
                                      style={{ backgroundColor: color }}
                                    />
                                  ))}
                                </span>
                                <strong>{template.name}</strong>
                                <small>{template.description}</small>
                                <small className="quote-template-font">
                                  {template.fontLabel}
                                </small>
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )}
                    <fieldset className="quote-project-details">
                      <legend>Información adicional del proyecto</legend>
                      <div className="quote-project-details-grid">
                        <label>
                          <span>Objetivos principales</span>
                          <textarea
                            maxLength={500}
                            value={projectGoals}
                            onChange={(event) => setProjectGoals(event.target.value)}
                            placeholder="Vender en línea, captar clientes, informar..."
                          />
                        </label>
                        <label>
                          <span>Público objetivo</span>
                          <textarea
                            maxLength={300}
                            value={targetAudience}
                            onChange={(event) => setTargetAudience(event.target.value)}
                            placeholder="Edad, ubicación, necesidades o perfil..."
                          />
                        </label>
                        <label>
                          <span>Productos o servicios a promocionar</span>
                          <textarea
                            maxLength={400}
                            value={promotedServices}
                            onChange={(event) => setPromotedServices(event.target.value)}
                          />
                        </label>
                        <label>
                          <span>Páginas o secciones requeridas</span>
                          <textarea
                            maxLength={400}
                            value={requiredPages}
                            onChange={(event) => setRequiredPages(event.target.value)}
                            placeholder="Inicio, nosotros, servicios, tienda, contacto..."
                          />
                        </label>
                        <label>
                          <span>Integraciones requeridas</span>
                          <textarea
                            maxLength={400}
                            value={integrations}
                            onChange={(event) => setIntegrations(event.target.value)}
                            placeholder="WhatsApp, redes sociales, pagos, reservas..."
                          />
                        </label>
                        <label>
                          <span>Contenido disponible</span>
                          <textarea
                            maxLength={400}
                            value={availableContent}
                            onChange={(event) => setAvailableContent(event.target.value)}
                            placeholder="Textos, fotos, logotipo, videos..."
                          />
                        </label>
                        <label>
                          <span>Plazo deseado de entrega</span>
                          <input
                            value={desiredDeadline}
                            onChange={(event) => setDesiredDeadline(event.target.value)}
                            placeholder="Ej. 30 días"
                          />
                        </label>
                        <label>
                          <span>Presupuesto máximo</span>
                          <input
                            value={maxBudget}
                            onChange={(event) => setMaxBudget(event.target.value)}
                            placeholder="Ej. S/ 2,500"
                          />
                        </label>
                        <label className="quote-project-detail-wide">
                          <span>Referencias o competidores</span>
                          <textarea
                            maxLength={500}
                            value={referenceSites}
                            onChange={(event) => setReferenceSites(event.target.value)}
                            placeholder="Enlaces de sitios o marcas que te gustan..."
                          />
                        </label>
                        <label className="quote-project-detail-wide">
                          <span>Observaciones adicionales</span>
                          <textarea
                            maxLength={600}
                            value={projectNotes}
                            onChange={(event) => setProjectNotes(event.target.value)}
                          />
                        </label>
                      </div>
                    </fieldset>
                  </section>
                )}

                {step === 2 && (
                  <section>
                    <h3>Pasarela de Pago Segura - Finalizar Compra</h3>
                    <p className="quote-step-intro">
                      Selecciona cómo deseas pagar cuando apruebes la propuesta.
                    </p>
                    <fieldset className="quote-payment-preference">
                      <legend>Detalles de Pago</legend>
                      <div className="quote-payment-tabs" role="tablist" aria-label="Métodos de pago">
                        {([
                          ["card", "Tarjeta de Crédito/Débito"],
                          ["wallet", "Billetera Electrónica"],
                          ["bank", "Transferencia Bancaria"],
                        ] as const).map(([tab, label]) => (
                          <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={paymentTab === tab}
                            className={paymentTab === tab ? "active" : ""}
                            onClick={() => {
                              setPaymentTab(tab)
                              if (tab === "card") setMetodoPagoPreferido("card")
                              if (tab === "wallet" && metodoPagoPreferido !== "yape" && metodoPagoPreferido !== "plin")
                                setMetodoPagoPreferido("yape")
                              if (tab === "bank") setMetodoPagoPreferido("bank_transfer")
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {paymentTab === "wallet" && (
                        <div className="quote-wallet-options">
                          {(["yape", "plin"] as const).map((choice) => (
                            <label
                              key={choice}
                              className={metodoPagoPreferido === choice ? "selected" : ""}
                            >
                              <input
                                type="radio"
                                name="metodo-pago-preferido"
                                value={choice}
                                checked={metodoPagoPreferido === choice}
                                onChange={() => setMetodoPagoPreferido(choice)}
                              />
                              <QuotePaymentIcon method={choice} />
                              <span>
                                <strong>{choice === "yape" ? "Yape" : "Plin"}</strong>
                                <small>{choice === "yape" ? "Pago móvil con Yape" : "Pago móvil con Plin"}</small>
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                      {paymentTab === "wallet" && (
                        <label className="quote-payment-phone">
                          <span>Número de celular registrado</span>
                          <span className="quote-payment-phone-input">
                            <b aria-hidden="true">▯</b>
                            <input
                              type="tel"
                              inputMode="tel"
                              maxLength={20}
                              value={paymentPhone}
                              onChange={(event) =>
                                setPaymentPhone(event.target.value.replace(/\D/g, ""))
                              }
                              placeholder="999 999 999"
                            />
                          </span>
                          <small>Verifique el número antes de confirmar.</small>
                        </label>
                      )}
                      {paymentTab !== "wallet" && (
                        <p className="quote-payment-detail">
                          {paymentTab === "card"
                            ? "El pago con tarjeta se coordinará de forma segura al aprobar la cotización."
                            : "Los datos de transferencia BCP se compartirán al aprobar la cotización."}
                        </p>
                      )}
                      <button className="quote-payment-submit" type="submit">
                        Pagar {currency === "USD" ? "$ " : "S/ "}
                        {isServiceCartRequest && subtotal > 0
                          ? formatAmount(subtotal)
                          : hasPublishedPrice
                            ? formatCurrency(estimatedTotal)
                            : "0.00"}
                      </button>
                      <p className="quote-payment-secure">
                        🔒 Transacción segura bajo protocolo HTTPS. Sus datos están protegidos.
                      </p>
                    </fieldset>
                  </section>
                )}

                {step === 3 && (
                  <section
                    className={
                      isServiceCartRequest
                        ? "quote-checkout-form-section"
                        : "quote-standard-form-section"
                    }
                  >
                    {isServiceCartRequest ? (
                      <section className="quote-checkout-block">
                        <h3>Pedido</h3>
                        <div className="quote-checkout-order">
                          {requestedServices.map((name) => (
                            <div key={name}>
                              <span>{name}</span>
                              <strong>A cotizar</strong>
                            </div>
                          ))}
                          <div className="quote-checkout-order-total">
                            <span>Total</span>
                            <strong>
                              {hasPublishedPrice
                                ? `S/ ${formatCurrency(estimatedTotal)}`
                                : "S/ 0.00"}
                            </strong>
                          </div>
                        </div>
                      </section>
                    ) : (
                      <>
                        <h3>Facturación</h3>
                        <p className="quote-step-intro">
                          Completa tus datos de contacto y verifica tu correo.
                          Tu solicitud no se enviará hasta completar este paso.
                        </p>
                      </>
                    )}
                    {isServiceCartRequest && (
                      <section className="quote-checkout-block">
                        <h3>Detalle de pago</h3>
                        <p className="quote-step-intro">
                          Indica cómo prefieres coordinar el pago cuando apruebes
                          la propuesta. No se realizará un cobro en este paso.
                        </p>
                    <fieldset
                      className={`quote-payment-preference${
                        isServiceCartRequest ? " quote-checkout-payment" : ""
                      }`}
                    >
                      <legend>
                        {isServiceCartRequest
                          ? "Medio de pago preferido"
                          : "Detalles de Pago"}
                      </legend>
                      <div
                        className="quote-payment-tabs"
                        role="tablist"
                        aria-label="Métodos de pago"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={paymentTab === "card"}
                          className={paymentTab === "card" ? "active" : ""}
                          onClick={() => {
                            setPaymentTab("card")
                            setMetodoPagoPreferido("card")
                          }}
                        >
                          Tarjeta de Crédito/Débito
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={paymentTab === "wallet"}
                          className={paymentTab === "wallet" ? "active" : ""}
                          onClick={() => {
                            setPaymentTab("wallet")
                            if (
                              metodoPagoPreferido !== "yape" &&
                              metodoPagoPreferido !== "plin"
                            )
                              setMetodoPagoPreferido("yape")
                          }}
                        >
                          Billetera Electrónica
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={paymentTab === "bank"}
                          className={paymentTab === "bank" ? "active" : ""}
                          onClick={() => {
                            setPaymentTab("bank")
                            setMetodoPagoPreferido("bank_transfer")
                          }}
                        >
                          Transferencia Bancaria
                        </button>
                      </div>

                      {paymentTab === "wallet" && (
                        <div className="quote-wallet-options">
                          {(["yape", "plin"] as const).map((choice) => {
                            const option = quotePaymentOptions.find(
                              (item) => item.value === choice,
                            )
                            if (!option) return null
                            return (
                              <label
                                key={choice}
                                className={
                                  metodoPagoPreferido === choice ? "selected" : ""
                                }
                              >
                                <input
                                  type="radio"
                                  name="metodo-pago-preferido"
                                  value={choice}
                                  checked={metodoPagoPreferido === choice}
                                  onChange={() => setMetodoPagoPreferido(choice)}
                                />
                                <QuotePaymentIcon method={option.icon} />
                                <span>
                                  <strong>{option.label}</strong>
                                  <small>
                                    {isServiceCartRequest
                                      ? "Se coordinará después de aprobar la propuesta."
                                      : choice === "yape"
                                        ? "Pago móvil con Yape"
                                        : "Pago móvil con Plin"}
                                  </small>
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      )}

                      {paymentTab === "wallet" && (
                        <label className="quote-payment-phone">
                          <span>
                            {isServiceCartRequest
                              ? "Número de celular asociado a Yape o Plin (opcional)"
                              : "Número de celular registrado"}
                          </span>
                          <span className="quote-payment-phone-input">
                            <b aria-hidden="true">▯</b>
                            <input
                              type="tel"
                              inputMode="tel"
                              maxLength={20}
                              value={paymentPhone}
                              onChange={(event) =>
                                setPaymentPhone(
                                  event.target.value.replace(/\D/g, ""),
                                )
                              }
                              placeholder="999 999 999"
                            />
                          </span>
                          <small>
                            {isServiceCartRequest
                              ? "Solo se usará para coordinar el pago si apruebas la cotización."
                              : "Verifique el número antes de confirmar."}
                          </small>
                        </label>
                      )}

                      {paymentTab === "card" && (
                        <p className="quote-payment-detail">
                          {isServiceCartRequest
                            ? "Si apruebas la propuesta, coordinaremos contigo un método disponible. No se solicitan datos de tarjeta ni se procesa un pago desde esta solicitud."
                            : "El pago con tarjeta se coordinará de forma segura al aprobar la cotización. No solicitamos datos de tarjeta en este formulario."}
                        </p>
                      )}

                      {paymentTab === "bank" && (
                        <p className="quote-payment-detail">
                          {isServiceCartRequest
                            ? "Las instrucciones de transferencia se compartirán únicamente después de aprobar la cotización."
                            : "Podremos enviar los datos de la cuenta BCP al aprobar la cotización."}
                        </p>
                      )}
                      <p className="quote-payment-disclaimer">
                        {isServiceCartRequest
                          ? "El importe final y la moneda se confirmarán en la propuesta. No compartas claves, PIN ni códigos bancarios."
                          : "El monto es estimado y puede cambiar al revisar el alcance. No compartas claves, PIN ni códigos bancarios."}
                      </p>
                    </fieldset>
                      </section>
                    )}
                    {isServiceCartRequest && (
                      <section className="quote-checkout-block quote-checkout-invoice">
                        <h3>Factura</h3>
                        <p className="quote-step-intro">
                          Selecciona el comprobante que deseas recibir al
                          finalizar el pago.
                        </p>
                        <div className="quote-invoice-grid">
                          <label>
                            <span>Tipo de comprobante</span>
                            <select
                              value={receiptType}
                              onChange={(event) => {
                                const nextType = event.target.value as
                                  | "boleta"
                                  | "factura"
                                setReceiptType(nextType)
                                if (nextType === "factura") {
                                  setDocumentType("ruc")
                                } else if (documentType === "ruc") {
                                  setDocumentType("dni")
                                }
                              }}
                            >
                              <option value="boleta">Boleta</option>
                              <option value="factura">Factura</option>
                            </select>
                          </label>
                          <label>
                            <span>Documento</span>
                            <select
                              value={documentType}
                              disabled={receiptType === "factura"}
                              onChange={(event) =>
                                setDocumentType(
                                  event.target.value as "dni" | "ruc",
                                )
                              }
                            >
                              <option value="dni">DNI</option>
                              <option value="ruc">RUC</option>
                            </select>
                          </label>
                          <label>
                            <span>{documentType.toUpperCase()} *</span>
                            <input
                              required
                              inputMode="numeric"
                              pattern={
                                documentType === "dni"
                                  ? "[0-9]{8}"
                                  : "[0-9]{11}"
                              }
                              maxLength={documentType === "dni" ? 8 : 11}
                              value={documentNumber}
                              onChange={(event) =>
                                setDocumentNumber(
                                  event.target.value.replace(/\D/g, ""),
                                )
                              }
                            />
                          </label>
                          {receiptType === "factura" && (
                            <label>
                              <span>Razón social *</span>
                              <input
                                required
                                maxLength={255}
                                value={billingCompany}
                                onChange={(event) =>
                                  setBillingCompany(event.target.value)
                                }
                              />
                            </label>
                          )}
                          <label className="quote-project-detail-wide">
                            <span>Dirección de facturación</span>
                            <input
                              maxLength={255}
                              value={billingAddress}
                              onChange={(event) =>
                                setBillingAddress(event.target.value)
                              }
                            />
                          </label>
                        </div>
                      </section>
                    )}
                    {isServiceCartRequest && (
                      <h3 className="quote-checkout-contact-heading">
                        Datos para recibir tu cotización
                      </h3>
                    )}
                    {!isServiceCartRequest && (
                      <section className="quote-checkout-invoice quote-standard-invoice">
                        <h3>Datos de facturación</h3>
                        <div className="quote-invoice-grid">
                          <label>
                            <span>Tipo de comprobante</span>
                            <select
                              value={receiptType}
                              onChange={(event) => {
                                const nextType = event.target.value as "boleta" | "factura"
                                setReceiptType(nextType)
                                if (nextType === "factura") setDocumentType("ruc")
                                else if (documentType === "ruc") setDocumentType("dni")
                              }}
                            >
                              <option value="boleta">Boleta</option>
                              <option value="factura">Factura</option>
                            </select>
                          </label>
                          <label>
                            <span>Documento</span>
                            <select
                              value={documentType}
                              disabled={receiptType === "factura"}
                              onChange={(event) =>
                                setDocumentType(event.target.value as "dni" | "ruc")
                              }
                            >
                              <option value="dni">DNI</option>
                              <option value="ruc">RUC</option>
                            </select>
                          </label>
                          <label>
                            <span>{documentType.toUpperCase()} *</span>
                            <input
                              required
                              inputMode="numeric"
                              pattern={documentType === "dni" ? "[0-9]{8}" : "[0-9]{11}"}
                              maxLength={documentType === "dni" ? 8 : 11}
                              value={documentNumber}
                              onChange={(event) =>
                                setDocumentNumber(event.target.value.replace(/\D/g, ""))
                              }
                            />
                          </label>
                          {receiptType === "factura" && (
                            <label>
                              <span>Razón social *</span>
                              <input
                                required
                                maxLength={255}
                                value={billingCompany}
                                onChange={(event) => setBillingCompany(event.target.value)}
                              />
                            </label>
                          )}
                          <label className="quote-project-detail-wide">
                            <span>Dirección de facturación</span>
                            <input
                              maxLength={255}
                              value={billingAddress}
                              onChange={(event) => setBillingAddress(event.target.value)}
                            />
                          </label>
                        </div>
                      </section>
                    )}
                    <div className="quote-contact-grid">
                      <label>
                        <span>Nombre *</span>
                        <input
                          required
                          maxLength={120}
                          value={nombre}
                          onChange={(event) => setNombre(event.target.value)}
                          autoComplete="given-name"
                        />
                      </label>
                      <label>
                        <span>Apellido *</span>
                        <input
                          required
                          maxLength={120}
                          value={apellido}
                          onChange={(event) => setApellido(event.target.value)}
                          autoComplete="family-name"
                        />
                      </label>
                      <label>
                        <span>País *</span>
                        <select
                          value={pais}
                          onChange={(event) => setPais(event.target.value)}
                        >
                          {quoteCountries.map((country) => (
                            <option key={country.value} value={country.value}>
                              {country.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span>WhatsApp *</span>
                        <span className="quote-phone-field">
                          <span>{pais.split("|")[1]}</span>
                          <input
                            required
                            type="tel"
                            inputMode="tel"
                            maxLength={20}
                            value={telefono}
                            onChange={(event) =>
                              setTelefono(event.target.value)
                            }
                            autoComplete="tel-national"
                          />
                        </span>
                      </label>
                      <label>
                        <span>Correo electrónico *</span>
                        <input
                          required
                          type="email"
                          maxLength={255}
                          value={email}
                          onChange={(event) => {
                            setEmail(event.target.value)
                            setCodeSent(false)
                            setVerificationToken("")
                            setVerificationCode("")
                            setVerificationStatus("")
                            setResendCountdown(0)
                          }}
                          autoComplete="email"
                        />
                      </label>
                      <label>
                        <span>Nombre de tu empresa *</span>
                        <input
                          required
                          maxLength={255}
                          value={empresa}
                          onChange={(event) => setEmpresa(event.target.value)}
                          autoComplete="organization"
                        />
                      </label>
                      <label className="quote-contact-message">
                        <span>
                          Cuéntanos brevemente sobre tu proyecto (opcional)
                        </span>
                        <textarea
                          maxLength={500}
                          value={mensaje}
                          onChange={(event) => setMensaje(event.target.value)}
                        />
                      </label>
                    </div>
                    <div className="quote-consents">
                      <label>
                        <input
                          type="checkbox"
                          checked={aceptaTerminos}
                          onChange={(event) =>
                            setAceptaTerminos(event.target.checked)
                          }
                        />
                        <span>
                          Acepto los términos de contratación para solicitar
                          esta cotización. *{" "}
                          <button
                            type="button"
                            onClick={() => onOpenLegal("terms")}
                          >
                            Leer términos
                          </button>
                        </span>
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={aceptaPrivacidad}
                          onChange={(event) =>
                            setAceptaPrivacidad(event.target.checked)
                          }
                        />
                        <span>
                          Autorizo el uso de mis datos personales para gestionar
                          esta solicitud y contactarme por los medios indicados.
                          *
                          {privacyPublished && (
                            <>
                              {" "}
                              <button
                                type="button"
                                onClick={() => onOpenLegal("privacy")}
                              >
                                Leer aviso de privacidad
                              </button>
                            </>
                          )}
                        </span>
                      </label>
                    </div>
                    <p className="quote-contact-hint">
                      El código se enviará al correo electrónico. El WhatsApp es
                      obligatorio para el contacto, pero no se verifica por SMS
                      en esta versión.
                    </p>
                    <div className="quote-email-verification">
                      <div>
                        <strong>Verificación de seguridad por correo</strong>
                        <small>
                          Enviaremos un código de seis dígitos a{" "}
                          {email.trim() || "tu correo electrónico"}. El código
                          vence en 10 minutos.
                        </small>
                      </div>
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={
                          sendingCode ||
                          verifyingCode ||
                          resendCountdown > 0 ||
                          Boolean(verificationToken)
                        }
                        onClick={() => void sendVerificationCode()}
                      >
                        {sendingCode
                          ? "Enviando código..."
                          : verificationToken
                            ? "Correo verificado"
                            : resendCountdown > 0
                              ? `Reenviar en ${resendCountdown}s`
                              : codeSent
                                ? "Reenviar código"
                                : "Enviar código"}
                      </button>
                      {codeSent && !verificationToken && (
                        <div className="quote-verify-code">
                          <label>
                            <span>Código de verificación</span>
                            <input
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              value={verificationCode}
                              onChange={(event) =>
                                setVerificationCode(
                                  event.target.value
                                    .replace(/\D/g, "")
                                    .slice(0, 6),
                                )
                              }
                            />
                          </label>
                          <button
                            className="button"
                            type="button"
                            disabled={
                              verifyingCode || verificationCode.length !== 6
                            }
                            onClick={() => void verifyEmailCode()}
                          >
                            {verifyingCode
                              ? "Verificando..."
                              : "Validar código"}
                          </button>
                        </div>
                      )}
                      {verificationStatus && (
                        <p
                          className={
                            verificationToken
                              ? "quote-verification-success"
                              : "quote-verification-status"
                          }
                          role="status"
                        >
                          {verificationStatus}
                        </p>
                      )}
                    </div>
                    <label className="quote-honeypot" aria-hidden="true">
                      Deja este campo vacío
                      <input
                        tabIndex={-1}
                        autoComplete="off"
                        value={website}
                        onChange={(event) => setWebsite(event.target.value)}
                      />
                    </label>
                  </section>
                )}

                {error && <p className="form-status error">{error}</p>}
                <div className="quote-wizard-actions">
                  {step > 0 && !isServiceCartRequest && (
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => {
                        setError("")
                        setStep((current) => current - 1)
                      }}
                    >
                      Anterior
                    </button>
                  )}
                  <button
                    className="button"
                    type="submit"
                    hidden={step === 2}
                    disabled={
                      estado === "enviando" ||
                      (isServiceCartRequest && cartItems.length === 0) ||
                      (step === 3 && !verificationToken)
                    }
                  >
                    {step < 3
                      ? "Siguiente"
                      : estado === "enviando"
                        ? "Enviando..."
                        : "Enviar solicitud"}
                  </button>
                </div>
              </form>

              <aside
                className={`quote-summary${
                  isServiceCartRequest ? " quote-checkout-summary" : ""
                }`}
              >
                {isServiceCartRequest ? (
                  <>
                    <div className="quote-checkout-services-header">
                      <h3>
                        Servicios ({totalItems}{" "}
                        {totalItems === 1 ? "ítem" : "ítems"})
                      </h3>
                      <button
                        type="button"
                        disabled={cartItems.length === 0}
                        onClick={clearCart}
                      >
                        Eliminar todo
                      </button>
                    </div>
                    {cartItems.length > 0 ? (
                      <div className="quote-checkout-products">
                        {cartItems.map((item) => {
                          const service = services.find(
                            (entry) => entry.nombre === item.nombre,
                          )
                          return (
                            <article
                              className="quote-checkout-product"
                              key={item.slug}
                            >
                              <img
                                src={
                                  item.imagen ||
                                  (service
                                    ? serviceImage(service)
                                    : "/images/services/servicio-digital.jpg")
                                }
                                alt={item.nombre}
                              />
                              <div className="quote-checkout-product-content">
                                <div className="quote-checkout-product-top">
                                  <span>
                                    {item.categoria ||
                                      service?.category?.nombre ||
                                      "Servicio digital"}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Eliminar ${item.nombre}`}
                                    onClick={() => removeFromCart(item.slug)}
                                  >
                                    <Icon name="x" size={14} />
                                  </button>
                                </div>
                                <strong>{item.nombre}</strong>
                                {item.descripcion && (
                                  <small>{item.descripcion}</small>
                                )}
                                <div className="quote-checkout-product-bottom">
                                  <b>{formatPrice(item.precio_desde)}</b>
                                  <div
                                    className="quote-checkout-quantity"
                                    aria-label={`Cantidad de ${item.nombre}`}
                                  >
                                    <button
                                      type="button"
                                      disabled={item.quantity <= 1}
                                      aria-label={`Disminuir cantidad de ${item.nombre}`}
                                      onClick={() =>
                                        updateQuantity(
                                          item.slug,
                                          item.quantity - 1,
                                        )
                                      }
                                    >
                                      <Icon name="minus" size={12} />
                                    </button>
                                    <span>{item.quantity}</span>
                                    <button
                                      type="button"
                                      aria-label={`Aumentar cantidad de ${item.nombre}`}
                                      onClick={() =>
                                        updateQuantity(
                                          item.slug,
                                          item.quantity + 1,
                                        )
                                      }
                                    >
                                      <Icon name="plus" size={12} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="quote-checkout-empty">
                        No hay servicios en el pedido. Agrega al menos uno para
                        continuar con la solicitud.
                      </p>
                    )}
                    <section className="quote-checkout-order-summary">
                      <h3>Resumen del pedido</h3>
                      <div>
                        <span>Subtotal referencial</span>
                        <strong>
                          {subtotal > 0 ? formatAmount(subtotal) : "A cotizar"}
                        </strong>
                      </div>
                      {hasQuotationOnlyItems && (
                        <div>
                          <span>Servicios sin precio publicado</span>
                          <strong>Por cotizar</strong>
                        </div>
                      )}
                      <div className="quote-checkout-order-total">
                        <span>Inversión estimada</span>
                        <strong>
                          {subtotal > 0
                            ? `${formatAmount(subtotal)}${
                                hasQuotationOnlyItems
                                  ? " + servicios por cotizar"
                                  : ""
                              }`
                            : "A cotizar"}
                        </strong>
                      </div>
                      <label className="quote-currency-select">
                        <span>Moneda de referencia</span>
                        <select
                          value={currency}
                          onChange={(event) =>
                            setCurrency(
                              event.target.value === "USD" ? "USD" : "PEN",
                            )
                          }
                        >
                          <option value="PEN">S/ PEN</option>
                          <option value="USD">$ USD</option>
                        </select>
                      </label>
                    </section>
                    {supportsVisualTemplate && (
                      <div className="quote-checkout-template-summary">
                        <strong>Preferencia visual</strong>
                        <span>{selectedVisualTemplate.name}</span>
                      </div>
                    )}
                    <p className="quote-summary-disclaimer">
                      Importes referenciales; la cotización final se confirmará
                      antes de cualquier pago. Enviar esta solicitud no genera
                      un cobro.
                    </p>
                  </>
                ) : (
                  <>
                    {step === 2 ? (
                      <>
                        <h3>Resumen de su pedido</h3>
                        <div className="quote-summary-section">
                          <strong>Servicios</strong>
                          <p>{selectedType.name}</p>
                          {requestedServices.map((name) => (
                            <small key={name}>{name}</small>
                          ))}
                        </div>
                        <div className="quote-payment-summary-total">
                          <span>Total</span>
                          <strong>
                            {currency === "USD" ? "$ " : "S/ "}
                            {hasPublishedPrice
                              ? formatCurrency(estimatedTotal)
                              : "0.00"}
                          </strong>
                        </div>
                        <label className="quote-currency-select quote-payment-currency">
                          <span>Seleccione moneda</span>
                          <select
                            value={currency}
                            onChange={(event) =>
                              setCurrency(
                                event.target.value === "USD" ? "USD" : "PEN",
                              )
                            }
                          >
                            <option value="PEN">S/ PEN</option>
                            <option value="USD">$ USD</option>
                          </select>
                        </label>
                      </>
                    ) : (
                      <>
                        <h3>Tu inversión estimada</h3>
                        <div className="quote-summary-price">
                          {hasPublishedPrice ? (
                            <>
                              S/ {formatCurrency(estimatedTotal)}
                              {hasUnpricedModules && (
                                <small> más módulos a cotizar</small>
                              )}
                            </>
                          ) : (
                            "A cotizar"
                          )}
                        </div>
                      </>
                    )}
                    {selectedPlan && (
                      <p className="quote-summary-delivery">
                        Entrega estimada en {selectedPlan.delivery}
                      </p>
                    )}
                    {annualRenewal !== null && (
                      <p className="quote-summary-renewal">
                        Renovación anual referencial: S/{" "}
                        {formatCurrency(annualRenewal)}
                      </p>
                    )}
                    <div className="quote-summary-section">
                      <strong>Resumen del proyecto</strong>
                      <p>
                        {selectedType.name}:{" "}
                        {selectedPlan?.name ?? "Plan personalizado"}
                      </p>
                      {selectedPlan && (
                        <small>
                          {selectedPlan.pages} / {selectedPlan.sections}
                        </small>
                      )}
                      {requestedServices
                        .filter((name) => name !== selectedType.service)
                        .map((name) => (
                          <small key={name}>{name}</small>
                        ))}
                    </div>
                    <div className="quote-summary-section">
                      <strong>Módulos</strong>
                      {chosenModules.length > 0 ? (
                        chosenModules.map((module) => (
                          <small key={module.id}>
                            {module.name}
                            {module.price === null
                              ? " · a cotizar"
                              : module.price === 0
                                ? " · incluido"
                                : ` · S/ ${formatCurrency(module.price)}`}
                          </small>
                        ))
                      ) : (
                        <small>No seleccionaste módulos adicionales.</small>
                      )}
                    </div>
                    {supportsVisualTemplate && (
                      <div className="quote-summary-section">
                        <strong>Preferencia visual</strong>
                        <small>{selectedVisualTemplate.name}</small>
                        {visualTemplate === "personalizada" && (
                          <small>
                            {primaryColor} · {accentColor}
                          </small>
                        )}
                      </div>
                    )}
                    <p className="quote-summary-disclaimer">
                      Precios referenciales en soles, sin IGV. El precio final y
                      los plazos se confirman en la propuesta. No se realizará
                      ningún cobro desde este formulario.
                    </p>
                  </>
                )}
              </aside>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
