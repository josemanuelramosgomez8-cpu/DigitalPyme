import React, { useEffect, useMemo, useState } from "react"
import Icon from "../common/Icon"
import {
  syncPublicServiceCartSession,
  submitProposal,
  type ApiService,
  type LegalKind,
  type VisualTemplateId,
} from "../../lib/api"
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
import { useCart, type Currency } from "../../context/CartContext"
import { useScrollLock } from "../../hooks/useScrollLock"
import {
  getServiceCartToken,
  markServiceCartConverted,
} from "../../utils/serviceCartStorage"

type PaymentTab = "wallet" | "bank" | "quote"
type WizardStep = 1 | 2 | 3 | 4

interface ReceiptLineItem {
  id: string
  nombre: string
  categoria: string
  quantity: number
  unitPricePen: number | null
}

interface ConfirmedReceiptSnapshot {
  orderId: string
  issuedAt: string
  customerName: string
  companyName: string
  email: string
  whatsapp: string
  receiptType: "boleta" | "factura"
  documentType: "dni" | "ruc"
  documentNumber: string
  billingCompany: string
  billingAddress: string
  currency: Currency
  paymentChoice: QuotePaymentChoice
  paymentTab: PaymentTab
  paymentLabel: string
  paymentReference: string
  items: ReceiptLineItem[]
  grossSubtotalPen: number
  subtotalPen: number
  discountPen: number
  hasUnpricedItems: boolean
  whatsappUrl: string | null
  emailSent: boolean
}

const BANK_ACCOUNT_BCP = "4557881878532185"
const BANK_CCI = "00257511695581204198"
const ACCOUNT_HOLDER = "Juan Joseph Yacila Mogollon"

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
        className="w-9 h-7 object-contain shrink-0"
        src={source}
        alt=""
        aria-hidden="true"
      />
    )
  }

  return (
    <svg
      className="w-8 h-8 p-1.5 rounded-lg border border-[#1b3b32]/15 bg-[#f9f6f0] text-[#1b3b32] shrink-0"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="16" />
      <path d="M14 15h.5M20 15h.5M26 15h.5M14 21h.5M20 21h.5M26 21h.5M14 27h.5M20 27h.5M26 27h.5" />
    </svg>
  )
}

function ValidationQrSvg({ orderId }: { orderId: string }) {
  const cells = useMemo(() => {
    const size = 9
    const matrix: boolean[] = []
    let seed = 0
    for (let i = 0; i < orderId.length; i += 1) {
      seed = (seed * 31 + orderId.charCodeAt(i)) % 9973
    }
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const isTopLeft = r < 3 && c < 3
        const isTopRight = r < 3 && c >= size - 3
        const isBottomLeft = r >= size - 3 && c < 3
        if (isTopLeft || isTopRight || isBottomLeft) {
          const lr = r < 3 ? r : r - (size - 3)
          const lc = c < 3 ? c : c - (size - 3)
          matrix.push(
            lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1),
          )
        } else {
          seed = (seed * 73 + r * 17 + c * 29 + 11) % 9973
          matrix.push(seed % 2 === 0)
        }
      }
    }
    return matrix
  }, [orderId])

  return (
    <svg
      viewBox="0 0 90 90"
      className="w-16 h-16 p-1.5 rounded-lg bg-white border border-[#1b3b32]/20 shrink-0"
      aria-label={`Código QR de validación para ${orderId}`}
    >
      {cells.map((filled, idx) => {
        if (!filled) return null
        const row = Math.floor(idx / 9)
        const col = idx % 9
        return (
          <rect
            key={`${row}-${col}`}
            x={col * 10}
            y={row * 10}
            width="9"
            height="9"
            rx="1.5"
            fill="#1b3b32"
          />
        )
      })}
    </svg>
  )
}

function LockIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="8" width="12" height="9" rx="2" />
      <path d="M7 8V5a3 3 0 0 1 6 0v3" />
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
    exchangeRate,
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

  const requestedPlan = initialMessage.match(
    /plan\s+(Profesional|Empresarial|Corporativo)/i,
  )?.[1]

  const useRealCart =
    isServiceCartRequest ||
    (cartItems.length > 0 && !requestedPlan && initialServices.length === 0)

  const requestedServices = useMemo(
    () => [
      ...new Set(
        useRealCart
          ? cartItems.map((item) => item.nombre)
          : [...savedServices, ...initialServices],
      ),
    ],
    [useRealCart, cartItems, savedServices, initialServices],
  )

  const supportsVisualTemplate = useRealCart
    ? requestedServices.some((name) =>
        /web|tienda|landing|cat[aá]logo/i.test(name),
      )
    : true

  const initialType = requestedServices.some((name) => /tienda/i.test(name))
    ? "store"
    : /landing/i.test(initialMessage)
      ? "landing"
      : "website"

  const [typeId, setTypeId] = useState(initialType)
  const [selectedPlanName, setSelectedPlanName] = useState(
    requestedPlan ?? "Empresarial",
  )
  const [selectedModules, setSelectedModules] = useState<string[]>([])
  const [visualTemplate, setVisualTemplate] =
    useState<VisualTemplateId>("sin-preferencia")
  const [primaryColor, setPrimaryColor] = useState("#1b3b32")
  const [accentColor, setAccentColor] = useState("#bdf548")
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

  // 4 pasos lineales: 1 = Pedido, 2 = Detalles, 3 = Pago, 4 = Comprobante
  const [step, setStep] = useState<WizardStep>(1)

  const [nombre, setNombre] = useState("")
  const [apellido, setApellido] = useState("")
  const [empresa, setEmpresa] = useState("")
  const [email, setEmail] = useState("")
  const [telefono, setTelefono] = useState("")
  const [pais, setPais] = useState("Perú|+51")
  const [mensaje, setMensaje] = useState("")

  const [paymentTab, setPaymentTab] = useState<PaymentTab>("wallet")
  const [metodoPagoPreferido, setMetodoPagoPreferido] =
    useState<QuotePaymentChoice>("yape")
  const [paymentPhone, setPaymentPhone] = useState("")
  const [operationCode, setOperationCode] = useState("")
  const [copiedField, setCopiedField] = useState<string>("")

  const [receiptType, setReceiptType] = useState<"boleta" | "factura">(
    "boleta",
  )
  const [documentType, setDocumentType] = useState<"dni" | "ruc">("dni")
  const [documentNumber, setDocumentNumber] = useState("")
  const [billingCompany, setBillingCompany] = useState("")
  const [billingAddress, setBillingAddress] = useState("")
  const [aceptaPoliticas, setAceptaPoliticas] = useState(false)
  const [recordatorioConsentido, setRecordatorioConsentido] = useState(false)
  const [recordatorioConsentimientoTocado, setRecordatorioConsentimientoTocado] =
    useState(false)
  const [website, setWebsite] = useState("")
  const [estado, setEstado] = useState<"idle" | "enviando" | "ok" | "error">(
    "idle",
  )
  const [error, setError] = useState("")
  const [confirmedReceipt, setConfirmedReceipt] =
    useState<ConfirmedReceiptSnapshot | null>(null)
  const [includeIgv, setIncludeIgv] = useState(true)
  const [emailCopyStatus, setEmailCopyStatus] = useState<
    "idle" | "sending" | "sent"
  >("idle")

  const selectedType =
    quoteTypes.find((type) => type.id === typeId) ?? quoteTypes[0]
  const selectedVisualTemplate =
    visualTemplates.find((template) => template.id === visualTemplate) ??
    visualTemplates[0]
  const planCategory = pricingCategories.find(
    (category) => category.title === selectedType.pricingCategory,
  )
  const selectedPlan = useRealCart
    ? null
    : (planCategory?.plans.find((plan) => plan.name === selectedPlanName) ??
      planCategory?.plans[1] ??
      null)
  const chosenModules = useRealCart
    ? []
    : quoteModules.filter((module) => selectedModules.includes(module.id))

  const estimatedTotal =
    (selectedPlan?.price ?? 0) +
    chosenModules.reduce((total, module) => total + (module.price ?? 0), 0)

  const planDiscountPen =
    selectedPlan && selectedPlan.regularPrice > selectedPlan.price
      ? selectedPlan.regularPrice - selectedPlan.price
      : 0

  const hasUnpricedModules = chosenModules.some(
    (module) => module.price === null,
  )
  const hasPublishedPrice =
    selectedPlan !== null ||
    chosenModules.some((module) => module.price !== null)

  const displaySubtotalPen = useRealCart ? subtotal : estimatedTotal
  const displayGrossSubtotalPen = useRealCart
    ? subtotal
    : estimatedTotal + planDiscountPen
  const displayHasUnpriced = useRealCart
    ? hasQuotationOnlyItems
    : hasUnpricedModules || !hasPublishedPrice

  const displayItemCount = useRealCart ? totalItems : 1 + chosenModules.length

  const handleClose = () => {
    setStep(1)
    setEstado("idle")
    setError("")
    setConfirmedReceipt(null)
    onClose()
  }

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setStep(1)
        setEstado("idle")
        setError("")
        setConfirmedReceipt(null)
        onClose()
      }
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose])

  useEffect(() => {
    if (
      !isServiceCartRequest ||
      !recordatorioConsentimientoTocado ||
      (recordatorioConsentido && !email.trim() && !telefono.trim())
    ) {
      return
    }

    const token = getServiceCartToken()
    if (!token) return

    const timer = window.setTimeout(() => {
      void syncPublicServiceCartSession(token, {
        items: cartItems.map((item) => ({
          slug: item.slug,
          name: item.nombre,
          quantity: item.quantity,
        })),
        currency,
        communications_consent: recordatorioConsentido,
        ...(recordatorioConsentido
          ? {
              customer_name: `${nombre.trim()} ${apellido.trim()}`.trim(),
              email: email.trim() || undefined,
              phone: telefono.trim()
                ? `${pais.split("|")[1]}${telefono.replace(/\D/g, "")}`
                : undefined,
            }
          : {}),
      }).catch((syncError: unknown) => {
        console.warn(
          "No se pudo actualizar el consentimiento del recordatorio.",
          syncError,
        )
      })
    }, 500)

    return () => window.clearTimeout(timer)
  }, [
    apellido,
    cartItems,
    currency,
    email,
    isServiceCartRequest,
    nombre,
    pais,
    recordatorioConsentido,
    recordatorioConsentimientoTocado,
    telefono,
  ])

  const toggleModule = (id: string) => {
    setSelectedModules((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    )
  }

  const copyToClipboard = (label: string, value: string) => {
    if (!navigator.clipboard) return
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedField(label)
      window.setTimeout(() => setCopiedField(""), 2000)
    })
  }

  const getRegistrationError = (): string | null => {
    if (
      !nombre.trim() ||
      !apellido.trim() ||
      !empresa.trim() ||
      !email.trim() ||
      !telefono.trim()
    ) {
      return "Completa todos los campos obligatorios del solicitante en el Paso 2."
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return "Ingresa un correo electrónico válido."
    }
    const digits = telefono.replace(/\D/g, "")
    if (digits.length < 7 || digits.length > 15) {
      return "Revisa el número de WhatsApp e incluye el código de país correcto."
    }
    const expectedDocLength = documentType === "dni" ? 8 : 11
    if (documentNumber.trim().length !== expectedDocLength) {
      return `Ingresa un número de ${documentType.toUpperCase()} válido de ${expectedDocLength} dígitos.`
    }
    if (receiptType === "factura" && !billingCompany.trim()) {
      return "Ingresa la razón social para emitir factura."
    }
    if (!aceptaPoliticas) {
      return "Debes aceptar los términos y la política de privacidad para continuar."
    }
    return null
  }

  const validateRegistration = (): boolean => {
    const validationError = getRegistrationError()
    if (validationError) {
      setError(validationError)
      return false
    }
    return true
  }

  const isRegistrationComplete = getRegistrationError() === null
  const isStep2Ready = isRegistrationComplete

  const selectPaymentTab = (tab: PaymentTab) => {
    setPaymentTab(tab)
    if (tab === "wallet") {
      if (metodoPagoPreferido !== "yape" && metodoPagoPreferido !== "plin") {
        setMetodoPagoPreferido("yape")
      }
    } else if (tab === "bank") {
      setMetodoPagoPreferido("bank_transfer")
    } else {
      setMetodoPagoPreferido("undecided")
    }
  }

  const getPaymentMethodDisplayLabel = (): string => {
    if (paymentTab === "quote" || metodoPagoPreferido === "undecided") {
      return "Definir tras Cotización Formal"
    }
    if (paymentTab === "bank" || metodoPagoPreferido === "bank_transfer") {
      return `Transferencia Bancaria (BCP / Interbank) · ${currency}`
    }
    return metodoPagoPreferido === "plin"
      ? "Billetera Electrónica · Plin"
      : "Billetera Electrónica · Yape"
  }

  const buildReceiptLineItems = (): ReceiptLineItem[] => {
    if (useRealCart && cartItems.length > 0) {
      return cartItems.map((item) => ({
        id: item.slug,
        nombre: item.nombre,
        categoria: item.categoria || "Servicio digital",
        quantity: item.quantity,
        unitPricePen:
          item.precio_desde != null && Number(item.precio_desde) > 0
            ? Number(item.precio_desde)
            : null,
      }))
    }

    const lines: ReceiptLineItem[] = [
      {
        id: selectedType.id,
        nombre: selectedPlan
          ? `${selectedType.name} — Plan ${selectedPlan.name}`
          : selectedType.name,
        categoria: selectedType.service,
        quantity: 1,
        unitPricePen: selectedPlan
          ? planDiscountPen > 0
            ? selectedPlan.regularPrice
            : selectedPlan.price
          : null,
      },
    ]

    for (const mod of chosenModules) {
      lines.push({
        id: mod.id,
        nombre: mod.name,
        categoria: "Módulo adicional",
        quantity: 1,
        unitPricePen: mod.price,
      })
    }

    return lines
  }

  const handleContinueFromStep1 = () => {
    setError("")
    if (useRealCart && cartItems.length === 0) {
      setError("Agrega al menos un servicio antes de continuar a Detalles.")
      return
    }
    setStep(2)
  }

  const handleContinueFromStep2 = () => {
    setError("")
    if (!validateRegistration()) return
    setStep(3)
  }

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault()

    if (step === 1) {
      handleContinueFromStep1()
      return
    }

    if (step === 2) {
      handleContinueFromStep2()
      return
    }

    if (useRealCart && cartItems.length === 0) {
      setError("Agrega al menos un servicio antes de confirmar la solicitud.")
      setStep(1)
      return
    }

    const regError = getRegistrationError()
    if (regError) {
      setError(regError)
      setStep(2)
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

      const paymentRefSummary =
        paymentTab === "wallet"
          ? [
              paymentPhone.trim() ? `Celular: ${paymentPhone.trim()}` : "",
              operationCode.trim() ? `Operación: ${operationCode.trim()}` : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : paymentTab === "bank" && operationCode.trim()
            ? `N° Operación: ${operationCode.trim()}`
            : ""

      const details = [
        `Tipo de proyecto: ${
          useRealCart ? "Servicios seleccionados" : selectedType.name
        }`,
        `Plan: ${
          useRealCart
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
        useRealCart || !hasPublishedPrice
          ? `Inversión referencial: ${
              displaySubtotalPen > 0
                ? formatAmount(displaySubtotalPen)
                : "A cotizar según el alcance."
            }`
          : `Inversión referencial: S/ ${formatCurrency(estimatedTotal)}${
              hasUnpricedModules ? " más los módulos a cotizar" : ""
            }.`,
        `Modalidad de pago elegida: ${getPaymentMethodDisplayLabel()}${
          paymentRefSummary ? ` (${paymentRefSummary})` : ""
        }.`,
        useRealCart
          ? `Moneda de referencia: ${currency}. El monto final se confirmará en la propuesta.`
          : "",
        `Factura y comprobante: ${receiptType === "factura" ? "Factura" : "Boleta"} (${documentType.toUpperCase()} ${documentNumber.trim()}${
          billingCompany.trim() ? ` · Razón social: ${billingCompany.trim()}` : ""
        })`,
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
        maxBudget.trim() ? `Presupuesto máximo: ${maxBudget.trim()}` : "",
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

      const formattedPhone = `${pais.split("|")[1]}${telefono.replace(/\D/g, "")}`
      const serviceCartToken = useRealCart ? getServiceCartToken() : null

      if (serviceCartToken && useRealCart) {
        try {
          await syncPublicServiceCartSession(serviceCartToken, {
            items: cartItems.map((item) => ({
              slug: item.slug,
              name: item.nombre,
              quantity: item.quantity,
            })),
            currency,
            communications_consent: recordatorioConsentido,
            ...(recordatorioConsentido
              ? {
                  customer_name: `${nombre.trim()} ${apellido.trim()}`.trim(),
                  email: email.trim(),
                  phone: formattedPhone,
                }
              : {}),
          })
        } catch (syncError) {
          console.warn(
            "No se pudo guardar la selección antes de enviar la cotización.",
            syncError,
          )
        }
      }

      const apiPreference =
        quotePaymentOptions.find(
          (option) => option.value === metodoPagoPreferido,
        )?.apiPreference ?? "undecided"

      const result = await submitProposal({
        nombre: `${nombre.trim()} ${apellido.trim()}`.trim(),
        apellido: apellido.trim(),
        empresa: empresa.trim(),
        pais: pais.split("|")[0],
        email: email.trim(),
        telefono: formattedPhone,
        servicios: serviceNames,
        acepta_terminos: aceptaPoliticas,
        acepta_privacidad: aceptaPoliticas,
        website,
        service_cart_token: serviceCartToken ?? undefined,
        service_cart_currency: useRealCart ? currency : undefined,
        metodo_pago_preferido: apiPreference,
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

      if (serviceCartToken && useRealCart) {
        markServiceCartConverted(serviceCartToken, cartItems, currency)
      }

      const orderSuffix =
        result.cotizacion_id != null
          ? String(result.cotizacion_id).padStart(4, "0")
          : String(1000 + (Date.now() % 9000))
      const generatedOrderId = `#DP-${new Date().getFullYear()}-${orderSuffix}`
      const snapshotSubtotal =
        result.inversion_estimada != null &&
        Number(result.inversion_estimada) > 0 &&
        !useRealCart
          ? Number(result.inversion_estimada)
          : displaySubtotalPen

      const snapshotDiscount =
        snapshotSubtotal === displaySubtotalPen ? planDiscountPen : 0

      setConfirmedReceipt({
        orderId: generatedOrderId,
        issuedAt: new Date().toLocaleDateString("es-PE", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        customerName: `${nombre.trim()} ${apellido.trim()}`.trim(),
        companyName: empresa.trim(),
        email: email.trim(),
        whatsapp: formattedPhone,
        receiptType,
        documentType,
        documentNumber: documentNumber.trim(),
        billingCompany: billingCompany.trim(),
        billingAddress: billingAddress.trim(),
        currency,
        paymentChoice: metodoPagoPreferido,
        paymentTab,
        paymentLabel: getPaymentMethodDisplayLabel(),
        paymentReference: paymentRefSummary,
        items: buildReceiptLineItems(),
        grossSubtotalPen: snapshotSubtotal + snapshotDiscount,
        subtotalPen: snapshotSubtotal,
        discountPen: snapshotDiscount,
        hasUnpricedItems: displayHasUnpriced,
        whatsappUrl: result.whatsapp_url,
        emailSent: result.email_enviado,
      })
      setIncludeIgv(receiptType === "factura" || snapshotSubtotal > 0)
      setEmailCopyStatus("idle")
      setEstado("ok")
      setStep(4)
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

  const printReceipt = () => {
    const receipt = document.getElementById("quote-receipt-printable")
    receipt?.classList.add("receipt-printing")
    const cleanup = () => receipt?.classList.remove("receipt-printing")
    window.addEventListener("afterprint", cleanup, { once: true })
    window.setTimeout(cleanup, 2500)
    window.print()
  }

  const buildWhatsappShareUrl = (receipt: ConfirmedReceiptSnapshot): string => {
    if (receipt.whatsappUrl) return receipt.whatsappUrl
    const igvFactor = includeIgv ? 1.18 : 1
    const totalFormatted =
      receipt.subtotalPen > 0
        ? formatAmount(receipt.subtotalPen * igvFactor, receipt.currency)
        : "A cotizar"
    const summaryText = [
      `Hola DigitalPyme, adjunto mi comprobante de solicitud ${receipt.orderId}:`,
      `• Solicitante: ${receipt.customerName} (${receipt.companyName})`,
      `• Servicios: ${receipt.items.map((item) => `${item.nombre} x${item.quantity}`).join(", ")}`,
      `• Modalidad: ${receipt.paymentLabel}`,
      `• Total (${receipt.currency}): ${totalFormatted}`,
    ].join("\n")
    return `https://wa.me/?text=${encodeURIComponent(summaryText)}`
  }

  const buildEmailCopyUrl = (receipt: ConfirmedReceiptSnapshot): string => {
    const igvFactor = includeIgv ? 1.18 : 1
    const totalFormatted =
      receipt.subtotalPen > 0
        ? formatAmount(receipt.subtotalPen * igvFactor, receipt.currency)
        : "A cotizar"
    const subject = `Comprobante de solicitud ${receipt.orderId} - DigitalPyme`
    const body = [
      `Comprobante electrónico referencial ${receipt.orderId}`,
      `Fecha: ${receipt.issuedAt}`,
      `Solicitante: ${receipt.customerName} (${receipt.companyName})`,
      `${receipt.documentType.toUpperCase()}: ${receipt.documentNumber}`,
      `Modalidad: ${receipt.paymentLabel}`,
      "",
      "Servicios:",
      ...receipt.items.map(
        (item) =>
          `- ${item.nombre} (x${item.quantity}): ${
            item.unitPricePen != null
              ? formatAmount(item.unitPricePen * item.quantity, receipt.currency)
              : "A cotizar"
          }`,
      ),
      "",
      `Total (${receipt.currency}): ${totalFormatted}`,
    ].join("\n")
    return `mailto:${encodeURIComponent(receipt.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  const handleSendEmailCopy = () => {
    if (emailCopyStatus === "sending") return
    setEmailCopyStatus("sending")
    window.setTimeout(() => {
      setEmailCopyStatus("sent")
    }, 400)
  }

  const progressSteps: readonly { stepNumber: WizardStep; label: string }[] = [
    { stepNumber: 1, label: "Pedido" },
    { stepNumber: 2, label: "Detalles" },
    { stepNumber: 3, label: "Pago" },
    { stepNumber: 4, label: "Comprobante" },
  ]

  return (
    <div
      className="fixed inset-0 z-[120] overflow-y-auto bg-[#0f1c17]/75 backdrop-blur-sm p-3 sm:p-6 flex items-start sm:items-center justify-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <section
        className="relative w-full max-w-[1060px] rounded-2xl bg-[#f9f6f0] text-[#1b3b32] shadow-2xl border border-[#1b3b32]/15 overflow-hidden my-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-title"
      >
        {/* Top Modal Title Bar (Compact, NO duplicated site Header) */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 pb-4 border-b border-[#1b3b32]/10 bg-[#f9f6f0]">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#1b3b32]/70">
              <span className="w-2 h-2 rounded-full bg-[#bdf548] ring-2 ring-[#1b3b32]/20" />
              {estado === "ok"
                ? "Comprobante electrónico"
                : "Cotizador Digital · Checkout"}
            </span>
            <h2
              id="quote-title"
              className="mt-1 text-2xl sm:text-3xl font-serif font-normal text-[#1b3b32] tracking-tight leading-tight"
            >
              {estado === "ok"
                ? "Resumen de Solicitud y Comprobante"
                : useRealCart
                  ? "Finaliza tu solicitud"
                  : "Configura tu proyecto"}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1b3b32]/5 border border-[#1b3b32]/15 text-[11px] font-bold text-[#1b3b32]">
              <LockIcon className="w-3.5 h-3.5 text-[#1b3b32]" />
              Solicitud segura
            </span>
            <button
              type="button"
              className="w-9 h-9 rounded-full bg-white border border-[#1b3b32]/15 text-[#1b3b32] hover:bg-[#1b3b32] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              aria-label="Cerrar cotizador"
              onClick={handleClose}
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>

        {/* 4-Step Progress Bar: 1. Pedido -> 2. Detalles -> 3. Pago -> 4. Comprobante */}
        <nav
          aria-label="Progreso de solicitud"
          className="px-5 sm:px-7 py-3.5 bg-white/80 border-b border-[#1b3b32]/10"
        >
          <ol className="grid grid-cols-4 gap-2 sm:gap-4">
            {progressSteps.map((item) => {
              const isConfirmed = estado === "ok" && step === 4
              const isComplete = isConfirmed || item.stepNumber < step
              const isActive =
                (isConfirmed && item.stepNumber === 4) ||
                (!isConfirmed && step === item.stepNumber)
              // Solo permitir clic hacia atrás en pasos ya completados antes de finalizar
              const isClickable = !isConfirmed && item.stepNumber < step

              return (
                <li key={item.label} className="relative">
                  <button
                    type="button"
                    disabled={!isClickable}
                    onClick={() => {
                      if (!isClickable) return
                      setError("")
                      setStep(item.stepNumber)
                    }}
                    className={`w-full flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 pb-2 border-b-2 transition-all text-left ${
                      isActive
                        ? "border-[#1b3b32] text-[#1b3b32]"
                        : isComplete
                          ? "border-[#bdf548] text-[#1b3b32]"
                          : "border-[#1b3b32]/15 text-[#1b3b32]/45"
                    } ${isClickable ? "cursor-pointer" : "cursor-default"}`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 transition-all ${
                        isActive
                          ? "bg-[#1b3b32] text-[#bdf548] ring-4 ring-[#bdf548]/35"
                          : isComplete
                            ? "bg-[#bdf548] text-[#1b3b32]"
                            : "bg-[#f9f6f0] border border-[#1b3b32]/20 text-[#1b3b32]/50"
                      }`}
                    >
                      {isComplete && !isActive ? "✓" : item.stepNumber}
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide truncate">
                      {item.stepNumber}. {item.label}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        {/* Modal Body */}
        <div className="p-4 sm:p-7 max-h-[calc(100vh-185px)] overflow-y-auto">
          {estado === "ok" && confirmedReceipt ? (
            /* ================================================================
               PASO 4: VISTA DE CONFIRMACIÓN Y COMPROBANTE ELECTRÓNICO
               ================================================================ */
            <div
              id="quote-receipt-printable"
              className="quote-receipt-printable max-w-4xl mx-auto bg-white rounded-2xl border border-[#1b3b32]/15 shadow-lg overflow-hidden"
              aria-label="Comprobante electrónico de solicitud"
            >
              {/* Cabecera de Estado */}
              <div className="bg-[#1b3b32] text-white px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-[#bdf548]">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span
                    className="w-10 h-10 rounded-full bg-[#bdf548] text-[#1b3b32] flex items-center justify-center font-black text-lg shrink-0 shadow-sm"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                      Solicitud y Registro Confirmado Exitosamente
                    </h3>
                    <p className="text-xs text-white/80 mt-0.5">
                      {confirmedReceipt.paymentTab === "quote"
                        ? "Cotización formal registrada · Sin cobro previo"
                        : "Comprobante de solicitud registrado · Validación en curso"}
                      {!confirmedReceipt.emailSent &&
                        " · El aviso por correo no pudo enviarse"}
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-md bg-[#0f1c17] border border-[#bdf548]/40 text-[#bdf548] font-mono text-xs font-bold tracking-wider">
                    ID: {confirmedReceipt.orderId}
                  </span>
                  <strong className="text-xl sm:text-2xl font-extrabold text-[#bdf548]">
                    {confirmedReceipt.subtotalPen > 0
                      ? formatAmount(
                          confirmedReceipt.subtotalPen *
                            (includeIgv ? 1.18 : 1),
                          confirmedReceipt.currency,
                        )
                      : "A cotizar"}
                  </strong>
                </div>
              </div>

              {/* Bloque de Datos (2 Columnas) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-5 sm:px-7 py-6 bg-[#f9f6f0]/70 border-b border-[#1b3b32]/10">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1b3b32]/60">
                    Facturado / Solicitado por
                  </span>
                  <p className="text-sm font-extrabold text-[#1b3b32]">
                    {confirmedReceipt.customerName}
                  </p>
                  <p className="text-xs font-semibold text-[#1b3b32]/85">
                    {confirmedReceipt.billingCompany ||
                      confirmedReceipt.companyName}
                    {" · "}
                    {confirmedReceipt.documentType.toUpperCase()}:{" "}
                    {confirmedReceipt.documentNumber}
                  </p>
                  <p className="text-xs text-[#1b3b32]/75">
                    Correo: <span className="font-medium">{confirmedReceipt.email}</span>
                  </p>
                  <p className="text-xs text-[#1b3b32]/75">
                    WhatsApp:{" "}
                    <span className="font-medium">{confirmedReceipt.whatsapp}</span>
                  </p>
                  {confirmedReceipt.billingAddress && (
                    <p className="text-xs text-[#1b3b32]/70">
                      Dirección: {confirmedReceipt.billingAddress}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 md:text-right">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1b3b32]/60">
                    Detalles del Documento
                  </span>
                  <p className="text-xs text-[#1b3b32]/80">
                    N° de Orden:{" "}
                    <strong className="font-mono text-[#1b3b32]">
                      {confirmedReceipt.orderId}
                    </strong>
                  </p>
                  <p className="text-xs text-[#1b3b32]/80">
                    Fecha de emisión:{" "}
                    <strong className="text-[#1b3b32]">
                      {confirmedReceipt.issuedAt}
                    </strong>
                  </p>
                  <p className="text-xs text-[#1b3b32]/80">
                    Modalidad elegida:{" "}
                    <strong className="text-[#1b3b32]">
                      {confirmedReceipt.paymentLabel}
                    </strong>
                  </p>
                  <p className="text-xs text-[#1b3b32]/80">
                    Comprobante:{" "}
                    <strong className="text-[#1b3b32] capitalize">
                      {confirmedReceipt.receiptType} ({confirmedReceipt.currency})
                    </strong>
                  </p>
                </div>
              </div>

              {/* Tabla de Desglose */}
              <div className="px-5 sm:px-7 py-5">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#1b3b32]/15 text-[10px] font-extrabold uppercase tracking-wider text-[#1b3b32]/65">
                        <th className="py-2.5 pr-3">Servicio</th>
                        <th className="py-2.5 px-3 text-center">Cant.</th>
                        <th className="py-2.5 px-3 text-right">Precio Unit.</th>
                        <th className="py-2.5 pl-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1b3b32]/10 text-xs">
                      {confirmedReceipt.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 pr-3">
                            <p className="font-bold text-[#1b3b32]">
                              {item.nombre}
                            </p>
                            <span className="text-[11px] text-[#1b3b32]/60">
                              {item.categoria}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center font-semibold text-[#1b3b32]">
                            {item.quantity}
                          </td>
                          <td className="py-3 px-3 text-right text-[#1b3b32]/80 whitespace-nowrap">
                            {item.unitPricePen != null
                              ? formatAmount(
                                  item.unitPricePen,
                                  confirmedReceipt.currency,
                                )
                              : "A cotizar"}
                          </td>
                          <td className="py-3 pl-3 text-right font-bold text-[#1b3b32] whitespace-nowrap">
                            {item.unitPricePen != null
                              ? formatAmount(
                                  item.unitPricePen * item.quantity,
                                  confirmedReceipt.currency,
                                )
                              : "A cotizar"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totales y Desglose opcional de IGV (18%) */}
                <div className="mt-4 pt-4 border-t border-[#1b3b32]/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <label className="quote-receipt-no-print inline-flex items-center gap-2 text-xs font-semibold text-[#1b3b32]/80 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeIgv}
                      onChange={(event) => setIncludeIgv(event.target.checked)}
                      className="w-4 h-4 accent-[#1b3b32] rounded"
                    />
                    Incluir desglose de IGV (18%)
                  </label>

                  <div className="w-full sm:w-72 space-y-1.5 text-xs ml-auto">
                    <div className="flex justify-between text-[#1b3b32]/75">
                      <span>Subtotal</span>
                      <strong className="text-[#1b3b32]">
                        {confirmedReceipt.grossSubtotalPen > 0
                          ? formatAmount(
                              confirmedReceipt.grossSubtotalPen,
                              confirmedReceipt.currency,
                            )
                          : "A cotizar"}
                      </strong>
                    </div>
                    {confirmedReceipt.discountPen > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Descuento de plan</span>
                        <span>
                          -
                          {formatAmount(
                            confirmedReceipt.discountPen,
                            confirmedReceipt.currency,
                          )}
                        </span>
                      </div>
                    )}
                    {includeIgv && (
                      <div className="flex justify-between text-[#1b3b32]/75">
                        <span>IGV (18%)</span>
                        <strong className="text-[#1b3b32]">
                          {confirmedReceipt.subtotalPen > 0
                            ? formatAmount(
                                confirmedReceipt.subtotalPen * 0.18,
                                confirmedReceipt.currency,
                              )
                            : "Por calcular"}
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-[#1b3b32]/15 text-sm font-extrabold text-[#1b3b32]">
                      <span>Total ({confirmedReceipt.currency})</span>
                      <span className="text-base text-[#1b3b32]">
                        {confirmedReceipt.subtotalPen > 0
                          ? `${formatAmount(
                              confirmedReceipt.subtotalPen *
                                (includeIgv ? 1.18 : 1),
                              confirmedReceipt.currency,
                            )}${
                              confirmedReceipt.hasUnpricedItems
                                ? " + servicios por cotizar"
                                : ""
                            }`
                          : "A cotizar"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Respaldo documental por correo (Post-transacción) */}
              <div className="quote-receipt-no-print px-5 sm:px-7 py-4 bg-white border-t border-[#1b3b32]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#1b3b32]/60 block">
                    Respaldo documental por correo
                  </span>
                  <p className="text-xs text-[#1b3b32]/85 truncate">
                    Correo registrado:{" "}
                    <strong className="text-[#1b3b32]">
                      {confirmedReceipt.email}
                    </strong>
                  </p>
                  {emailCopyStatus === "sent" ? (
                    <p
                      className="text-[11px] font-bold text-emerald-800"
                      role="status"
                    >
                      ✓ Copia del comprobante {confirmedReceipt.orderId}{" "}
                      confirmada para {confirmedReceipt.email}.{" "}
                      <a
                        href={buildEmailCopyUrl(confirmedReceipt)}
                        className="underline text-[#1b3b32]"
                      >
                        Abrir en app de correo
                      </a>
                    </p>
                  ) : (
                    confirmedReceipt.emailSent && (
                      <p className="text-[11px] text-[#1b3b32]/65">
                        El aviso inicial de registro ya fue enviado a este
                        correo.
                      </p>
                    )
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSendEmailCopy}
                    disabled={emailCopyStatus === "sending"}
                    className="px-4 py-2.5 rounded-xl bg-[#f9f6f0] hover:bg-[#bdf548]/35 text-[#1b3b32] border border-[#1b3b32]/20 text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-2"
                  >
                    <Icon name="send" size={14} />
                    {emailCopyStatus === "sending"
                      ? "Preparando envío..."
                      : emailCopyStatus === "sent"
                        ? "✓ Copia enviada por correo"
                        : "Enviar copia y comprobante por correo"}
                  </button>
                </div>
              </div>

              {/* Pie de Comprobante */}
              <div className="px-5 sm:px-7 py-5 bg-[#f9f6f0] border-t border-[#1b3b32]/10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-center gap-3.5">
                  <ValidationQrSvg orderId={confirmedReceipt.orderId} />
                  <div className="space-y-1 text-xs">
                    <span className="inline-block px-2 py-0.5 rounded bg-[#bdf548]/40 text-[#1b3b32] text-[10px] font-extrabold uppercase tracking-wider">
                      Validar comprobante
                    </span>
                    <p className="font-bold text-[#1b3b32]">
                      {confirmedReceipt.paymentLabel}
                    </p>
                    <p className="text-[11px] text-[#1b3b32]/70">
                      {confirmedReceipt.paymentReference
                        ? confirmedReceipt.paymentReference
                        : `Orden ${confirmedReceipt.orderId} · Documento referencial DigitalPyme`}
                    </p>
                  </div>
                </div>

                <div className="quote-receipt-no-print flex flex-wrap items-center gap-2.5 md:justify-end">
                  <button
                    type="button"
                    onClick={printReceipt}
                    className="px-4 py-2.5 rounded-xl bg-[#1b3b32] hover:bg-[#0f1c17] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <Icon name="file" size={15} />
                    Imprimir / Guardar PDF
                  </button>
                  <a
                    href={buildWhatsappShareUrl(confirmedReceipt)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-[#bdf548] hover:bg-[#b0eb38] text-[#1b3b32] text-xs font-extrabold transition-colors flex items-center gap-2"
                  >
                    <Icon name="whatsapp" size={15} />
                    Compartir por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#1b3b32]/5 text-[#1b3b32] border border-[#1b3b32]/20 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={(event) => void enviar(event)} noValidate>
              {/* ================================================================
                  PASO 1: PEDIDO (step === 1)
                  ================================================================ */}
              {step === 1 && (
                <div className="space-y-6">
                  {useRealCart ? (
                    <div className="bg-white rounded-2xl border border-[#1b3b32]/12 p-5 sm:p-6 space-y-4 shadow-xs">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-extrabold text-[#1b3b32]">
                            Servicios en tu pedido
                          </h3>
                          <p className="text-xs text-[#1b3b32]/70 mt-0.5">
                            Revisa los servicios seleccionados de tu carrito antes
                            de completar tus datos.
                          </p>
                        </div>
                        {cartItems.length > 0 && (
                          <button
                            type="button"
                            onClick={clearCart}
                            className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                          >
                            Vaciar
                          </button>
                        )}
                      </div>

                      {cartItems.length === 0 ? (
                        <p className="text-sm text-[#1b3b32]/70 py-6 text-center bg-[#f9f6f0] rounded-xl border border-dashed border-[#1b3b32]/20">
                          Tu carrito está vacío. Agrega servicios desde el
                          catálogo para continuar.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#1b3b32]/10">
                          {cartItems.map((item) => (
                            <div
                              key={item.slug}
                              className="py-3 flex items-center justify-between gap-4"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={
                                    item.imagen ||
                                    "/images/services/servicio-digital.jpg"
                                  }
                                  alt={item.nombre}
                                  className="w-12 h-12 rounded-xl object-cover border border-[#1b3b32]/10 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-[#1b3b32] truncate">
                                    {item.nombre}
                                  </p>
                                  <p className="text-xs text-[#1b3b32]/65">
                                    {formatPrice(item.precio_desde)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="flex items-center border border-[#1b3b32]/15 rounded-lg bg-[#f9f6f0]">
                                  <button
                                    type="button"
                                    disabled={item.quantity <= 1}
                                    onClick={() =>
                                      updateQuantity(
                                        item.slug,
                                        item.quantity - 1,
                                      )
                                    }
                                    className="w-7 h-7 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                                    aria-label={`Disminuir cantidad de ${item.nombre}`}
                                  >
                                    <Icon name="minus" size={12} />
                                  </button>
                                  <span className="w-7 text-center text-xs font-bold">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(
                                        item.slug,
                                        item.quantity + 1,
                                      )
                                    }
                                    className="w-7 h-7 flex items-center justify-center cursor-pointer"
                                    aria-label={`Aumentar cantidad de ${item.nombre}`}
                                  >
                                    <Icon name="plus" size={12} />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeFromCart(item.slug)}
                                  className="w-7 h-7 rounded-lg text-[#1b3b32]/60 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                  aria-label={`Quitar ${item.nombre}`}
                                >
                                  <Icon name="x" size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="bg-white rounded-2xl border border-[#1b3b32]/12 p-5 sm:p-6 space-y-4">
                        <div>
                          <h3 className="text-lg font-extrabold text-[#1b3b32]">
                            Elige el tipo de proyecto
                          </h3>
                          <p className="text-xs text-[#1b3b32]/70 mt-0.5">
                            Selecciona la solución que mejor se adapte a tu
                            objetivo comercial.
                          </p>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {quoteTypes.map((type) => {
                            const selected = typeId === type.id
                            return (
                              <button
                                key={type.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  setTypeId(type.id)
                                  setSelectedPlanName("Empresarial")
                                }}
                                className={`p-4 rounded-xl border text-center flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                                  selected
                                    ? "bg-[#1b3b32] text-white border-[#1b3b32] shadow-md ring-2 ring-[#bdf548]"
                                    : "bg-[#f9f6f0] text-[#1b3b32] border-[#1b3b32]/15 hover:border-[#1b3b32]/40"
                                }`}
                              >
                                <span
                                  className="text-2xl leading-none"
                                  aria-hidden="true"
                                >
                                  {type.icon}
                                </span>
                                <strong className="text-sm">{type.name}</strong>
                                <small
                                  className={`text-[11px] leading-snug ${
                                    selected
                                      ? "text-white/80"
                                      : "text-[#1b3b32]/65"
                                  }`}
                                >
                                  {type.description}
                                </small>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {planCategory && (
                        <div className="bg-white rounded-2xl border border-[#1b3b32]/12 p-5 sm:p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-lg font-extrabold text-[#1b3b32]">
                                {planCategory.title}
                              </h3>
                              <p className="text-xs text-[#1b3b32]/70 mt-0.5">
                                {planCategory.description}
                              </p>
                            </div>
                            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#bdf548]/35 text-[#1b3b32]">
                              Precios referenciales
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {planCategory.plans.map((plan) => {
                              const selected = selectedPlanName === plan.name
                              return (
                                <button
                                  key={plan.name}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => setSelectedPlanName(plan.name)}
                                  className={`p-4 rounded-xl border text-left flex flex-col gap-2 transition-all cursor-pointer ${
                                    selected
                                      ? "bg-[#1b3b32] text-white border-[#1b3b32] shadow-md ring-2 ring-[#bdf548]"
                                      : "bg-[#f9f6f0] text-[#1b3b32] border-[#1b3b32]/15 hover:border-[#1b3b32]/40"
                                  }`}
                                >
                                  <span
                                    className={`text-[10px] font-bold uppercase tracking-wider ${
                                      selected
                                        ? "text-[#bdf548]"
                                        : "text-[#1b3b32]/60"
                                    }`}
                                  >
                                    {plan.audience}
                                  </span>
                                  <strong className="text-lg font-serif">
                                    {plan.name}
                                  </strong>
                                  <div className="text-xl font-extrabold">
                                    {formatAmount(plan.price)}
                                  </div>
                                  <p
                                    className={`text-xs ${
                                      selected
                                        ? "text-white/80"
                                        : "text-[#1b3b32]/70"
                                    }`}
                                  >
                                    {plan.pages} · {plan.sections} · Entrega en{" "}
                                    {plan.delivery}
                                  </p>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {error && (
                    <p
                      className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
                      role="alert"
                    >
                      {error}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={useRealCart && cartItems.length === 0}
                      onClick={handleContinueFromStep1}
                      className="px-6 py-3 rounded-xl bg-[#bdf548] hover:bg-[#b0eb38] text-[#1b3b32] font-extrabold text-sm shadow-sm transition-all cursor-pointer disabled:opacity-50"
                    >
                      Continuar a Detalles →
                    </button>
                  </div>
                </div>
              )}

              {/* ================================================================
                  PASO 2: DETALLES (step === 2)
                  ================================================================ */}
              {step === 2 && (
                <div className="space-y-6">
                  {!useRealCart && (
                    <div className="bg-white rounded-2xl border border-[#1b3b32]/12 p-5 sm:p-6 space-y-5">
                      <div>
                        <h3 className="text-base font-extrabold text-[#1b3b32]">
                          Alcance y preferencia visual del proyecto
                        </h3>
                        <p className="text-xs text-[#1b3b32]/70 mt-0.5">
                          Opcional: marca módulos complementarios o comparte tu
                          estilo de referencia.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {quoteModules.map((module) => {
                          const checked = selectedModules.includes(module.id)
                          return (
                            <label
                              key={module.id}
                              className={`p-3 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                                checked
                                  ? "bg-[#1b3b32]/5 border-[#1b3b32]"
                                  : "bg-[#f9f6f0]/60 border-[#1b3b32]/12 hover:bg-white"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleModule(module.id)}
                                className="mt-1 w-4 h-4 accent-[#1b3b32]"
                              />
                              <span className="flex-1 min-w-0">
                                <strong className="block text-xs font-bold text-[#1b3b32]">
                                  {module.name}
                                </strong>
                                <small className="block text-[11px] text-[#1b3b32]/65">
                                  {module.description}
                                </small>
                              </span>
                              <span className="text-[11px] font-bold text-[#1b3b32] shrink-0">
                                {module.price === null
                                  ? "A cotizar"
                                  : module.price === 0
                                    ? "Incluido"
                                    : formatAmount(module.price)}
                              </span>
                            </label>
                          )
                        })}
                      </div>

                      {supportsVisualTemplate && (
                        <div>
                          <p className="text-xs font-bold text-[#1b3b32] mb-2">
                            Referencia visual (opcional)
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {visualTemplates.map((template) => {
                              const active = visualTemplate === template.id
                              return (
                                <label
                                  key={template.id}
                                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                                    active
                                      ? "border-[#1b3b32] bg-[#1b3b32]/5 ring-1 ring-[#1b3b32]"
                                      : "border-[#1b3b32]/12 bg-white"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="plantilla-visual"
                                    value={template.id}
                                    checked={active}
                                    onChange={() =>
                                      setVisualTemplate(template.id)
                                    }
                                    className="sr-only"
                                  />
                                  <div className="flex gap-1 mb-1.5">
                                    {template.palette.map((color, idx) => (
                                      <span
                                        key={`${template.id}-${idx}`}
                                        className="w-5 h-2.5 rounded-xs border border-black/10"
                                        style={{ backgroundColor: color }}
                                      />
                                    ))}
                                  </div>
                                  <strong className="block text-xs text-[#1b3b32]">
                                    {template.name}
                                  </strong>
                                  <small className="block text-[10px] text-[#1b3b32]/65">
                                    {template.fontLabel}
                                  </small>
                                </label>
                              )
                            })}
                          </div>
                          {visualTemplate === "personalizada" && (
                            <div className="mt-3 flex flex-wrap gap-4 text-xs">
                              <label className="flex items-center gap-2 font-semibold">
                                Color primario
                                <input
                                  type="color"
                                  value={primaryColor}
                                  onChange={(event) =>
                                    setPrimaryColor(event.target.value)
                                  }
                                />
                              </label>
                              <label className="flex items-center gap-2 font-semibold">
                                Color acento
                                <input
                                  type="color"
                                  value={accentColor}
                                  onChange={(event) =>
                                    setAccentColor(event.target.value)
                                  }
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      )}

                      <details className="rounded-xl border border-[#1b3b32]/12 bg-[#f9f6f0]/70 p-3.5">
                        <summary className="text-xs font-bold text-[#1b3b32] cursor-pointer">
                          Detalles adicionales del proyecto (objetivos, plazo,
                          referencias)
                        </summary>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 text-xs">
                          <label className="space-y-1">
                            <span className="font-bold">
                              Objetivos principales
                            </span>
                            <textarea
                              rows={2}
                              maxLength={500}
                              value={projectGoals}
                              onChange={(event) =>
                                setProjectGoals(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                              placeholder="Vender en línea, captar clientes..."
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">Público objetivo</span>
                            <textarea
                              rows={2}
                              maxLength={300}
                              value={targetAudience}
                              onChange={(event) =>
                                setTargetAudience(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">
                              Servicios/productos a destacar
                            </span>
                            <input
                              maxLength={400}
                              value={promotedServices}
                              onChange={(event) =>
                                setPromotedServices(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">
                              Páginas o secciones requeridas
                            </span>
                            <input
                              maxLength={400}
                              value={requiredPages}
                              onChange={(event) =>
                                setRequiredPages(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">Integraciones</span>
                            <input
                              maxLength={400}
                              value={integrations}
                              onChange={(event) =>
                                setIntegrations(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">
                              Contenido disponible
                            </span>
                            <input
                              maxLength={400}
                              value={availableContent}
                              onChange={(event) =>
                                setAvailableContent(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">
                              Plazo deseado de entrega
                            </span>
                            <input
                              value={desiredDeadline}
                              onChange={(event) =>
                                setDesiredDeadline(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                              placeholder="Ej. 30 días"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold">
                              Presupuesto referencial
                            </span>
                            <input
                              value={maxBudget}
                              onChange={(event) =>
                                setMaxBudget(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                              placeholder="Ej. S/ 2,500"
                            />
                          </label>
                          <label className="sm:col-span-2 space-y-1">
                            <span className="font-bold">
                              Referencias u observaciones
                            </span>
                            <textarea
                              rows={2}
                              maxLength={600}
                              value={referenceSites || projectNotes}
                              onChange={(event) => {
                                setReferenceSites(event.target.value)
                                setProjectNotes(event.target.value)
                              }}
                              className="w-full p-2.5 rounded-lg border border-[#1b3b32]/15 bg-white"
                            />
                          </label>
                        </div>
                      </details>
                    </div>
                  )}

                  {/* Datos de contacto, facturación y verificación */}
                  <div className="bg-white rounded-2xl border border-[#1b3b32]/12 p-5 sm:p-6 space-y-5 shadow-xs">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#1b3b32]">
                        Datos del solicitante y comprobante
                      </h3>
                      <p className="text-xs text-[#1b3b32]/70 mt-0.5">
                        Usaremos estos datos para emitir tu comprobante y
                        enviarte la propuesta formal.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#1b3b32]">
                          Nombre *
                        </span>
                        <input
                          required
                          maxLength={120}
                          value={nombre}
                          onChange={(event) => setNombre(event.target.value)}
                          autoComplete="given-name"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#1b3b32]">
                          Apellido *
                        </span>
                        <input
                          required
                          maxLength={120}
                          value={apellido}
                          onChange={(event) => setApellido(event.target.value)}
                          autoComplete="family-name"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#1b3b32]">
                          Nombre de tu empresa *
                        </span>
                        <input
                          required
                          maxLength={255}
                          value={empresa}
                          onChange={(event) => setEmpresa(event.target.value)}
                          autoComplete="organization"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#1b3b32]">
                          Correo electrónico *
                        </span>
                        <input
                          required
                          type="email"
                          maxLength={255}
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          autoComplete="email"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#1b3b32]">País *</span>
                        <select
                          value={pais}
                          onChange={(event) => setPais(event.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                        >
                          {quoteCountries.map((country) => (
                            <option key={country.value} value={country.value}>
                              {country.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#1b3b32]">
                          WhatsApp *
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/15 bg-[#f9f6f0] font-bold flex items-center">
                            {pais.split("|")[1]}
                          </span>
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
                            className="flex-1 min-w-0 min-h-[42px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                          />
                        </div>
                      </label>
                    </div>

                    {/* Datos de facturación */}
                    <div className="p-4 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/12 space-y-3">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#1b3b32]">
                        Datos para el comprobante
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <label className="space-y-1">
                          <span className="font-bold">Comprobante</span>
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
                            className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#1b3b32]/20 bg-white"
                          >
                            <option value="boleta">Boleta</option>
                            <option value="factura">Factura</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="font-bold">Documento</span>
                          <select
                            value={documentType}
                            disabled={receiptType === "factura"}
                            onChange={(event) =>
                              setDocumentType(
                                event.target.value as "dni" | "ruc",
                              )
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#1b3b32]/20 bg-white disabled:opacity-60"
                          >
                            <option value="dni">DNI</option>
                            <option value="ruc">RUC</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="font-bold">
                            {documentType.toUpperCase()} *
                          </span>
                          <input
                            required
                            inputMode="numeric"
                            maxLength={documentType === "dni" ? 8 : 11}
                            value={documentNumber}
                            onChange={(event) =>
                              setDocumentNumber(
                                event.target.value.replace(/\D/g, ""),
                              )
                            }
                            placeholder={
                              documentType === "dni"
                                ? "8 dígitos"
                                : "11 dígitos"
                            }
                            className="w-full min-h-[40px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white"
                          />
                        </label>
                        {receiptType === "factura" && (
                          <label className="sm:col-span-3 space-y-1">
                            <span className="font-bold">Razón social *</span>
                            <input
                              required
                              maxLength={255}
                              value={billingCompany}
                              onChange={(event) =>
                                setBillingCompany(event.target.value)
                              }
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white"
                            />
                          </label>
                        )}
                        <label className="sm:col-span-3 space-y-1">
                          <span className="font-bold">
                            Dirección fiscal (opcional)
                          </span>
                          <input
                            maxLength={255}
                            value={billingAddress}
                            onChange={(event) =>
                              setBillingAddress(event.target.value)
                            }
                            className="w-full min-h-[40px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white"
                          />
                        </label>
                      </div>
                    </div>

                    <label className="block space-y-1.5 text-xs">
                      <span className="font-bold text-[#1b3b32]">
                        Comentarios sobre tu proyecto (opcional)
                      </span>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={mensaje}
                        onChange={(event) => setMensaje(event.target.value)}
                        className="w-full p-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                      />
                    </label>

                    {/* Cierre legal simplificado */}
                    <div className="p-4 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/12 space-y-2.5 text-xs text-[#1b3b32]/85">
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aceptaPoliticas}
                          onChange={(event) =>
                            setAceptaPoliticas(event.target.checked)
                          }
                          className="mt-0.5 w-4 h-4 accent-[#1b3b32]"
                        />
                        <span>
                          Acepto los{" "}
                          <button
                            type="button"
                            onClick={() => onOpenLegal("terms")}
                            className="font-bold text-[#1b3b32] underline cursor-pointer"
                          >
                            Términos de contratación
                          </button>
                          {privacyPublished ? (
                            <>
                              {" "}
                              y el{" "}
                              <button
                                type="button"
                                onClick={() => onOpenLegal("privacy")}
                                className="font-bold text-[#1b3b32] underline cursor-pointer"
                              >
                                Aviso de privacidad
                              </button>
                            </>
                          ) : null}{" "}
                          para gestionar mi solicitud y emisión de comprobante.
                          *
                        </span>
                      </label>
                      {isServiceCartRequest && (
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={recordatorioConsentido}
                            onChange={(event) => {
                              setRecordatorioConsentido(event.target.checked)
                              setRecordatorioConsentimientoTocado(true)
                            }}
                            className="mt-0.5 w-4 h-4 accent-[#1b3b32]"
                          />
                          <span>
                            Autorizo guardar temporalmente mi selección y recibir
                            un recordatorio si no termino esta solicitud
                            (opcional).
                          </span>
                        </label>
                      )}
                    </div>

                    <label className="sr-only" aria-hidden="true">
                      Deja este campo vacío
                      <input
                        tabIndex={-1}
                        autoComplete="off"
                        value={website}
                        onChange={(event) => setWebsite(event.target.value)}
                      />
                    </label>
                  </div>

                  {error && (
                    <p
                      className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
                      role="alert"
                    >
                      {error}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setError("")
                        setStep(1)
                      }}
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#1b3b32]/20 text-[#1b3b32] text-xs font-bold hover:bg-[#1b3b32]/5 cursor-pointer"
                    >
                      ← Volver
                    </button>
                    <button
                      type="button"
                      onClick={handleContinueFromStep2}
                      className="px-6 py-3 rounded-xl bg-[#bdf548] hover:bg-[#b0eb38] text-[#1b3b32] text-sm font-extrabold shadow-sm cursor-pointer"
                    >
                      Continuar a Pago →
                    </button>
                  </div>
                </div>
              )}

              {/* ================================================================
                  PASO 3: VISTA DE PAGO EN 2 COLUMNAS (50% / 50%) (step === 3)
                  ================================================================ */}
              {step === 3 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  {/* COLUMNA IZQUIERDA (50%): Control de Servicios y Resumen */}
                  <div className="space-y-5">
                    {/* Bloque Superior: Servicios */}
                    <div className="bg-white rounded-2xl border border-[#1b3b32]/15 shadow-sm overflow-hidden">
                      <div className="bg-[#1b3b32] text-white px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-sm font-extrabold tracking-wide uppercase">
                            Servicios
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-[#bdf548] text-[#1b3b32] text-[11px] font-extrabold">
                            {displayItemCount}{" "}
                            {displayItemCount === 1 ? "ítem" : "ítems"}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={
                            useRealCart
                              ? cartItems.length === 0
                              : chosenModules.length === 0
                          }
                          onClick={() => {
                            if (useRealCart) clearCart()
                            else setSelectedModules([])
                          }}
                          className="text-xs font-bold text-white/80 hover:text-[#bdf548] underline cursor-pointer disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
                        >
                          Vaciar
                        </button>
                      </div>

                      {useRealCart ? (
                        cartItems.length > 0 ? (
                          <div className="divide-y divide-[#1b3b32]/10 max-h-[340px] overflow-y-auto">
                            {cartItems.map((item) => {
                              const service = services.find(
                                (entry) => entry.nombre === item.nombre,
                              )
                              return (
                                <article
                                  key={item.slug}
                                  className="p-4 flex items-start gap-3.5 hover:bg-[#f9f6f0]/60 transition-colors"
                                >
                                  <img
                                    src={
                                      item.imagen ||
                                      (service
                                        ? serviceImage(service)
                                        : "/images/services/servicio-digital.jpg")
                                    }
                                    alt={item.nombre}
                                    onError={(event) => {
                                      event.currentTarget.src =
                                        "/images/services/servicio-digital.jpg"
                                    }}
                                    className="w-12 h-12 rounded-xl object-cover border border-[#1b3b32]/12 bg-[#f9f6f0] shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#1b3b32]/60 block truncate">
                                          {item.categoria ||
                                            service?.category?.nombre ||
                                            "Servicio digital"}
                                        </span>
                                        <h4 className="text-sm font-bold text-[#1b3b32] truncate">
                                          {item.nombre}
                                        </h4>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => removeFromCart(item.slug)}
                                        aria-label={`Quitar ${item.nombre}`}
                                        className="w-7 h-7 rounded-lg text-[#1b3b32]/50 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                      >
                                        <Icon name="x" size={14} />
                                      </button>
                                    </div>

                                    <div className="mt-2.5 flex items-center justify-between gap-3">
                                      <strong className="text-xs font-extrabold text-[#1b3b32]">
                                        {formatPrice(item.precio_desde)}
                                      </strong>

                                      <div
                                        className="inline-flex items-center border border-[#1b3b32]/15 rounded-lg bg-[#f9f6f0] overflow-hidden"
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
                                          className="w-7 h-7 flex items-center justify-center text-[#1b3b32] hover:bg-[#1b3b32]/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                        >
                                          <Icon name="minus" size={12} />
                                        </button>
                                        <span className="w-7 text-center text-xs font-bold text-[#1b3b32] select-none">
                                          {item.quantity}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Aumentar cantidad de ${item.nombre}`}
                                          onClick={() =>
                                            updateQuantity(
                                              item.slug,
                                              item.quantity + 1,
                                            )
                                          }
                                          className="w-7 h-7 flex items-center justify-center text-[#1b3b32] hover:bg-[#1b3b32]/10 cursor-pointer"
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
                          <div className="p-6 text-center space-y-2">
                            <p className="text-xs font-semibold text-[#1b3b32]/75">
                              No hay servicios en tu carrito. Agrega al menos un
                              servicio para continuar.
                            </p>
                          </div>
                        )
                      ) : (
                        <div className="divide-y divide-[#1b3b32]/10">
                          <div className="p-4 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/12 flex items-center justify-center text-lg shrink-0">
                                {selectedType.icon}
                              </span>
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#1b3b32]/60 block">
                                  {selectedType.service}
                                </span>
                                <strong className="text-sm font-bold text-[#1b3b32] block truncate">
                                  {selectedType.name}
                                  {selectedPlan
                                    ? ` · Plan ${selectedPlan.name}`
                                    : ""}
                                </strong>
                              </div>
                            </div>
                            <strong className="text-xs font-extrabold text-[#1b3b32] shrink-0">
                              {selectedPlan
                                ? formatAmount(selectedPlan.price)
                                : "A cotizar"}
                            </strong>
                          </div>

                          {chosenModules.map((mod) => (
                            <div
                              key={mod.id}
                              className="p-4 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#1b3b32]/60 block">
                                  Módulo adicional
                                </span>
                                <strong className="text-xs font-bold text-[#1b3b32] block truncate">
                                  {mod.name}
                                </strong>
                              </div>
                              <div className="flex items-center gap-2.5 shrink-0">
                                <strong className="text-xs font-bold text-[#1b3b32]">
                                  {mod.price === null
                                    ? "A cotizar"
                                    : mod.price === 0
                                      ? "Incluido"
                                      : formatAmount(mod.price)}
                                </strong>
                                <button
                                  type="button"
                                  onClick={() => toggleModule(mod.id)}
                                  aria-label={`Quitar ${mod.name}`}
                                  className="w-6 h-6 rounded text-[#1b3b32]/50 hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                >
                                  <Icon name="x" size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Bloque Inferior: Resumen del pedido */}
                    <div className="bg-white rounded-2xl border border-[#1b3b32]/15 shadow-sm p-5 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#1b3b32]">
                          Resumen del pedido
                        </h3>

                        {/* Interruptor sincronizado de moneda (S/ PEN | $ USD) */}
                        <div
                          className="inline-flex items-center p-0.5 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/15"
                          role="group"
                          aria-label="Selector de moneda"
                        >
                          <button
                            type="button"
                            aria-pressed={currency === "PEN"}
                            onClick={() => setCurrency("PEN")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                              currency === "PEN"
                                ? "bg-[#1b3b32] text-[#bdf548] shadow-xs"
                                : "text-[#1b3b32]/70 hover:text-[#1b3b32]"
                            }`}
                          >
                            S/ PEN
                          </button>
                          <button
                            type="button"
                            aria-pressed={currency === "USD"}
                            onClick={() => setCurrency("USD")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                              currency === "USD"
                                ? "bg-[#1b3b32] text-[#bdf548] shadow-xs"
                                : "text-[#1b3b32]/70 hover:text-[#1b3b32]"
                            }`}
                          >
                            $ USD
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between text-[#1b3b32]/80">
                          <span>Subtotal</span>
                          <strong className="text-[#1b3b32]">
                            {displayGrossSubtotalPen > 0
                              ? formatAmount(displayGrossSubtotalPen)
                              : "A cotizar"}
                          </strong>
                        </div>

                        {planDiscountPen > 0 && (
                          <div className="flex items-center justify-between text-emerald-700 font-semibold">
                            <span>Descuento aplicado</span>
                            <span>-{formatAmount(planDiscountPen)}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[#1b3b32]/80">
                          <span>Soporte incluido</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#bdf548]/35 text-[#1b3b32] text-[11px] font-bold">
                            Incluido
                          </span>
                        </div>

                        <div className="pt-3 border-t border-[#1b3b32]/15 flex items-baseline justify-between gap-3">
                          <span className="text-sm font-extrabold text-[#1b3b32]">
                            Precio Total
                          </span>
                          <div className="text-right">
                            <strong className="text-xl font-extrabold text-[#1b3b32]">
                              {displaySubtotalPen > 0
                                ? formatAmount(displaySubtotalPen)
                                : "A cotizar"}
                            </strong>
                            {displaySubtotalPen > 0 && displayHasUnpriced && (
                              <span className="block text-[10px] font-semibold text-[#1b3b32]/65">
                                + servicios por cotizar
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] leading-relaxed text-[#1b3b32]/65 bg-[#f9f6f0] p-3 rounded-xl border border-[#1b3b32]/10">
                        Importes referenciales en {currency} (sin IGV). No se
                        realizará ningún cobro automático sin tu aprobación de
                        la propuesta formal.
                      </p>
                    </div>
                  </div>

                  {/* COLUMNA DERECHA (50%): Detalles de Pago / Abono */}
                  <div className="bg-white rounded-2xl border border-[#1b3b32]/15 shadow-sm p-5 sm:p-6 space-y-5">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#1b3b32]">
                        Detalles de Pago / Abono
                      </h3>
                      <p className="text-xs text-[#1b3b32]/70 mt-0.5">
                        Elige cómo deseas coordinar o registrar tu solicitud.
                      </p>
                    </div>

                    {/* Selector de 3 Pestañas Reales */}
                    <div
                      role="tablist"
                      aria-label="Modalidades de pago"
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                    >
                      {(
                        [
                          {
                            id: "wallet" as const,
                            label: "Yape / Plin",
                            sub: "Billetera móvil",
                          },
                          {
                            id: "bank" as const,
                            label: "Transferencia",
                            sub: "BCP / Interbank",
                          },
                          {
                            id: "quote" as const,
                            label: "Cotización Formal",
                            sub: "Sin abono previo",
                          },
                        ] as const
                      ).map((tab) => {
                        const active = paymentTab === tab.id
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => selectPaymentTab(tab.id)}
                            className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? "bg-[#1b3b32] text-white border-[#1b3b32] shadow-sm ring-2 ring-[#bdf548]"
                                : "bg-[#f9f6f0] text-[#1b3b32] border-[#1b3b32]/15 hover:bg-[#1b3b32]/5"
                            }`}
                          >
                            <span className="block text-xs font-extrabold">
                              {tab.label}
                            </span>
                            <span
                              className={`block text-[10px] ${
                                active ? "text-[#bdf548]" : "text-[#1b3b32]/60"
                              }`}
                            >
                              {tab.sub}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Panel Dinámico según Pestaña */}
                    {paymentTab === "wallet" && (
                      <div className="space-y-4 p-4 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/12">
                        <div className="grid grid-cols-2 gap-2.5">
                          {(["yape", "plin"] as const).map((choice) => {
                            const selected = metodoPagoPreferido === choice
                            return (
                              <label
                                key={choice}
                                className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                                  selected
                                    ? "bg-white border-[#1b3b32] ring-2 ring-[#bdf548]"
                                    : "bg-white/70 border-[#1b3b32]/15 hover:bg-white"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="metodo-pago-preferido"
                                  value={choice}
                                  checked={selected}
                                  onChange={() =>
                                    setMetodoPagoPreferido(choice)
                                  }
                                  className="w-4 h-4 accent-[#1b3b32]"
                                />
                                <QuotePaymentIcon method={choice} />
                                <span className="min-w-0">
                                  <strong className="block text-xs font-extrabold text-[#1b3b32]">
                                    {choice === "yape" ? "Yape" : "Plin"}
                                  </strong>
                                  <small className="block text-[10px] text-[#1b3b32]/65">
                                    Pago inmediato
                                  </small>
                                </span>
                              </label>
                            )
                          })}
                        </div>

                        <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-xl bg-white border border-[#1b3b32]/12">
                          <img
                            src="/images/yape-qr.png"
                            alt={`Código QR de abono ${metodoPagoPreferido === "plin" ? "Plin" : "Yape"} de DigitalPyme`}
                            className="w-28 h-28 rounded-xl object-contain border border-[#1b3b32]/10 shrink-0"
                          />
                          <div className="space-y-1 text-xs text-center sm:text-left">
                            <span className="inline-block px-2 py-0.5 rounded bg-[#bdf548]/40 text-[#1b3b32] text-[10px] font-extrabold uppercase">
                              QR{" "}
                              {metodoPagoPreferido === "plin" ? "Plin" : "Yape"}
                            </span>
                            <p className="font-bold text-[#1b3b32]">
                              Titular: {ACCOUNT_HOLDER}
                            </p>
                            <p className="text-[11px] text-[#1b3b32]/75 leading-relaxed">
                              Escanea el código QR si deseas adelantar tu abono
                              referencial de{" "}
                              <strong className="text-[#1b3b32]">
                                {displaySubtotalPen > 0
                                  ? formatAmount(displaySubtotalPen)
                                  : "monto a cotizar"}
                              </strong>
                              .
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <label className="space-y-1">
                            <span className="font-bold text-[#1b3b32]">
                              Celular Yape / Plin
                            </span>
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
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#1b3b32]">
                              N° de operación (opcional)
                            </span>
                            <input
                              maxLength={30}
                              value={operationCode}
                              onChange={(event) =>
                                setOperationCode(event.target.value)
                              }
                              placeholder="Ej. 048291"
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {paymentTab === "bank" && (
                      <div className="space-y-3.5 p-4 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/12 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <QuotePaymentIcon method="bank_transfer" />
                            <div>
                              <strong className="block text-xs font-extrabold text-[#1b3b32]">
                                Transferencia Bancaria (BCP / Interbank)
                              </strong>
                              <span className="text-[11px] text-[#1b3b32]/70">
                                Moneda activa:{" "}
                                {currency === "USD"
                                  ? "Dólares (USD $)"
                                  : "Soles (PEN S/)"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-white border border-[#1b3b32]/12 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#1b3b32]/70">Titular</span>
                            <strong className="text-[#1b3b32]">
                              {ACCOUNT_HOLDER}
                            </strong>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1b3b32]/10">
                            <div>
                              <span className="block text-[10px] uppercase font-bold text-[#1b3b32]/60">
                                Cuenta BCP (
                                {currency === "USD"
                                  ? "Ref. Soles / CCI USD"
                                  : "Soles PEN"}
                                )
                              </span>
                              <strong className="font-mono text-xs text-[#1b3b32]">
                                {BANK_ACCOUNT_BCP}
                              </strong>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                copyToClipboard("cuenta", BANK_ACCOUNT_BCP)
                              }
                              className="px-2.5 py-1 rounded-md bg-[#f9f6f0] border border-[#1b3b32]/15 text-[11px] font-bold hover:bg-[#1b3b32] hover:text-white transition-colors cursor-pointer"
                            >
                              {copiedField === "cuenta" ? "Copiado" : "Copiar"}
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1b3b32]/10">
                            <div>
                              <span className="block text-[10px] uppercase font-bold text-[#1b3b32]/60">
                                CCI Interbancario (Interbank / otros bancos)
                              </span>
                              <strong className="font-mono text-xs text-[#1b3b32]">
                                {BANK_CCI}
                              </strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyToClipboard("cci", BANK_CCI)}
                              className="px-2.5 py-1 rounded-md bg-[#f9f6f0] border border-[#1b3b32]/15 text-[11px] font-bold hover:bg-[#1b3b32] hover:text-white transition-colors cursor-pointer"
                            >
                              {copiedField === "cci" ? "Copiado" : "Copiar"}
                            </button>
                          </div>

                          {currency === "USD" && (
                            <p className="text-[11px] text-[#1b3b32]/75 pt-2 border-t border-[#1b3b32]/10">
                              Tipo de cambio referencial: 1 USD = S/{" "}
                              {exchangeRate.toFixed(2)}. Para transferencias en
                              dólares desde Interbank u otro banco, utiliza el
                              CCI o confirma la cuenta USD en la cotización.
                            </p>
                          )}
                        </div>

                        <label className="block space-y-1">
                          <span className="font-bold text-[#1b3b32]">
                            N° de operación o referencia (opcional)
                          </span>
                          <input
                            maxLength={30}
                            value={operationCode}
                            onChange={(event) =>
                              setOperationCode(event.target.value)
                            }
                            placeholder="Ej. OP-984120"
                            className="w-full min-h-[40px] px-3 rounded-lg border border-[#1b3b32]/20 bg-white focus:outline-none focus:border-[#1b3b32]"
                          />
                        </label>
                      </div>
                    )}

                    {paymentTab === "quote" && (
                      <div className="space-y-3 p-4 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/12">
                        <div className="flex items-start gap-3">
                          <QuotePaymentIcon method="later" />
                          <div>
                            <h4 className="text-sm font-extrabold text-[#1b3b32]">
                              Definir tras Cotización Formal
                            </h4>
                            <p className="text-xs text-[#1b3b32]/75 mt-1 leading-relaxed">
                              Registra tu solicitud sin realizar ningún abono
                              previo. Revisaremos el alcance exacto y te
                              enviaremos la propuesta formal para que apruebes
                              antes de pagar.
                            </p>
                          </div>
                        </div>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-semibold text-[#1b3b32]/85 pt-1">
                          <li className="flex items-center gap-1.5">
                            <span className="text-[#1b3b32] font-black">✓</span>
                            Sin cobro ni compromiso previo
                          </li>
                          <li className="flex items-center gap-1.5">
                            <span className="text-[#1b3b32] font-black">✓</span>
                            Propuesta formal detallada
                          </li>
                        </ul>
                      </div>
                    )}

                    {/* Estado de Datos del Cliente (Paso 2) */}
                    {isStep2Ready ? (
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <strong className="block text-emerald-900 font-bold">
                            ✓ Datos del solicitante completos
                          </strong>
                          <span className="block text-emerald-800/80 truncate">
                            {nombre} {apellido} · {empresa} ({email})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setError("")
                            setStep(2)
                          }}
                          className="text-xs font-extrabold text-[#1b3b32] underline shrink-0 cursor-pointer"
                        >
                          Editar
                        </button>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-[#f9f6f0] border border-[#1b3b32]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <strong className="block text-[#1b3b32] font-bold">
                            Paso 2 requerido antes de confirmar
                          </strong>
                          <span className="text-[11px] text-[#1b3b32]/75">
                            Completa tus datos de contacto, comprobante
                            (DNI/RUC) y acepta los términos.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setError("")
                            setStep(2)
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#1b3b32] text-white text-xs font-bold shrink-0 hover:bg-[#0f1c17] cursor-pointer"
                        >
                          ← Volver
                        </button>
                      </div>
                    )}

                    {error && (
                      <p
                        className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
                        role="alert"
                      >
                        {error}
                      </p>
                    )}

                    {/* CTA Principal en Verde Voltio (#bdf548) con texto Verde Abeto (#1b3b32) */}
                    <div className="space-y-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={
                          estado === "enviando" ||
                          (useRealCart && cartItems.length === 0)
                        }
                        className="w-full py-3.5 px-5 rounded-xl bg-[#bdf548] hover:bg-[#b0eb38] text-[#1b3b32] font-extrabold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <span>
                          {estado === "enviando"
                            ? "Confirmando y generando comprobante..."
                            : paymentTab !== "quote" && displaySubtotalPen > 0
                              ? `Confirmar y generar comprobante · ${formatAmount(displaySubtotalPen)}`
                              : "Confirmar y generar comprobante"}
                        </span>
                        <LockIcon className="w-4 h-4 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setError("")
                          setStep(2)
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#1b3b32]/20 text-[#1b3b32] text-xs font-bold hover:bg-[#1b3b32]/5 transition-colors cursor-pointer"
                      >
                        ← Volver
                      </button>

                      <p className="text-[11px] text-center text-[#1b3b32]/65">
                        Al confirmar, registramos tu solicitud y generamos tu
                        comprobante electrónico referencial.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
