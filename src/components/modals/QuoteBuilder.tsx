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
  additionalDigitalServices,
  formatCurrency,
  pricingCategories,
  quoteCountries,
  quoteModules,
  quotePaymentOptions,
  quoteTypes,
  resolveServicePresentation,
  serviceSlug,
  visualTemplates,
  type QuotePaymentChoice,
} from "../../constants/siteData"
import { serviceImage } from "../../utils/serviceCartStorage"
import { useCart, type Currency } from "../../context/CartContext"
import type { PortalTab } from "./ClientPortal"
import { useScrollLock } from "../../hooks/useScrollLock"
import {
  getServiceCartToken,
  markServiceCartConverted,
} from "../../utils/serviceCartStorage"

type PaymentTab = "wallet" | "bank" | "quote"
type WizardStep = 1 | 2 | 3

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
      className="w-8 h-8 p-1.5 rounded-lg border border-[#DCE4EE] bg-[#F3F6FA] text-[#142B4A] shrink-0"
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
      className="w-16 h-16 p-1.5 rounded-lg bg-white border border-[#DCE4EE] shrink-0"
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
            fill="#142B4A"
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
  onOpenPortal,
}: {
  services: ApiService[]
  initialServices: string[]
  initialMessage: string
  privacyPublished: boolean
  onClose: () => void
  onOpenLegal: (kind: LegalKind) => void
  onOpenPortal?: (tab?: PortalTab) => void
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
    clearCartAfterConversion,
  } = useCart()

  const isServiceCartRequest =
    initialMessage === "Servicios seleccionados desde el carrito"

  const requestedPlan = initialMessage.match(
    /plan\s+(Profesional|Empresarial|Corporativo)/i,
  )?.[1]

  const isSeasonalPromo = /Campaña Navideña|20%\s*OFF/i.test(initialMessage)

  const useRealCart =
    isServiceCartRequest ||
    (cartItems.length > 0 && !requestedPlan && initialServices.length === 0)

  const requestedServices = useMemo(
    () => [
      ...new Set(
        useRealCart
          ? cartItems.map((item) => item.nombre)
          : initialServices,
      ),
    ],
    [useRealCart, cartItems, initialServices],
  )

  // Servicios directos del catálogo (multi-servicio o servicios sin tabla de planes como Branding/Marketing/Mantenimiento)
  const directCatalogServices = useMemo(() => {
    if (useRealCart || requestedPlan || isSeasonalPromo) return []
    if (requestedServices.length === 0) return []
    const hasNonPlanService = requestedServices.some(
      (name) => !/p[aá]ginas?\s*web|tiendas?\s*en\s*l[ií]nea/i.test(name),
    )
    if (requestedServices.length > 1 || hasNonPlanService) {
      return requestedServices
        .map((name) => services.find((s) => s.nombre === name))
        .filter((s): s is ApiService => Boolean(s))
    }
    return []
  }, [
    useRealCart,
    requestedPlan,
    isSeasonalPromo,
    requestedServices,
    services,
  ])

  const useDirectCatalogFlow = directCatalogServices.length > 0

  const supportsVisualTemplate = useRealCart
    ? requestedServices.some((name) =>
        /web|tienda|landing|cat[aá]logo/i.test(name),
      )
    : true

  const isOrientationFlow = /^Orientaci[oó]n/i.test(initialMessage.trim())

  const initialType =
    /landing/i.test(initialMessage) || isSeasonalPromo
      ? "landing"
      : requestedServices.some((name) => /tienda/i.test(name)) ||
          /vender productos|tienda/i.test(initialMessage)
        ? "store"
        : "website"

  const [typeId, setTypeId] = useState(initialType)
  const [selectedPlanName, setSelectedPlanName] = useState(
    requestedPlan ?? "Profesional",
  )
  const [selectedModules, setSelectedModules] = useState<string[]>(() => {
    const matched = additionalDigitalServices
      .filter((mod) =>
        initialMessage
          .toLocaleLowerCase("es")
          .includes(mod.title.toLocaleLowerCase("es")),
      )
      .map((mod) => mod.id)
    if (matched.length === 0 && /pasarela de pago/i.test(initialMessage)) {
      matched.push("payment")
    }
    return [...new Set(matched)]
  })
  const [visualTemplate, setVisualTemplate] =
    useState<VisualTemplateId>("sin-preferencia")
  const [primaryColor, setPrimaryColor] = useState("#142B4A")
  const [accentColor, setAccentColor] = useState("#0F9D8E")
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

  // 3 pasos limpios: 1 = Alcance, 2 = Tus datos, 3 = Resumen
  const [step, setStep] = useState<WizardStep>(1)

  const [nombre, setNombre] = useState("")
  const [apellido, setApellido] = useState("")
  const [empresa, setEmpresa] = useState("")
  const [email, setEmail] = useState("")
  const [telefono, setTelefono] = useState("")
  const [pais, setPais] = useState("Perú|+51")
  const [mensaje, setMensaje] = useState("")

  const [paymentTab, setPaymentTab] = useState<PaymentTab>("quote")
  const [metodoPagoPreferido, setMetodoPagoPreferido] =
    useState<QuotePaymentChoice>("undecided")
  const [paymentPhone, setPaymentPhone] = useState("")
  const [operationCode, setOperationCode] = useState("")
  const [copiedField, setCopiedField] = useState<string>("")

  // Datos de comprobante (Boleta opcional; Factura exige RUC 11 dígitos + Razón social)
  const [billingDetailsOpen, setBillingDetailsOpen] = useState(false)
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

  const selectedType =
    quoteTypes.find((type) => type.id === typeId) ?? quoteTypes[0]
  const planCategory = pricingCategories.find(
    (category) => category.title === selectedType.pricingCategory,
  )
  const selectedPlan =
    useRealCart || useDirectCatalogFlow
      ? null
      : (planCategory?.plans.find((plan) => plan.name === selectedPlanName) ??
        planCategory?.plans[1] ??
        null)
  const chosenModules = useRealCart
    ? []
    : quoteModules.filter((module) => selectedModules.includes(module.id))

  const directCatalogTotalPen = directCatalogServices.reduce((sum, service) => {
    const resolved = resolveServicePresentation(service)
    return sum + (resolved.effectivePricePen ?? 0)
  }, 0)

  const directCatalogHasUnpriced = directCatalogServices.some(
    (service) => resolveServicePresentation(service).effectivePricePen === null,
  )

  const seasonalPromoDiscountPen =
    isSeasonalPromo && selectedPlan ? Math.round(selectedPlan.price * 0.2) : 0

  const modulesTotalPen = chosenModules.reduce(
    (total, module) => total + (module.price ?? 0),
    0,
  )

  const estimatedTotal = useDirectCatalogFlow
    ? directCatalogTotalPen + modulesTotalPen
    : (selectedPlan?.price ?? 0) - seasonalPromoDiscountPen + modulesTotalPen

  const planDiscountPen = useDirectCatalogFlow
    ? 0
    : seasonalPromoDiscountPen > 0
      ? seasonalPromoDiscountPen
      : selectedPlan && selectedPlan.regularPrice > selectedPlan.price
        ? selectedPlan.regularPrice - selectedPlan.price
        : 0

  const hasUnpricedModules = chosenModules.some(
    (module) => module.price === null,
  )
  const hasPublishedPrice = useDirectCatalogFlow
    ? directCatalogTotalPen > 0 ||
      chosenModules.some((module) => module.price !== null)
    : selectedPlan !== null ||
      chosenModules.some((module) => module.price !== null)

  const displaySubtotalPen = useRealCart ? subtotal : estimatedTotal
  const displayGrossSubtotalPen = useRealCart
    ? subtotal
    : estimatedTotal + planDiscountPen
  const displayHasUnpriced = useRealCart
    ? hasQuotationOnlyItems
    : useDirectCatalogFlow
      ? directCatalogHasUnpriced || hasUnpricedModules || !hasPublishedPrice
      : hasUnpricedModules || !hasPublishedPrice

  const displayItemCount = useRealCart
    ? totalItems
    : (useDirectCatalogFlow ? directCatalogServices.length : 1) +
      chosenModules.length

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
    const trimmedDoc = documentNumber.trim()
    if (receiptType === "factura") {
      if (!/^\d{11}$/.test(trimmedDoc)) {
        return "Para solicitar Factura, ingresa un RUC válido de 11 dígitos."
      }
      if (!billingCompany.trim()) {
        return "Para solicitar Factura, ingresa la Razón social."
      }
    } else if (trimmedDoc.length > 0) {
      const expectedDocLength = documentType === "dni" ? 8 : 11
      if (trimmedDoc.length !== expectedDocLength) {
        return `Si ingresas ${documentType.toUpperCase()}, debe tener ${expectedDocLength} dígitos.`
      }
    }
    if (!aceptaPoliticas) {
      return "Debes aceptar los términos y la política de privacidad para continuar."
    }
    return null
  }

  const validateRegistration = (): boolean => {
    const validationError = getRegistrationError()
    if (validationError) {
      if (receiptType === "factura") {
        setBillingDetailsOpen(true)
      }
      setError(validationError)
      return false
    }
    return true
  }

  const isRegistrationComplete = getRegistrationError() === null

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

    const lines: ReceiptLineItem[] = useDirectCatalogFlow
      ? directCatalogServices.map((service) => {
          const resolved = resolveServicePresentation(service)
          return {
            id: resolved.slug,
            nombre: service.nombre,
            categoria: resolved.categoryLabel,
            quantity: 1,
            unitPricePen: resolved.effectivePricePen,
          }
        })
      : [
          {
            id: selectedType.id,
            nombre: selectedPlan
              ? `${selectedType.name} — Plan ${selectedPlan.name}${
                  isSeasonalPromo ? " (Campaña Navideña 20% OFF)" : ""
                }`
              : selectedType.name,
            categoria: selectedType.service,
            quantity: 1,
            unitPricePen: selectedPlan
              ? seasonalPromoDiscountPen > 0
                ? selectedPlan.price
                : planDiscountPen > 0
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
      setError("Agrega al menos un servicio antes de continuar a Tus datos.")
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
      if (receiptType === "factura") {
        setBillingDetailsOpen(true)
      }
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

      const billingSummary = documentNumber.trim()
        ? `${receiptType === "factura" ? "Factura" : "Boleta"} (${documentType.toUpperCase()} ${documentNumber.trim()}${
            billingCompany.trim() ? ` · Razón social: ${billingCompany.trim()}` : ""
          })`
        : `${receiptType === "factura" ? "Factura" : "Boleta"} (Documento por definir al confirmar propuesta)`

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
        `Factura y comprobante: ${billingSummary}`,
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
        clearCartAfterConversion()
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
        documentNumber: documentNumber.trim() || "Opcional",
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
      setEstado("ok")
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

  const progressSteps: readonly { stepNumber: WizardStep; label: string }[] = [
    { stepNumber: 1, label: "Alcance" },
    { stepNumber: 2, label: "Tus datos" },
    { stepNumber: 3, label: "Resumen" },
  ]

  const isConfirmed = estado === "ok" && confirmedReceipt !== null

  return (
    <div
      className="fixed inset-0 z-[120] overflow-y-auto bg-[#142B4A]/75 backdrop-blur-xs p-3 sm:p-6 flex items-start sm:items-center justify-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose()
      }}
    >
      <section
        className="relative w-full max-w-[1040px] rounded-2xl bg-[#F3F6FA] text-[#253247] shadow-2xl border border-[#DCE4EE] overflow-hidden my-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-title"
      >
        {/* Cabecera limpia del modal */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-7 pt-5 pb-4 border-b border-[#DCE4EE] bg-white">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#0F9D8E]">
              <span className="w-2 h-2 rounded-full bg-[#0F9D8E]" />
              {isConfirmed
                ? "Solicitud registrada"
                : "Cotizador DigitalPyme"}
            </span>
            <h2
              id="quote-title"
              className="mt-1 text-2xl sm:text-3xl font-serif font-normal text-[#142B4A] tracking-tight leading-tight"
            >
              {isConfirmed
                ? "Resumen y Comprobante de Solicitud"
                : useRealCart
                  ? "Finaliza tu solicitud"
                  : "Configura tu proyecto"}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F3F6FA] border border-[#DCE4EE] text-[11px] font-bold text-[#142B4A]">
              <LockIcon className="w-3.5 h-3.5 text-[#0F9D8E]" />
              Solicitud segura
            </span>
            <button
              type="button"
              className="w-9 h-9 rounded-full bg-white border border-[#DCE4EE] text-[#142B4A] hover:bg-[#142B4A] hover:text-white transition-colors flex items-center justify-center cursor-pointer"
              aria-label="Cerrar cotizador"
              onClick={handleClose}
            >
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>

        {/* Barra de 3 pasos limpios (oculta cuando ya está confirmado) */}
        {!isConfirmed && (
          <nav
            aria-label="Progreso de solicitud"
            className="px-5 sm:px-7 py-3 bg-white border-b border-[#DCE4EE]"
          >
            <ol className="grid grid-cols-3 gap-2 sm:gap-4">
              {progressSteps.map((item) => {
                const isComplete = item.stepNumber < step
                const isActive = step === item.stepNumber
                const isClickable = item.stepNumber < step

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
                      className={`w-full flex items-center justify-center sm:justify-start gap-2 pb-2 border-b-2 transition-all text-left ${
                        isActive
                          ? "border-[#0F9D8E] text-[#142B4A]"
                          : isComplete
                            ? "border-[#0F9D8E]/50 text-[#0F9D8E]"
                            : "border-[#DCE4EE] text-[#526175]"
                      } ${isClickable ? "cursor-pointer" : "cursor-default"}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${
                          isActive
                            ? "bg-[#142B4A] text-white"
                            : isComplete
                              ? "bg-[#0F9D8E] text-white"
                              : "bg-[#F3F6FA] border border-[#DCE4EE] text-[#526175]"
                        }`}
                      >
                        {isComplete ? "✓" : item.stepNumber}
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
        )}

        {/* Cuerpo sin barras inferiores fijas en móvil */}
        <div className="p-4 sm:p-7">
          {isConfirmed && confirmedReceipt ? (
            <div
              id="quote-receipt-printable"
              className="quote-receipt-printable max-w-4xl mx-auto bg-white rounded-2xl border border-[#DCE4EE] shadow-md overflow-hidden"
              aria-label="Comprobante electrónico de solicitud"
            >
              <div className="bg-[#142B4A] text-white px-5 sm:px-7 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-[#0F9D8E]">
                <div className="flex items-start sm:items-center gap-3.5">
                  <span
                    className="w-10 h-10 rounded-full bg-[#0F9D8E] text-white flex items-center justify-center font-black text-lg shrink-0"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                      Solicitud registrada correctamente
                    </h3>
                    <p className="text-xs text-[#DCE4EE] mt-0.5">
                      {confirmedReceipt.paymentTab === "quote"
                        ? "Cotización formal registrada · Sin cobro previo"
                        : "Comprobante de solicitud registrado · Validación en curso"}
                      {!confirmedReceipt.emailSent &&
                        " · El aviso por correo no pudo enviarse"}
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/20 text-[#5EEAD4] font-mono text-xs font-bold tracking-wider">
                    ID: {confirmedReceipt.orderId}
                  </span>
                  <strong className="text-xl sm:text-2xl font-extrabold text-[#5EEAD4] tabular-nums">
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-5 sm:px-7 py-6 bg-[#F3F6FA] border-b border-[#DCE4EE]">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#526175]">
                    Solicitado por
                  </span>
                  <p className="text-sm font-extrabold text-[#142B4A]">
                    {confirmedReceipt.customerName}
                  </p>
                  <p className="text-xs font-semibold text-[#253247]">
                    {confirmedReceipt.billingCompany ||
                      confirmedReceipt.companyName}
                    {" · "}
                    {confirmedReceipt.documentType.toUpperCase()}:{" "}
                    {confirmedReceipt.documentNumber}
                  </p>
                  <p className="text-xs text-[#253247]">
                    Correo: <span className="font-medium">{confirmedReceipt.email}</span>
                  </p>
                  <p className="text-xs text-[#253247]">
                    WhatsApp:{" "}
                    <span className="font-medium">{confirmedReceipt.whatsapp}</span>
                  </p>
                  {confirmedReceipt.billingAddress && (
                    <p className="text-xs text-[#526175]">
                      Dirección: {confirmedReceipt.billingAddress}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 md:text-right">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#526175]">
                    Detalles del Documento
                  </span>
                  <p className="text-xs text-[#253247]">
                    N° de Orden:{" "}
                    <strong className="font-mono text-[#142B4A]">
                      {confirmedReceipt.orderId}
                    </strong>
                  </p>
                  <p className="text-xs text-[#253247]">
                    Fecha de emisión:{" "}
                    <strong className="text-[#142B4A]">
                      {confirmedReceipt.issuedAt}
                    </strong>
                  </p>
                  <p className="text-xs text-[#253247]">
                    Modalidad elegida:{" "}
                    <strong className="text-[#142B4A]">
                      {confirmedReceipt.paymentLabel}
                    </strong>
                  </p>
                  <p className="text-xs text-[#253247]">
                    Comprobante:{" "}
                    <strong className="text-[#142B4A] capitalize">
                      {confirmedReceipt.receiptType} ({confirmedReceipt.currency})
                    </strong>
                  </p>
                </div>
              </div>

              <div className="px-5 sm:px-7 py-5">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE4EE] text-[10px] font-extrabold uppercase tracking-wider text-[#526175]">
                        <th className="py-2.5 pr-3">Servicio</th>
                        <th className="py-2.5 px-3 text-center">Cant.</th>
                        <th className="py-2.5 px-3 text-right">Precio Unit.</th>
                        <th className="py-2.5 pl-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE4EE] text-xs">
                      {confirmedReceipt.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 pr-3">
                            <p className="font-bold text-[#142B4A]">
                              {item.nombre}
                            </p>
                            <span className="text-[11px] text-[#526175]">
                              {item.categoria}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center font-semibold text-[#142B4A]">
                            {item.quantity}
                          </td>
                          <td className="py-3 px-3 text-right text-[#253247] whitespace-nowrap">
                            {item.unitPricePen != null
                              ? formatAmount(
                                  item.unitPricePen,
                                  confirmedReceipt.currency,
                                )
                              : "A cotizar"}
                          </td>
                          <td className="py-3 pl-3 text-right font-bold text-[#142B4A] whitespace-nowrap">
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

                <div className="mt-4 pt-4 border-t border-[#DCE4EE] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <label className="quote-receipt-no-print inline-flex items-center gap-2 text-xs font-semibold text-[#253247] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeIgv}
                      onChange={(event) => setIncludeIgv(event.target.checked)}
                      className="w-4 h-4 accent-[#0F9D8E] rounded"
                    />
                    Incluir desglose de IGV (18%)
                  </label>

                  <div className="w-full sm:w-72 space-y-1.5 text-xs ml-auto">
                    <div className="flex justify-between text-[#253247]">
                      <span>Subtotal</span>
                      <strong className="text-[#142B4A]">
                        {confirmedReceipt.grossSubtotalPen > 0
                          ? formatAmount(
                              confirmedReceipt.grossSubtotalPen,
                              confirmedReceipt.currency,
                            )
                          : "A cotizar"}
                      </strong>
                    </div>
                    {confirmedReceipt.discountPen > 0 && (
                      <div className="flex justify-between text-[#0F9D8E] font-semibold">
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
                      <div className="flex justify-between text-[#253247]">
                        <span>IGV (18%)</span>
                        <strong className="text-[#142B4A]">
                          {confirmedReceipt.subtotalPen > 0
                            ? formatAmount(
                                confirmedReceipt.subtotalPen * 0.18,
                                confirmedReceipt.currency,
                              )
                            : "Por calcular"}
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-[#DCE4EE] text-sm font-extrabold text-[#142B4A]">
                      <span>Total ({confirmedReceipt.currency})</span>
                      <span className="text-base text-[#142B4A] tabular-nums">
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

              <div className="quote-receipt-no-print px-5 sm:px-7 py-4 bg-white border-t border-[#DCE4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#526175] block">
                    Respaldo documental por correo
                  </span>
                  <p className="text-xs text-[#253247] truncate">
                    Correo registrado:{" "}
                    <strong className="text-[#142B4A]">
                      {confirmedReceipt.email}
                    </strong>
                  </p>
                  {confirmedReceipt.emailSent ? (
                    <p
                      className="text-[11px] font-bold text-[#0F9D8E]"
                      role="status"
                    >
                      ✓ El servidor Laravel registró el envío automático del aviso a este correo.
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#526175]" role="status">
                      El envío automático depende del servidor de correo configurado en Laravel. Puedes abrir tu app de correo o guardar el comprobante en PDF.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={buildEmailCopyUrl(confirmedReceipt)}
                    className="px-4 py-2.5 rounded-xl bg-[#F3F6FA] hover:bg-[#E6F7F5] text-[#142B4A] border border-[#DCE4EE] text-xs font-extrabold transition-colors flex items-center gap-2"
                  >
                    <Icon name="send" size={14} />
                    Abrir en app de correo
                  </a>
                </div>
              </div>

              <div className="px-5 sm:px-7 py-4 bg-white border-t border-[#DCE4EE]">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#0F9D8E] block mb-2">
                  Condiciones comerciales TI (B2B / PYME)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px] text-[#253247]">
                  <div className="p-2.5 rounded-lg bg-[#F3F6FA] border border-[#DCE4EE]">
                    <strong className="block text-[#142B4A]">Validez</strong>
                    <span>15 días calendario desde emisión</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F3F6FA] border border-[#DCE4EE]">
                    <strong className="block text-[#142B4A]">Esquema de pago</strong>
                    <span>50% inicio / 50% entrega o por hitos</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F3F6FA] border border-[#DCE4EE]">
                    <strong className="block text-[#142B4A]">Soporte incluido</strong>
                    <span>Inducción de uso y garantía según propuesta</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F3F6FA] border border-[#DCE4EE]">
                    <strong className="block text-[#142B4A]">Seguimiento</strong>
                    <span>Cotizaciones, avances y comprobantes en Portal cliente</span>
                  </div>
                </div>
              </div>

              <div className="px-5 sm:px-7 py-5 bg-[#F3F6FA] border-t border-[#DCE4EE] flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex items-center gap-3.5">
                  <ValidationQrSvg orderId={confirmedReceipt.orderId} />
                  <div className="space-y-1 text-xs">
                    <span className="inline-block px-2 py-0.5 rounded bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E] text-[10px] font-extrabold uppercase tracking-wider">
                      Validar comprobante
                    </span>
                    <p className="font-bold text-[#142B4A]">
                      {confirmedReceipt.paymentLabel}
                    </p>
                    <p className="text-[11px] text-[#526175]">
                      {confirmedReceipt.paymentReference
                        ? confirmedReceipt.paymentReference
                        : `Orden ${confirmedReceipt.orderId} · Documento referencial DigitalPyme`}
                    </p>
                  </div>
                </div>

                <div className="quote-receipt-no-print flex flex-wrap items-center gap-2.5 md:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenPortal) {
                        onOpenPortal("cotizaciones")
                        return
                      }
                      window.location.assign("/?portal=cotizaciones")
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#0F9D8E] hover:bg-[#0c8578] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <Icon name="user" size={15} />
                    Ir al Portal cliente
                  </button>
                  <button
                    type="button"
                    onClick={printReceipt}
                    className="px-4 py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#1c3a63] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <Icon name="file" size={15} />
                    Imprimir / PDF
                  </button>
                  <a
                    href={buildWhatsappShareUrl(confirmedReceipt)}
                    target="_blank"
                    rel="noreferrer"
                    className="dp-cta-btn text-xs"
                  >
                    <Icon name="whatsapp" size={15} />
                    Compartir por WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#F3F6FA] text-[#142B4A] border border-[#DCE4EE] text-xs font-bold transition-colors cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={(event) => void enviar(event)} noValidate>
              {/* ================================================================
                  PASO 1: ALCANCE (step === 1)
                  ================================================================ */}
              {step === 1 && (
                <div className="space-y-5">
                  {isOrientationFlow && (
                    <div
                      className="p-4 rounded-2xl bg-[#E6F7F5] border border-[#99E2D8] flex items-start gap-3 text-xs text-[#142B4A]"
                      role="note"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#0F9D8E] text-white flex items-center justify-center shrink-0">
                        <Icon name="spark" size={15} />
                      </span>
                      <div className="space-y-0.5">
                        <strong className="block font-extrabold">
                          Modo orientación guiada
                        </strong>
                        <p className="m-0 text-[#253247] leading-relaxed">
                          {initialMessage}
                        </p>
                      </div>
                    </div>
                  )}
                  {useRealCart ? (
                    <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-extrabold text-[#142B4A]">
                            Servicios en tu alcance
                          </h3>
                          <p className="text-xs text-[#253247] mt-0.5">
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
                        <p className="text-sm text-[#526175] py-6 text-center bg-[#F3F6FA] rounded-xl border border-dashed border-[#DCE4EE]">
                          Tu carrito está vacío. Agrega servicios desde el
                          catálogo para continuar.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#DCE4EE]">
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
                                  className="w-12 h-12 rounded-xl object-cover border border-[#DCE4EE] shrink-0"
                                />
                                <div className="min-w-0">
                                  {item.categoria && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] block truncate">
                                      {item.categoria}
                                    </span>
                                  )}
                                  <p className="text-sm font-bold text-[#142B4A] truncate">
                                    {item.nombre}
                                  </p>
                                  <p className="text-xs text-[#526175]">
                                    {formatPrice(item.precio_desde)}
                                    {item.duracion ? ` · ${item.duracion}` : ""}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="flex items-center border border-[#DCE4EE] rounded-lg bg-[#F3F6FA]">
                                  <button
                                    type="button"
                                    disabled={item.quantity <= 1}
                                    onClick={() =>
                                      updateQuantity(
                                        item.slug,
                                        item.quantity - 1,
                                      )
                                    }
                                    className="w-7 h-7 flex items-center justify-center disabled:opacity-40 cursor-pointer text-[#142B4A]"
                                    aria-label={`Disminuir cantidad de ${item.nombre}`}
                                  >
                                    <Icon name="minus" size={12} />
                                  </button>
                                  <span className="w-7 text-center text-xs font-bold text-[#142B4A]">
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
                                    className="w-7 h-7 flex items-center justify-center cursor-pointer text-[#142B4A]"
                                    aria-label={`Aumentar cantidad de ${item.nombre}`}
                                  >
                                    <Icon name="plus" size={12} />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeFromCart(item.slug)}
                                  className="w-7 h-7 rounded-lg text-[#526175] hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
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
                  ) : useDirectCatalogFlow ? (
                    <div className="space-y-5">
                      <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4">
                        <div>
                          <h3 className="text-lg font-extrabold text-[#142B4A]">
                            Servicios seleccionados para cotizar
                          </h3>
                          <p className="text-xs text-[#253247] mt-0.5">
                            Revisa los servicios del catálogo incluidos y suma
                            módulos complementarios si los necesitas.
                          </p>
                        </div>

                        <div className="divide-y divide-[#DCE4EE]">
                          {directCatalogServices.map((service) => {
                            const resolved = resolveServicePresentation(service)
                            return (
                              <div
                                key={resolved.slug}
                                className="py-3 flex items-center justify-between gap-4"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={serviceImage(service)}
                                    alt={service.nombre}
                                    className="w-12 h-12 rounded-xl object-cover border border-[#DCE4EE] shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] block">
                                      {resolved.categoryLabel} ·{" "}
                                      {resolved.deliveryLabel}
                                    </span>
                                    <p className="text-sm font-bold text-[#142B4A] m-0 truncate">
                                      {service.nombre}
                                    </p>
                                  </div>
                                </div>
                                <strong className="text-xs sm:text-sm font-extrabold text-[#142B4A] shrink-0 tabular-nums">
                                  {formatPrice(resolved.effectivePricePen)}
                                  {resolved.isMonthly &&
                                  resolved.effectivePricePen
                                    ? " / mes"
                                    : ""}
                                </strong>
                              </div>
                            )
                          })}
                        </div>
                      </div>

                      {/* Módulos complementarios en flujo directo */}
                      <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4">
                        <div>
                          <h3 className="text-base font-extrabold text-[#142B4A]">
                            Módulos complementarios (opcional)
                          </h3>
                          <p className="text-xs text-[#253247] mt-0.5">
                            Marca funcionalidades adicionales para incluirlas en tu
                            estimado.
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
                                    ? "bg-[#E6F7F5]/60 border-[#0F9D8E]"
                                    : "bg-[#F3F6FA]/70 border-[#DCE4EE] hover:bg-white"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleModule(module.id)}
                                  className="mt-1 w-4 h-4 accent-[#0F9D8E]"
                                />
                                <span className="flex-1 min-w-0">
                                  <strong className="block text-xs font-bold text-[#142B4A]">
                                    {module.name}
                                  </strong>
                                  <small className="block text-[11px] text-[#526175]">
                                    {module.description}
                                  </small>
                                </span>
                                <span className="text-[11px] font-bold text-[#0F9D8E] shrink-0">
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
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {isSeasonalPromo && (
                        <div className="p-3.5 rounded-xl bg-[#142B4A] text-white flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 font-bold">
                            <span className="px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#142B4A] font-extrabold">
                              20% OFF
                            </span>
                            Campaña Navideña aplicada a los planes publicados
                          </span>
                          <span className="text-[#5EEAD4] font-semibold">
                            Descuento reflejado en tu resumen
                          </span>
                        </div>
                      )}
                      <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4">
                        <div>
                          <h3 className="text-lg font-extrabold text-[#142B4A]">
                            1. Elige el tipo de proyecto
                          </h3>
                          <p className="text-xs text-[#253247] mt-0.5">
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
                                  setSelectedPlanName("Profesional")
                                }}
                                className={`p-4 rounded-xl border text-center flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                                  selected
                                    ? "bg-[#142B4A] text-white border-[#142B4A] ring-2 ring-[#0F9D8E]"
                                    : "bg-[#F3F6FA] text-[#142B4A] border-[#DCE4EE] hover:border-[#0F9D8E]"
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
                                      ? "text-[#DCE4EE]"
                                      : "text-[#526175]"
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
                        <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-lg font-extrabold text-[#142B4A]">
                                {planCategory.title}
                              </h3>
                              <p className="text-xs text-[#253247] mt-0.5">
                                {planCategory.description}
                              </p>
                            </div>
                            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E]">
                              Precios referenciales ({currency})
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {planCategory.plans.map((plan) => {
                              const selected = selectedPlanName === plan.name
                              const displayPlanPrice = isSeasonalPromo
                                ? plan.price - Math.round(plan.price * 0.2)
                                : plan.price
                              return (
                                <button
                                  key={plan.name}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() => setSelectedPlanName(plan.name)}
                                  className={`p-4 rounded-xl border text-left flex flex-col gap-2 transition-all cursor-pointer ${
                                    selected
                                      ? "bg-[#142B4A] text-white border-[#142B4A] ring-2 ring-[#0F9D8E]"
                                      : "bg-[#F3F6FA] text-[#142B4A] border-[#DCE4EE] hover:border-[#0F9D8E]"
                                  }`}
                                >
                                  <span
                                    className={`text-[10px] font-bold uppercase tracking-wider ${
                                      selected
                                        ? "text-[#5EEAD4]"
                                        : "text-[#0F9D8E]"
                                    }`}
                                  >
                                    {plan.audience}
                                  </span>
                                  <strong className="text-lg font-serif font-normal">
                                    {plan.name}
                                  </strong>
                                  <div className="flex items-baseline gap-2">
                                    <span className="text-xl font-extrabold tabular-nums">
                                      {formatAmount(displayPlanPrice)}
                                    </span>
                                    {isSeasonalPromo && (
                                      <del
                                        className={`text-xs tabular-nums ${
                                          selected
                                            ? "text-[#94A3B8]"
                                            : "text-[#526175]"
                                        }`}
                                      >
                                        {formatAmount(plan.price)}
                                      </del>
                                    )}
                                  </div>
                                  <p
                                    className={`text-xs ${
                                      selected
                                        ? "text-[#DCE4EE]"
                                        : "text-[#253247]"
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

                      {/* Módulos complementarios en el Paso 1 (Alcance) */}
                      <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-4">
                        <div>
                          <h3 className="text-base font-extrabold text-[#142B4A]">
                            Módulos complementarios (opcional)
                          </h3>
                          <p className="text-xs text-[#253247] mt-0.5">
                            Marca funcionalidades adicionales para incluirlas en tu
                            estimado.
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
                                    ? "bg-[#E6F7F5]/60 border-[#0F9D8E]"
                                    : "bg-[#F3F6FA]/70 border-[#DCE4EE] hover:bg-white"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleModule(module.id)}
                                  className="mt-1 w-4 h-4 accent-[#0F9D8E]"
                                />
                                <span className="flex-1 min-w-0">
                                  <strong className="block text-xs font-bold text-[#142B4A]">
                                    {module.name}
                                  </strong>
                                  <small className="block text-[11px] text-[#526175]">
                                    {module.description}
                                  </small>
                                </span>
                                <span className="text-[11px] font-bold text-[#0F9D8E] shrink-0">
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
                      </div>
                    </div>
                  )}

                  {/* Preferencia visual y detalles opcionales */}
                  {supportsVisualTemplate && (
                    <details className="bg-white rounded-2xl border border-[#DCE4EE] p-4 sm:p-5">
                      <summary className="text-xs font-bold text-[#142B4A] cursor-pointer">
                        Preferencia visual y detalles técnicos del proyecto (opcional)
                      </summary>
                      <div className="mt-4 space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {visualTemplates.map((template) => {
                            const active = visualTemplate === template.id
                            return (
                              <label
                                key={template.id}
                                className={`p-3 rounded-xl border cursor-pointer transition-all ${
                                  active
                                    ? "border-[#0F9D8E] bg-[#E6F7F5]/50 ring-1 ring-[#0F9D8E]"
                                    : "border-[#DCE4EE] bg-white"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="plantilla-visual"
                                  value={template.id}
                                  checked={active}
                                  onChange={() => setVisualTemplate(template.id)}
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
                                <strong className="block text-xs text-[#142B4A]">
                                  {template.name}
                                </strong>
                                <small className="block text-[10px] text-[#526175]">
                                  {template.fontLabel}
                                </small>
                              </label>
                            )
                          })}
                        </div>

                        {visualTemplate === "personalizada" && (
                          <div className="flex flex-wrap gap-4 text-xs">
                            <label className="flex items-center gap-2 font-semibold text-[#142B4A]">
                              Color primario
                              <input
                                type="color"
                                value={primaryColor}
                                onChange={(event) =>
                                  setPrimaryColor(event.target.value)
                                }
                              />
                            </label>
                            <label className="flex items-center gap-2 font-semibold text-[#142B4A]">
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

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Objetivos principales
                            </span>
                            <textarea
                              rows={2}
                              maxLength={500}
                              value={projectGoals}
                              onChange={(event) =>
                                setProjectGoals(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                              placeholder="Vender en línea, captar clientes..."
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Público objetivo
                            </span>
                            <textarea
                              rows={2}
                              maxLength={300}
                              value={targetAudience}
                              onChange={(event) =>
                                setTargetAudience(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Servicios/productos a destacar
                            </span>
                            <input
                              maxLength={400}
                              value={promotedServices}
                              onChange={(event) =>
                                setPromotedServices(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Páginas o secciones requeridas
                            </span>
                            <input
                              maxLength={400}
                              value={requiredPages}
                              onChange={(event) =>
                                setRequiredPages(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Integraciones
                            </span>
                            <input
                              maxLength={400}
                              value={integrations}
                              onChange={(event) =>
                                setIntegrations(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Contenido disponible
                            </span>
                            <input
                              maxLength={400}
                              value={availableContent}
                              onChange={(event) =>
                                setAvailableContent(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Plazo deseado de entrega
                            </span>
                            <input
                              value={desiredDeadline}
                              onChange={(event) =>
                                setDesiredDeadline(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                              placeholder="Ej. 30 días"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Presupuesto referencial
                            </span>
                            <input
                              value={maxBudget}
                              onChange={(event) =>
                                setMaxBudget(event.target.value)
                              }
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                              placeholder="Ej. S/ 2,500"
                            />
                          </label>
                          <label className="sm:col-span-2 space-y-1">
                            <span className="font-bold text-[#142B4A]">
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
                              className="w-full p-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                        </div>
                      </div>
                    </details>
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
                      className="dp-cta-btn px-6 py-3 text-sm"
                    >
                      Continuar a Tus datos →
                    </button>
                  </div>
                </div>
              )}

              {/* ================================================================
                  PASO 2: TUS DATOS (step === 2) — Sin RUC/DNI obligatorio
                  ================================================================ */}
              {step === 2 && (
                <div className="space-y-5">
                  <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-5">
                    <div>
                      <h3 className="text-lg font-extrabold text-[#142B4A]">
                        Tus datos de contacto
                      </h3>
                      <p className="text-xs text-[#253247] mt-0.5">
                        Solo necesitamos tus datos básicos para enviarte la
                        propuesta formal y coordinar por WhatsApp.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#142B4A]">
                          Nombre *
                        </span>
                        <input
                          required
                          maxLength={120}
                          value={nombre}
                          onChange={(event) => setNombre(event.target.value)}
                          autoComplete="given-name"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#142B4A]">
                          Apellido *
                        </span>
                        <input
                          required
                          maxLength={120}
                          value={apellido}
                          onChange={(event) => setApellido(event.target.value)}
                          autoComplete="family-name"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#142B4A]">
                          Nombre de tu empresa *
                        </span>
                        <input
                          required
                          maxLength={255}
                          value={empresa}
                          onChange={(event) => setEmpresa(event.target.value)}
                          autoComplete="organization"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#142B4A]">
                          Correo electrónico *
                        </span>
                        <input
                          required
                          type="email"
                          maxLength={255}
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          autoComplete="email"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#142B4A]">País *</span>
                        <select
                          value={pais}
                          onChange={(event) => setPais(event.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                        >
                          {quoteCountries.map((country) => (
                            <option key={country.value} value={country.value}>
                              {country.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1.5">
                        <span className="font-bold text-[#142B4A]">
                          WhatsApp *
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-[#F3F6FA] font-bold text-[#142B4A] flex items-center">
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
                            className="flex-1 min-w-0 min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                          />
                        </div>
                      </label>
                    </div>

                    <label className="block space-y-1.5 text-xs">
                      <span className="font-bold text-[#142B4A]">
                        Comentarios sobre tu proyecto (opcional)
                      </span>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={mensaje}
                        onChange={(event) => setMensaje(event.target.value)}
                        className="w-full p-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                      />
                    </label>

                    {/* Datos de comprobante / facturación */}
                    <details
                      open={billingDetailsOpen}
                      onToggle={(event) =>
                        setBillingDetailsOpen(event.currentTarget.open)
                      }
                      className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE]"
                    >
                      <summary className="text-xs font-bold text-[#142B4A] cursor-pointer">
                        {receiptType === "factura"
                          ? "Datos de facturación (RUC de 11 dígitos y Razón social obligatorios para Factura)"
                          : "Datos de comprobante / facturación (opcional para Boleta; obligatorio si eliges Factura)"}
                      </summary>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mt-3">
                        <label className="space-y-1">
                          <span className="font-bold text-[#142B4A]">
                            Comprobante
                          </span>
                          <select
                            value={receiptType}
                            onChange={(event) => {
                              const nextType = event.target.value as
                                | "boleta"
                                | "factura"
                              setReceiptType(nextType)
                              if (nextType === "factura") {
                                setDocumentType("ruc")
                                setBillingDetailsOpen(true)
                              } else if (documentType === "ruc") {
                                setDocumentType("dni")
                              }
                            }}
                            className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#DCE4EE] bg-white"
                          >
                            <option value="boleta">Boleta</option>
                            <option value="factura">Factura</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="font-bold text-[#142B4A]">
                            Documento
                          </span>
                          <select
                            value={documentType}
                            disabled={receiptType === "factura"}
                            onChange={(event) =>
                              setDocumentType(
                                event.target.value as "dni" | "ruc",
                              )
                            }
                            className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#DCE4EE] bg-white disabled:opacity-60"
                          >
                            <option value="dni">DNI</option>
                            <option value="ruc">RUC</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="font-bold text-[#142B4A]">
                            {documentType.toUpperCase()}{" "}
                            {receiptType === "factura" ? "*" : "(opcional)"}
                          </span>
                          <input
                            inputMode="numeric"
                            required={receiptType === "factura"}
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
                            className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE4EE] bg-white"
                          />
                        </label>
                        {receiptType === "factura" && (
                          <label className="sm:col-span-3 space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              Razón social *
                            </span>
                            <input
                              required
                              maxLength={255}
                              value={billingCompany}
                              onChange={(event) =>
                                setBillingCompany(event.target.value)
                              }
                              placeholder="Ej. Comercial Los Andes S.A.C."
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE4EE] bg-white"
                            />
                          </label>
                        )}
                        <label className="sm:col-span-3 space-y-1">
                          <span className="font-bold text-[#142B4A]">
                            Dirección fiscal (opcional)
                          </span>
                          <input
                            maxLength={255}
                            value={billingAddress}
                            onChange={(event) =>
                              setBillingAddress(event.target.value)
                            }
                            className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE4EE] bg-white"
                          />
                        </label>
                      </div>
                    </details>

                    {/* Cierre legal */}
                    <div className="p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] space-y-2.5 text-xs text-[#253247]">
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aceptaPoliticas}
                          onChange={(event) =>
                            setAceptaPoliticas(event.target.checked)
                          }
                          className="mt-0.5 w-4 h-4 accent-[#0F9D8E]"
                        />
                        <span>
                          Acepto los{" "}
                          <button
                            type="button"
                            onClick={() => onOpenLegal("terms")}
                            className="font-bold text-[#142B4A] underline cursor-pointer"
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
                                className="font-bold text-[#142B4A] underline cursor-pointer"
                              >
                                Aviso de privacidad
                              </button>
                            </>
                          ) : null}{" "}
                          para gestionar mi solicitud. *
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
                            className="mt-0.5 w-4 h-4 accent-[#0F9D8E]"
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
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#DCE4EE] text-[#142B4A] text-xs font-bold hover:border-[#0F9D8E] cursor-pointer"
                    >
                      ← Volver
                    </button>
                    <button
                      type="button"
                      onClick={handleContinueFromStep2}
                      className="dp-cta-btn px-6 py-3 text-sm"
                    >
                      Continuar a Resumen →
                    </button>
                  </div>
                </div>
              )}

              {/* ================================================================
                  PASO 3: RESUMEN Y CONFIRMACIÓN (step === 3)
                  ================================================================ */}
              {step === 3 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  {/* Columna izquierda: Detalle del alcance */}
                  <div className="space-y-5">
                    <div className="bg-white rounded-2xl border border-[#DCE4EE] shadow-2xs overflow-hidden">
                      <div className="bg-[#142B4A] text-white px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-sm font-extrabold tracking-wide uppercase">
                            Servicios
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-[#0F9D8E] text-white text-[11px] font-extrabold">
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
                          className="text-xs font-bold text-[#DCE4EE] hover:text-[#5EEAD4] underline cursor-pointer disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
                        >
                          Vaciar
                        </button>
                      </div>

                      {useRealCart ? (
                        cartItems.length > 0 ? (
                          <div className="divide-y divide-[#DCE4EE] max-h-[320px] overflow-y-auto">
                            {cartItems.map((item) => {
                              const service = services.find(
                                (entry) => entry.nombre === item.nombre,
                              )
                              return (
                                <article
                                  key={item.slug}
                                  className="p-4 flex items-start gap-3.5"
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
                                    className="w-12 h-12 rounded-xl object-cover border border-[#DCE4EE] bg-[#F3F6FA] shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] block truncate">
                                          {item.categoria ||
                                            service?.category?.nombre ||
                                            "Servicio digital"}
                                        </span>
                                        <h4 className="text-sm font-bold text-[#142B4A] truncate">
                                          {item.nombre}
                                        </h4>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => removeFromCart(item.slug)}
                                        aria-label={`Quitar ${item.nombre}`}
                                        className="w-7 h-7 rounded-lg text-[#526175] hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center shrink-0 cursor-pointer"
                                      >
                                        <Icon name="x" size={14} />
                                      </button>
                                    </div>

                                    <div className="mt-2.5 flex items-center justify-between gap-3">
                                      <strong className="text-xs font-extrabold text-[#142B4A]">
                                        {formatPrice(item.precio_desde)}
                                      </strong>

                                      <div className="inline-flex items-center border border-[#DCE4EE] rounded-lg bg-[#F3F6FA] overflow-hidden">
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
                                          className="w-7 h-7 flex items-center justify-center text-[#142B4A] disabled:opacity-35 cursor-pointer"
                                        >
                                          <Icon name="minus" size={12} />
                                        </button>
                                        <span className="w-7 text-center text-xs font-bold text-[#142B4A] select-none">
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
                                          className="w-7 h-7 flex items-center justify-center text-[#142B4A] cursor-pointer"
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
                          <div className="p-6 text-center">
                            <p className="text-xs font-semibold text-[#526175]">
                              No hay servicios en tu carrito. Agrega al menos un
                              servicio para continuar.
                            </p>
                          </div>
                        )
                      ) : (
                        <div className="divide-y divide-[#DCE4EE]">
                          {useDirectCatalogFlow ? (
                            directCatalogServices.map((service) => {
                              const resolved =
                                resolveServicePresentation(service)
                              return (
                                <div
                                  key={resolved.slug}
                                  className="p-4 flex items-center justify-between gap-3"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <img
                                      src={serviceImage(service)}
                                      alt={service.nombre}
                                      className="w-10 h-10 rounded-xl object-cover border border-[#DCE4EE] shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] block">
                                        {resolved.categoryLabel}
                                      </span>
                                      <strong className="text-sm font-bold text-[#142B4A] block truncate">
                                        {service.nombre}
                                      </strong>
                                    </div>
                                  </div>
                                  <strong className="text-xs font-extrabold text-[#142B4A] shrink-0">
                                    {formatPrice(resolved.effectivePricePen)}
                                  </strong>
                                </div>
                              )
                            })
                          ) : (
                            <div className="p-4 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="w-10 h-10 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] flex items-center justify-center text-lg shrink-0">
                                  {selectedType.icon}
                                </span>
                                <div className="min-w-0">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] block">
                                    {selectedType.service}
                                    {isSeasonalPromo
                                      ? " · Navidad 20% OFF"
                                      : ""}
                                  </span>
                                  <strong className="text-sm font-bold text-[#142B4A] block truncate">
                                    {selectedType.name}
                                    {selectedPlan
                                      ? ` · Plan ${selectedPlan.name}`
                                      : ""}
                                  </strong>
                                </div>
                              </div>
                              <strong className="text-xs font-extrabold text-[#142B4A] shrink-0">
                                {selectedPlan
                                  ? formatAmount(
                                      selectedPlan.price -
                                        seasonalPromoDiscountPen,
                                    )
                                  : "A cotizar"}
                              </strong>
                            </div>
                          )}

                          {chosenModules.map((mod) => (
                            <div
                              key={mod.id}
                              className="p-4 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F9D8E] block">
                                  Módulo adicional
                                </span>
                                <strong className="text-xs font-bold text-[#142B4A] block truncate">
                                  {mod.name}
                                </strong>
                              </div>
                              <div className="flex items-center gap-2.5 shrink-0">
                                <strong className="text-xs font-bold text-[#142B4A]">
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
                                  className="w-6 h-6 rounded text-[#526175] hover:text-rose-700 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                >
                                  <Icon name="x" size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#142B4A]">
                          Resumen estimado
                        </h3>

                        <div
                          className="inline-flex items-center p-0.5 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE]"
                          role="group"
                          aria-label="Selector de moneda"
                        >
                          <button
                            type="button"
                            aria-pressed={currency === "PEN"}
                            onClick={() => setCurrency("PEN")}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                              currency === "PEN"
                                ? "bg-[#142B4A] text-white"
                                : "text-[#253247] hover:text-[#142B4A]"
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
                                ? "bg-[#142B4A] text-white"
                                : "text-[#253247] hover:text-[#142B4A]"
                            }`}
                          >
                            $ USD
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between text-[#253247]">
                          <span>Subtotal</span>
                          <strong className="text-[#142B4A]">
                            {displayGrossSubtotalPen > 0
                              ? formatAmount(displayGrossSubtotalPen)
                              : "A cotizar"}
                          </strong>
                        </div>

                        {planDiscountPen > 0 && (
                          <div className="flex items-center justify-between text-[#0F9D8E] font-semibold">
                            <span>Descuento aplicado</span>
                            <span>-{formatAmount(planDiscountPen)}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[#253247]">
                          <span>Asesoría inicial</span>
                          <span className="px-2 py-0.5 rounded-full bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E] text-[11px] font-bold">
                            Incluida
                          </span>
                        </div>

                        <div className="pt-3 border-t border-[#DCE4EE] flex items-baseline justify-between gap-3">
                          <span className="text-sm font-extrabold text-[#142B4A]">
                            Inversión estimada
                          </span>
                          <div className="text-right">
                            <strong className="text-xl font-extrabold text-[#142B4A] tabular-nums">
                              {displaySubtotalPen > 0
                                ? formatAmount(displaySubtotalPen)
                                : "A cotizar"}
                            </strong>
                            {displaySubtotalPen > 0 && displayHasUnpriced && (
                              <span className="block text-[10px] font-semibold text-[#526175]">
                                + servicios por cotizar
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] leading-relaxed text-[#253247] bg-[#F3F6FA] p-3.5 rounded-xl border border-[#DCE4EE] space-y-1.5">
                        <strong className="block text-[#142B4A] uppercase tracking-wider text-[10px]">
                          Condiciones comerciales TI ({currency})
                        </strong>
                        <ul className="m-0 pl-4 space-y-1 text-[#526175]">
                          <li>
                            <strong className="text-[#142B4A]">Validez:</strong> 15 días calendario · sin IGV ni cobro automático.
                          </li>
                          <li>
                            <strong className="text-[#142B4A]">Esquema de pago:</strong> 50% adelanto / 50% entrega o por hitos aprobados.
                          </li>
                          <li>
                            <strong className="text-[#142B4A]">Soporte y seguimiento:</strong> inducción de uso y control desde el Portal cliente.
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Columna derecha: Preferencia de coordinación / pago + Envío */}
                  <div className="bg-white rounded-2xl border border-[#DCE4EE] p-5 sm:p-6 space-y-5">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
                        Modalidad de pago preferida
                      </h3>
                      <p className="text-xs text-[#253247] mt-0.5">
                        Elige cómo prefieres coordinar tu propuesta o abono.
                      </p>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Modalidades de pago"
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                    >
                      {(
                        [
                          {
                            id: "quote" as const,
                            label: "Cotización Formal",
                            sub: "Sin abono previo",
                          },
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
                                ? "bg-[#142B4A] text-white border-[#142B4A] ring-2 ring-[#0F9D8E]"
                                : "bg-[#F3F6FA] text-[#142B4A] border-[#DCE4EE] hover:border-[#0F9D8E]"
                            }`}
                          >
                            <span className="block text-xs font-extrabold">
                              {tab.label}
                            </span>
                            <span
                              className={`block text-[10px] ${
                                active ? "text-[#5EEAD4]" : "text-[#526175]"
                              }`}
                            >
                              {tab.sub}
                            </span>
                          </button>
                        )
                      })}
                    </div>

                    {paymentTab === "wallet" && (
                      <div className="space-y-4 p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE]">
                        <div className="grid grid-cols-2 gap-2.5">
                          {(["yape", "plin"] as const).map((choice) => {
                            const selected = metodoPagoPreferido === choice
                            return (
                              <label
                                key={choice}
                                className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                                  selected
                                    ? "bg-white border-[#0F9D8E] ring-1 ring-[#0F9D8E]"
                                    : "bg-white/70 border-[#DCE4EE] hover:bg-white"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="metodo-pago-preferido"
                                  value={choice}
                                  checked={selected}
                                  onChange={() => setMetodoPagoPreferido(choice)}
                                  className="w-4 h-4 accent-[#0F9D8E]"
                                />
                                <QuotePaymentIcon method={choice} />
                                <span className="min-w-0">
                                  <strong className="block text-xs font-extrabold text-[#142B4A]">
                                    {choice === "yape" ? "Yape" : "Plin"}
                                  </strong>
                                  <small className="block text-[10px] text-[#526175]">
                                    Pago inmediato
                                  </small>
                                </span>
                              </label>
                            )
                          })}
                        </div>

                        <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-xl bg-white border border-[#DCE4EE]">
                          <img
                            src="/images/yape-qr.png"
                            alt={`Código QR de abono ${metodoPagoPreferido === "plin" ? "Plin" : "Yape"} de DigitalPyme`}
                            className="w-28 h-28 rounded-xl object-contain border border-[#DCE4EE] shrink-0"
                          />
                          <div className="space-y-1 text-xs text-center sm:text-left">
                            <span className="inline-block px-2 py-0.5 rounded bg-[#E6F7F5] text-[#0F9D8E] text-[10px] font-extrabold uppercase">
                              QR {metodoPagoPreferido === "plin" ? "Plin" : "Yape"}
                            </span>
                            <p className="font-bold text-[#142B4A]">
                              Titular: {ACCOUNT_HOLDER}
                            </p>
                            <p className="text-[11px] text-[#253247] leading-relaxed">
                              Opcional: puedes realizar un abono referencial de{" "}
                              <strong className="text-[#142B4A]">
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
                            <span className="font-bold text-[#142B4A]">
                              Celular Yape / Plin (opcional)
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
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-bold text-[#142B4A]">
                              N° de operación (opcional)
                            </span>
                            <input
                              maxLength={30}
                              value={operationCode}
                              onChange={(event) =>
                                setOperationCode(event.target.value)
                              }
                              placeholder="Ej. 048291"
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {paymentTab === "bank" && (
                      <div className="space-y-3.5 p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] text-xs">
                        <div className="flex items-center gap-2.5">
                          <QuotePaymentIcon method="bank_transfer" />
                          <div>
                            <strong className="block text-xs font-extrabold text-[#142B4A]">
                              Transferencia Bancaria (BCP / Interbank)
                            </strong>
                            <span className="text-[11px] text-[#526175]">
                              Moneda activa:{" "}
                              {currency === "USD"
                                ? "Dólares (USD $)"
                                : "Soles (PEN S/)"}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-white border border-[#DCE4EE] space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#526175]">Titular</span>
                            <strong className="text-[#142B4A]">
                              {ACCOUNT_HOLDER}
                            </strong>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE4EE]">
                            <div>
                              <span className="block text-[10px] uppercase font-bold text-[#526175]">
                                Cuenta BCP (Soles PEN)
                              </span>
                              <strong className="font-mono text-xs text-[#142B4A]">
                                {BANK_ACCOUNT_BCP}
                              </strong>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                copyToClipboard("cuenta", BANK_ACCOUNT_BCP)
                              }
                              className="px-2.5 py-1 rounded-md bg-[#F3F6FA] border border-[#DCE4EE] text-[11px] font-bold text-[#142B4A] hover:border-[#0F9D8E] cursor-pointer"
                            >
                              {copiedField === "cuenta" ? "Copiado" : "Copiar"}
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE4EE]">
                            <div>
                              <span className="block text-[10px] uppercase font-bold text-[#526175]">
                                CCI Interbancario
                              </span>
                              <strong className="font-mono text-xs text-[#142B4A]">
                                {BANK_CCI}
                              </strong>
                            </div>
                            <button
                              type="button"
                              onClick={() => copyToClipboard("cci", BANK_CCI)}
                              className="px-2.5 py-1 rounded-md bg-[#F3F6FA] border border-[#DCE4EE] text-[11px] font-bold text-[#142B4A] hover:border-[#0F9D8E] cursor-pointer"
                            >
                              {copiedField === "cci" ? "Copiado" : "Copiar"}
                            </button>
                          </div>

                          {currency === "USD" && (
                            <p className="text-[11px] text-[#526175] pt-2 border-t border-[#DCE4EE]">
                              Tipo de cambio referencial: 1 USD = S/{" "}
                              {exchangeRate.toFixed(2)}.
                            </p>
                          )}
                        </div>

                        <label className="block space-y-1">
                          <span className="font-bold text-[#142B4A]">
                            N° de operación o referencia (opcional)
                          </span>
                          <input
                            maxLength={30}
                            value={operationCode}
                            onChange={(event) =>
                              setOperationCode(event.target.value)
                            }
                            placeholder="Ej. OP-984120"
                            className="w-full min-h-[40px] px-3 rounded-lg border border-[#DCE4EE] bg-white focus:outline-none focus:border-[#0F9D8E]"
                          />
                        </label>
                      </div>
                    )}

                    {paymentTab === "quote" && (
                      <div className="space-y-3 p-4 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE]">
                        <div className="flex items-start gap-3">
                          <QuotePaymentIcon method="later" />
                          <div>
                            <h4 className="text-sm font-extrabold text-[#142B4A]">
                              Definir tras Cotización Formal
                            </h4>
                            <p className="text-xs text-[#253247] mt-1 leading-relaxed">
                              Registra tu solicitud sin realizar ningún abono
                              previo. Revisaremos el alcance y te enviaremos la
                              propuesta formal antes de coordinar pagos.
                            </p>
                          </div>
                        </div>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-semibold text-[#142B4A] pt-1">
                          <li className="flex items-center gap-1.5">
                            <span className="text-[#0F9D8E] font-black">✓</span>
                            Sin cobro ni compromiso previo
                          </li>
                          <li className="flex items-center gap-1.5">
                            <span className="text-[#0F9D8E] font-black">✓</span>
                            Propuesta formal detallada
                          </li>
                        </ul>
                      </div>
                    )}

                    {isRegistrationComplete && (
                      <div className="p-3.5 rounded-xl bg-[#E6F7F5] border border-[#99E2D8] flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <strong className="block text-[#142B4A] font-bold">
                            ✓ Datos del solicitante completos
                          </strong>
                          <span className="block text-[#253247] truncate">
                            {nombre} {apellido} · {empresa} ({email})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setError("")
                            setStep(2)
                          }}
                          className="text-xs font-extrabold text-[#0F9D8E] underline shrink-0 cursor-pointer"
                        >
                          Editar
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

                    <div className="space-y-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={
                          estado === "enviando" ||
                          (useRealCart && cartItems.length === 0)
                        }
                        className="dp-cta-btn w-full py-3.5 px-5 text-sm"
                      >
                        <span>
                          {estado === "enviando"
                            ? "Registrando solicitud..."
                            : paymentTab !== "quote" && displaySubtotalPen > 0
                              ? `Confirmar solicitud · ${formatAmount(displaySubtotalPen)}`
                              : "Confirmar solicitud de cotización"}
                        </span>
                        <LockIcon className="w-4 h-4 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setError("")
                          setStep(2)
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#DCE4EE] text-[#142B4A] text-xs font-bold hover:border-[#0F9D8E] transition-colors cursor-pointer"
                      >
                        ← Volver a Tus datos
                      </button>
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
