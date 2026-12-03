import { useEffect, useState, type FormEvent } from "react"

import AdminClients from "./AdminClients"

import AdminLogistics from "./AdminLogistics"

import AdminServiceStock from "./AdminServiceStock"

import AdminServiceCartSessions from "./AdminServiceCartSessions"

import ProjectFulfillmentCard from "./ProjectFulfillmentCard"
import Brand from "./components/common/Brand"
import Icon, { type IconName } from "./components/common/Icon"

import {
  adminLogin,
  adminLogout,
  cancelAdminReservation,
  convertAdminLeadToClient,
  createAdminQuote,
  deleteAdminCatalogItem,
  downloadAdminProjectFile,
  getAdminCatalog,
  getAdminCategories,
  getAdminDashboard,
  getAdminLeads,
  getAdminPayments,
  getAdminProjectCapacity,
  getAdminProjects,
  getAdminSiteSettings,
  getAdminReservations,
  getAdminSlots,
  getAdminReviews,
  saveAdminCatalogItem,
  saveAdminCategory,
  saveAdminSubcategory,
  deleteAdminCategory,
  deleteAdminSubcategory,
  moderateAdminReview,
  deleteAdminReview,
  resendAdminQuote,
  saveAdminSlot,
  updateAdminLead,
  updateAdminPayment,
  updateAdminProject,
  updateAdminProjectCapacity,
  updateAdminQuote,
  updateAdminSiteSettings,
  type AdminCatalogType,
  type AdminDashboard,
  type AdminDashboardProject,
  type AdminDashboardStockAlert,
  type AdminLead,
  type AdminPayment,
  type AdminProject,
  type AdminProjectCapacity,
  type AdminQuote,
  type AdminReservation,
  type AdminSlot,
  type ApiPortfolioProject,
  type ApiService,
  type ApiTestimonial,
  type AdminCategory,
  type AdminReview,
  type ServicePlanning,
  type ClientSession,
  type SiteSettings,
  defaultSiteSettings,
  SESSION_EXPIRED_EVENT,
} from "./lib/api"

type AdminTab = "resumen" | "solicitudes" | "clientes" | "proyectos" | "agenda" | "pagos" | "logistica" | "stock-servicios" | "carritos-servicios" | "catalogos" | "configuracion"

type CatalogItem = ApiService | ApiPortfolioProject | ApiTestimonial & {
  id: number
}

type CatalogDraft = Record<string, string | boolean>

type ServiceFilterDraft = {
  category: string
  priority: string
  standardization: string
  availability: string
}

const projectStatusLabels: Record<string, string> = {
  planificacion: "Pedido recibido",
  en_progreso: "Preparando servicio",
  revision: "Entrega para revisar",
  completado: "Servicio entregado",
  pausado: "En pausa",
}

const servicePriorityLabels: Record<NonNullable<ServicePlanning["prioridad"]>, string> = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
}

const serviceStandardizationLabels: Record<
  NonNullable<ServicePlanning["estandarizacion"]>,
  string
> = {
  plantilla: "Base lista",
  a_medida: "A medida",
}

const serviceAvailabilityLabels: Record<
  NonNullable<ServicePlanning["estado_preparacion"]>,
  string
> = {
  disponible: "Disponible",
  en_preparacion: "En preparación",
  pausado: "Pausado",
}

const isServiceCatalogItem = (item: CatalogItem): item is ApiService =>
  "precio_desde" in item

const matchesServiceFilter = (
  selected: string,
  value: string | number | null | undefined,
): boolean => {
  if (!selected) return true
  if (selected === "none") return value == null || value === ""
  return String(value) === selected
}

const leadStatusLabels: Record<AdminLead["estado"], string> = {
  nuevo: "Recibida",

  contactado: "En revisión",

  cotizado: "Cotización enviada",

  ganado: "Proyecto iniciado",

  perdido: "Cerrada",
}

const quoteStatusLabels: Record<AdminQuote["estado"], string> = {
  borrador: "Borrador",

  enviada: "Enviada",

  aceptada: "Aprobada",

  rechazada: "Rechazada",
}

const tabs: { id: AdminTab; label: string; icon: IconName }[] = [
  { id: "resumen", label: "Resumen", icon: "grid" },

  { id: "solicitudes", label: "Solicitudes", icon: "message" },

  { id: "clientes", label: "Clientes", icon: "user" },

  { id: "proyectos", label: "Proyectos", icon: "spark" },

  { id: "agenda", label: "Agenda", icon: "calendar" },

  { id: "pagos", label: "Pagos", icon: "money" },

  { id: "logistica", label: "Logística", icon: "file" },

  { id: "stock-servicios", label: "Stock servicios", icon: "grid" },

  { id: "carritos-servicios", label: "Cotizaciones pendientes", icon: "cart" },

  { id: "catalogos", label: "Catálogos", icon: "file" },

  { id: "configuracion", label: "SEO y tema", icon: "spark" },
]

const catalogFields: Record<AdminCatalogType, {
  name: string
  label: string
  type?: "number" | "checkbox" | "textarea" | "select"
}[]> = {
  servicios: [
    { name: "nombre", label: "Nombre" },

    { name: "slug", label: "URL amigable" },

    { name: "descripcion", label: "Descripción", type: "textarea" },

    {
      name: "descripcion_larga",
      label: "Descripción completa",
      type: "textarea",
    },

    {
      name: "incluye",
      label: "Qué incluye (un elemento por línea)",
      type: "textarea",
    },

    { name: "precio_desde", label: "Precio desde (S/)", type: "number" },

    { name: "duracion", label: "Duración" },

    { name: "etiqueta", label: "Etiqueta", type: "select" },

    { name: "category_id", label: "Categoría", type: "select" },

    { name: "subcategory_id", label: "Subcategoría", type: "select" },

    { name: "planificacion_prioridad", label: "Prioridad de atención", type: "select" },

    { name: "planificacion_estandarizacion", label: "Nivel de estandarización", type: "select" },

    { name: "planificacion_estado_preparacion", label: "Disponibilidad", type: "select" },

    { name: "planificacion_tiempo_estimado_dias", label: "Plazo estimado (días calendario)", type: "number" },

    { name: "orden", label: "Orden", type: "number" },

    { name: "activo", label: "Visible en la web", type: "checkbox" },
  ],

  portafolio: [
    { name: "nombre", label: "Nombre" },

    { name: "categoria", label: "Categoría" },

    { name: "resultado", label: "Resultado" },

    {
      name: "descripcion_larga",
      label: "Descripción completa",
      type: "textarea",
    },

    { name: "desafio", label: "Desafío", type: "textarea" },

    { name: "solucion", label: "Solución", type: "textarea" },

    {
      name: "entregables",
      label: "Entregables (un elemento por línea)",
      type: "textarea",
    },

    {
      name: "tecnologias",
      label: "Tecnologías o herramientas (una por línea)",
      type: "textarea",
    },

    { name: "imagen", label: "URL de imagen" },

    { name: "imagen_alt", label: "Texto alternativo" },

    { name: "etiqueta", label: "Etiqueta", type: "select" },

    {
      name: "related_service_id",
      label: "Servicio relacionado",
      type: "select",
    },

    { name: "orden", label: "Orden", type: "number" },

    { name: "activo", label: "Visible en la web", type: "checkbox" },
  ],

  testimonios: [
    { name: "contenido", label: "Testimonio", type: "textarea" },

    { name: "autor", label: "Autor" },

    { name: "cargo", label: "Cargo" },

    { name: "iniciales", label: "Iniciales" },

    { name: "resultado", label: "Resultado destacado" },

    { name: "resultado_descripcion", label: "Descripción del resultado" },

    { name: "resultado_periodo", label: "Periodo" },

    { name: "orden", label: "Orden", type: "number" },

    { name: "activo", label: "Visible en la web", type: "checkbox" },
  ],
}

function currentMonth(): string {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

function localDate(): string {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

function restoreAdminSession(): ClientSession | null {
  try {
    localStorage.removeItem("digitalpyme.admin.token")

    localStorage.removeItem("digitalpyme.admin.user")

    const token = sessionStorage.getItem("digitalpyme.admin.token")

    const usuario = sessionStorage.getItem("digitalpyme.admin.user")

    if (!token || !usuario) return null

    return { token, usuario: JSON.parse(usuario) as ClientSession["usuario"] }
  } catch {
    return null
  }
}

function formatCurrency(amount: number | string): string {
  return Number(amount).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function AdminPortal({
  onClose,
  initialSession = null,
}: {
  onClose: () => void
  initialSession?: ClientSession | null
}) {
  const [session, setSession] = useState<ClientSession | null>(
    () => initialSession ?? restoreAdminSession(),
  )

  const [email, setEmail] = useState("")

  const [password, setPassword] = useState("")

  const [tab, setTab] = useState<AdminTab>("resumen")
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const [month, setMonth] = useState(currentMonth)

  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null)

  const [projectCapacity, setProjectCapacity] =
    useState<AdminProjectCapacity | null>(null)

  const [capacityDraft, setCapacityDraft] = useState("")

  const [leads, setLeads] = useState<AdminLead[]>([])

  const [projects, setProjects] = useState<AdminProject[]>([])

  const [payments, setPayments] = useState<AdminPayment[]>([])

  const [reservations, setReservations] = useState<AdminReservation[]>([])

  const [slots, setSlots] = useState<AdminSlot[]>([])

  const [catalogType, setCatalogType] = useState<AdminCatalogType>("servicios")

  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([])

  const [siteSettings, setSiteSettings] =
    useState<SiteSettings>(defaultSiteSettings)

  const [categories, setCategories] = useState<AdminCategory[]>([])

  const [adminServices, setAdminServices] = useState<ApiService[]>([])

  const [serviceFilters, setServiceFilters] = useState<ServiceFilterDraft>({
    category: "",
    priority: "",
    standardization: "",
    availability: "",
  })

  const [reviews, setReviews] = useState<AdminReview[]>([])

  const [categoryDraft, setCategoryDraft] = useState("")

  const [subcategoryDraft, setSubcategoryDraft] = useState({
    category_id: "",
    nombre: "",
  })

  const [editingCatalogId, setEditingCatalogId] = useState<number | null>(null)

  const [catalogDraft, setCatalogDraft] = useState<CatalogDraft>({})

  const [expandedLeadId, setExpandedLeadId] = useState<number | null>(null)

  const [clientAccessEmailLeadId, setClientAccessEmailLeadId] = useState<
    number | null
  >(null)

  const [clientAccessEmail, setClientAccessEmail] = useState("")

  const [creatingClientAccessId, setCreatingClientAccessId] = useState<
    number | null
  >(null)

  const [quoteDraft, setQuoteDraft] = useState({
    servicio: "",
    descripcion: "",
    monto: "",
  })

  const [quoteEditDraft, setQuoteEditDraft] = useState<{
    id: number | null
    servicio: string
    descripcion: string
    monto: string
  }>({
    id: null,

    servicio: "",

    descripcion: "",

    monto: "",
  })

  const [slotDraft, setSlotDraft] = useState({
    date: localDate(),
    time: "09:00",
    capacity: "1",
    active: true,
  })

  const [loading, setLoading] = useState(false)

  const [loginBusy, setLoginBusy] = useState(false)

  const [logoutBusy, setLogoutBusy] = useState(false)

  const [error, setError] = useState("")

  const [notice, setNotice] = useState("")

  const [downloadingId, setDownloadingId] = useState<number | null>(null)

  const [clientRefreshKey, setClientRefreshKey] = useState(0)

  useEffect(() => {
    const expireSession = () => {
      sessionStorage.removeItem("digitalpyme.admin.token")

      sessionStorage.removeItem("digitalpyme.admin.user")

      localStorage.removeItem("digitalpyme.admin.token")

      localStorage.removeItem("digitalpyme.admin.user")

      setSession(null)

      setError("Tu sesión venció. Inicia sesión nuevamente.")
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, expireSession)

    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, expireSession)
  }, [])

  const refresh = async (activeTab = tab) => {
    if (!session) return

    setLoading(true)

    setError("")
    if (activeTab === "resumen") {
      setDashboard(null)
      setProjectCapacity(null)
    }

    try {
      if (activeTab === "resumen") {
        const metrics = await getAdminDashboard(session.token, month)

        setDashboard(metrics)

        try {
          const capacity = await getAdminProjectCapacity(session.token, month)
          setProjectCapacity(capacity)
          setCapacityDraft(String(capacity.capacity))
        } catch (capacityError) {
          setError(
            capacityError instanceof Error
              ? capacityError.message
              : "No se pudo cargar la capacidad mensual de proyectos.",
          )
        }
      }

      if (activeTab === "solicitudes")
        setLeads(await getAdminLeads(session.token))

      if (activeTab === "clientes") setClientRefreshKey((key) => key + 1)

      if (activeTab === "proyectos")
        setProjects(await getAdminProjects(session.token))

      if (activeTab === "pagos")
        setPayments(await getAdminPayments(session.token))

      if (activeTab === "agenda") {
        const [loadedReservations, loadedSlots] = await Promise.all([
          getAdminReservations(session.token, month),

          getAdminSlots(session.token, month),
        ])

        setReservations(loadedReservations)

        setSlots(loadedSlots)
      }

      if (activeTab === "catalogos") {
        const [items, loadedCategories, loadedReviews, loadedServices] =
          await Promise.all([
            getAdminCatalog<CatalogItem>(session.token, catalogType),

            getAdminCategories(session.token),

            getAdminReviews(session.token),

            getAdminCatalog<ApiService>(session.token, "servicios"),
          ])

        setCatalogItems(items)

        setCategories(loadedCategories)

        setReviews(loadedReviews)

        setAdminServices(loadedServices)
      }

      if (activeTab === "configuracion")
        setSiteSettings(await getAdminSiteSettings(session.token))
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo cargar la información administrativa.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (session) void refresh(tab)
  }, [session, tab, month, catalogType])

  const dismissAdmin = () => {
    sessionStorage.removeItem("digitalpyme.admin.token")

    sessionStorage.removeItem("digitalpyme.admin.user")

    localStorage.removeItem("digitalpyme.admin.token")

    localStorage.removeItem("digitalpyme.admin.user")

    setSession(null)

    onClose()
  }

  const login = async (event: FormEvent) => {
    event.preventDefault()

    setLoginBusy(true)

    setError("")

    try {
      const result = await adminLogin(email, password)

      sessionStorage.setItem("digitalpyme.admin.token", result.token)

      sessionStorage.setItem(
        "digitalpyme.admin.user",
        JSON.stringify(result.usuario),
      )

      setSession(result)

      setPassword("")
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "No se pudo iniciar sesión.",
      )
    } finally {
      setLoginBusy(false)
    }
  }

  const logout = async () => {
    if (!session || logoutBusy) return

    setLogoutBusy(true)
    setError("")

    try {
      await adminLogout(session.token)

      dismissAdmin()
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "No se pudo cerrar la sesión.",
      )
    } finally {
      setLogoutBusy(false)
    }
  }

  const runAction = async (
    action: () => Promise<unknown>,
    message: string,
    activeTab = tab,
  ): Promise<boolean> => {
    setError("")

    setNotice("")

    try {
      await action()

      setNotice(message)

      await refresh(activeTab)

      return true
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "No se pudo completar la acción.",
      )

      return false
    }
  }

  const downloadReceipt = async (payment: AdminPayment) => {
    if (!session || !payment.receipt) return

    setDownloadingId(payment.receipt.id)

    setError("")

    try {
      const result = await downloadAdminProjectFile(
        session.token,
        payment.project.id,
        payment.receipt.id,
      )

      const url = URL.createObjectURL(result.blob)

      const link = document.createElement("a")

      link.href = url

      link.download = result.filename

      document.body.append(link)

      link.click()

      link.remove()

      URL.revokeObjectURL(url)
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "No se pudo descargar el comprobante.",
      )
    } finally {
      setDownloadingId(null)
    }
  }

  const submitQuote = async (event: FormEvent, lead: AdminLead) => {
    event.preventDefault()

    if (!session) return

    await runAction(
      async () => {
        await createAdminQuote(session.token, lead.id, {
          ...quoteDraft,

          monto: Number(quoteDraft.monto),
        })

        setQuoteDraft({ servicio: "", descripcion: "", monto: "" })
      },
      "Cotización creada.",
      "solicitudes",
    )
  }

  const createClientAccess = async (lead: AdminLead, email: string) => {
    if (!session || creatingClientAccessId === lead.id) return

    const accountEmail = email.trim()
    if (!accountEmail) return

    if (
      !window.confirm(
        `¿Crear el acceso de cliente para ${accountEmail}?`,
      )
    )
      return

    setCreatingClientAccessId(lead.id)
    const completed = await runAction(
      () =>
        convertAdminLeadToClient(
          session.token,
          lead.id,
          lead.email?.trim() ? undefined : accountEmail,
        ),
      "Acceso de cliente creado. Abre la pestaña Clientes para asignar una contraseña segura.",
      "solicitudes",
    )
    setCreatingClientAccessId(null)

    if (completed) {
      setClientAccessEmailLeadId(null)
      setClientAccessEmail("")
    }
  }

  const changeQuoteStatus = async (
    quote: AdminQuote,
    estado: AdminQuote["estado"],
  ) => {
    if (!session) return

    if (
      estado === "aceptada" &&
      !window.confirm(
        "Confirma que el cliente aceptó el precio y el alcance. Se creará el proyecto y se habilitarán los pagos únicamente para esa cotización. ¿Continuar?",
      )
    )
      return

    let emailEnviado: boolean | undefined

    const completed = await runAction(
      async () => {
        const updated = await updateAdminQuote(session.token, quote.id, {
          estado,
        })

        emailEnviado = updated.email_enviado

        if (estado === "aceptada")
          setProjects(await getAdminProjects(session.token))
      },
      estado === "enviada"
        ? "Cotización enviada al cliente con PDF."
        : estado === "aceptada"
          ? "Cotización aceptada y proyecto creado."
          : "Estado de cotización actualizado.",
      "solicitudes",
    )

    if (completed && estado === "enviada" && emailEnviado === false) {
      setNotice(
        "Cotización guardada, pero el correo no se entregó. Configura SMTP y usa «Reenviar correo».",
      )
    }
  }

  const resendQuote = async (quote: AdminQuote) => {
    if (!session) return

    let emailEnviado = false

    const completed = await runAction(
      async () => {
        const result = await resendAdminQuote(session.token, quote.id)

        emailEnviado = result.email_enviado === true
      },
      "Correo de cotización reenviado.",
      "solicitudes",
    )

    if (completed && !emailEnviado) {
      setNotice(
        "No se pudo entregar el correo. Verifica la configuración SMTP del servidor.",
      )
    }
  }

  const editQuote = (quote: AdminQuote) => {
    setQuoteEditDraft({
      id: quote.id,

      servicio: quote.servicio,

      descripcion: quote.descripcion ?? "",

      monto: String(quote.monto),
    })
  }

  const submitQuoteEdit = async (event: FormEvent, quote: AdminQuote) => {
    event.preventDefault()

    if (!session || quoteEditDraft.id !== quote.id) return

    await runAction(
      async () => {
        await updateAdminQuote(session.token, quote.id, {
          servicio: quoteEditDraft.servicio,

          descripcion: quoteEditDraft.descripcion,

          monto: Number(quoteEditDraft.monto),
        })

        setQuoteEditDraft({
          id: null,
          servicio: "",
          descripcion: "",
          monto: "",
        })
      },
      "Precio y alcance actualizados.",
      "solicitudes",
    )
  }

  const verifyPayment = async (payment: AdminPayment) => {
    if (!session) return

    let receiptEmailSent: boolean | undefined

    const completed = await runAction(
      async () => {
        const updated = await updateAdminPayment(
          session.token,
          payment.id,
          "pagado",
        )

        receiptEmailSent = updated.receipt_email_sent
        setProjects((items) =>
          items.map((project) =>
            project.id !== updated.project_id
              ? project
              : {
                  ...project,
                  payments: [
                    ...(project.payments ?? []).filter(
                      (item) => item.id !== updated.id,
                    ),
                    {
                      id: updated.id,
                      amount: updated.amount,
                      currency: updated.currency,
                      status: updated.status,
                      method: updated.method,
                    },
                  ],
                },
          ),
        )
      },
      "Pago verificado y recibo generado.",
      "pagos",
    )

    if (completed && receiptEmailSent === false) {
      setNotice(
        "Pago verificado. El recibo está disponible en el portal, pero el correo no se entregó; revisa SMTP.",
      )
    }
  }

  const submitSlot = async (event: FormEvent) => {
    event.preventDefault()

    if (!session) return

    await runAction(
      () =>
        saveAdminSlot(session.token, {
          ...slotDraft,

          capacity: Number(slotDraft.capacity),
        }),
      "Horario guardado.",
      "agenda",
    )
  }

  const submitCatalogItem = async (event: FormEvent) => {
    event.preventDefault()

    if (!session) return

    const payload: Record<string, unknown> = { ...catalogDraft }

    for (const field of catalogFields[catalogType]) {
      if (["incluye", "entregables", "tecnologias"].includes(field.name)) {
        payload[field.name] = String(catalogDraft[field.name] ?? "")
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean)

        continue
      }

      if (field.type === "number") {
        const value = catalogDraft[field.name]

        if (value === "") {
          if (field.name === "precio_desde") payload[field.name] = null
          else delete payload[field.name]
        } else {
          payload[field.name] = Number(value)
        }
      }
    }

    if (catalogType === "servicios") {
      const estimatedDays = String(
        catalogDraft.planificacion_tiempo_estimado_dias ?? "",
      ).trim()
      payload.planificacion = {
        prioridad: catalogDraft.planificacion_prioridad || null,
        estandarizacion: catalogDraft.planificacion_estandarizacion || null,
        estado_preparacion:
          catalogDraft.planificacion_estado_preparacion || null,
        tiempo_estimado_dias: estimatedDays ? Number(estimatedDays) : null,
      }
      delete payload.planificacion_prioridad
      delete payload.planificacion_estandarizacion
      delete payload.planificacion_estado_preparacion
      delete payload.planificacion_tiempo_estimado_dias
    }

    const saved = await runAction(
      () =>
        saveAdminCatalogItem<CatalogItem>(
          session.token,
          catalogType,
          editingCatalogId,
          payload,
        ),

      editingCatalogId === null ? "Elemento creado." : "Cambios guardados.",

      "catalogos",
    )

    if (saved) {
      setEditingCatalogId(null)

      setCatalogDraft({})
    }
  }

  const newCatalogItem = () => {
    const nextOrder = Math.max(0, ...catalogItems.map((item) => item.orden)) + 1

    setEditingCatalogId(null)

    setCatalogDraft({ activo: true, orden: String(nextOrder) })
  }

  const submitCapacity = async (event: FormEvent) => {
    event.preventDefault()

    if (!session) return

    await runAction(
      () =>
        updateAdminProjectCapacity(session.token, month, Number(capacityDraft)),

      "Cupos mensuales actualizados.",

      "resumen",
    )
  }

  const submitSiteSettings = async (event: FormEvent) => {
    event.preventDefault()

    if (!session) return

    await runAction(
      async () => {
        const updated = await updateAdminSiteSettings(
          session.token,
          siteSettings,
        )

        setSiteSettings(updated)

        window.dispatchEvent(
          new CustomEvent<SiteSettings>("digitalpyme:site-settings", {
            detail: updated,
          }),
        )
      },
      "SEO, tema y cobertura guardados.",
      "configuracion",
    )
  }

  const addShippingZone = () => {
    setSiteSettings((settings) => ({
      ...settings,

      coverage: {
        ...settings.coverage,

        shipping_zones: [
          ...settings.coverage.shipping_zones,
          { location: "", fee: 0, delivery_days: null },
        ],
      },
    }))
  }

  const editCatalogItem = (item: CatalogItem) => {
    const draft: CatalogDraft = {}
    const planning = isServiceCatalogItem(item) ? item.planificacion : null
    const planningDraftValues: Record<string, string | number | null> = {
      planificacion_prioridad: planning?.prioridad ?? null,
      planificacion_estandarizacion: planning?.estandarizacion ?? null,
      planificacion_estado_preparacion:
        planning?.estado_preparacion ?? null,
      planificacion_tiempo_estimado_dias:
        planning?.tiempo_estimado_dias ?? null,
    }

    for (const field of catalogFields[catalogType]) {
      const value =
        field.name in planningDraftValues
          ? planningDraftValues[field.name]
          : item[(field.name as keyof CatalogItem)]

      draft[field.name] =
        ["incluye", "entregables", "tecnologias"].includes(field.name) &&
        Array.isArray(value)
          ? value.join("\n")
          : typeof value === "boolean"
            ? value
            : value == null
              ? ""
              : String(value)
    }

    setEditingCatalogId(item.id ?? null)

    setCatalogDraft(draft)
  }

  const saveCategory = async (event: FormEvent) => {
    event.preventDefault()

    if (!session || !categoryDraft.trim()) return

    const saved = await runAction(
      () =>
        saveAdminCategory(session.token, null, {
          nombre: categoryDraft.trim(),
        }),

      "Categoría creada.",

      "catalogos",
    )

    if (saved) setCategoryDraft("")
  }

  const saveSubcategory = async (event: FormEvent) => {
    event.preventDefault()

    if (
      !session ||
      !subcategoryDraft.category_id ||
      !subcategoryDraft.nombre.trim()
    )
      return

    const saved = await runAction(
      () =>
        saveAdminSubcategory(session.token, null, {
          category_id: Number(subcategoryDraft.category_id),

          nombre: subcategoryDraft.nombre.trim(),
        }),

      "Subcategoría creada.",

      "catalogos",
    )

    if (saved) setSubcategoryDraft({ category_id: "", nombre: "" })
  }

  if (!session) {
    return (
      <main className="auth-shell">
        <section className="auth-story">
          <button className="auth-brand" type="button" onClick={onClose}>
            <Brand light />
          </button>
          <div className="auth-story-copy">
            <span className="kicker kicker-light">Administración</span>
            <h1>Gestiona tu operación desde un solo lugar.</h1>
            <p>Solicitudes, proyectos, pagos, agenda y contenido de tu web.</p>
          </div>
          <small>© 2026 DigitalPyme. Hecho en Perú.</small>
        </section>
        <section className="auth-form-wrap">
          <button
            className="auth-close"
            type="button"
            aria-label="Volver a la página"
            onClick={onClose}
          >
            ×
          </button>
          <form className="auth-form" onSubmit={login}>
            <span className="kicker">Acceso privado</span>
            <h2>Panel administrador</h2>
            <p>Ingresa con tu cuenta administradora.</p>
            <label>
              Correo electrónico
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              Contraseña
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error && <p className="form-status error">{error}</p>}
            <button className="button" type="submit" disabled={loginBusy}>
              {loginBusy ? "Ingresando..." : "Iniciar sesión"}
            </button>
          </form>
        </section>
      </main>
    )
  }

  const projectStatuses = [
    { key: "planificacion", label: "Planificación", color: "#64748B" },

    { key: "en_progreso", label: "En progreso", color: "#0F9D8E" },

    { key: "revision", label: "En revisión", color: "#F59E0B" },

    { key: "completado", label: "Completados", color: "#142B4A" },

    { key: "pausado", label: "Pausados", color: "#CBD5E1" },
  ]

  const projectStatusData = projectStatuses.map((status) => ({
    ...status,

    count: dashboard?.proyectos_por_estado[status.key] ?? 0,
  }))

  const projectStatusTotal = projectStatusData.reduce(
    (sum, status) => sum + status.count,
    0,
  )

  let statusChartEnd = 0

  const projectStatusGradient = projectStatusData
    .map((status) => {
      const start = statusChartEnd

      statusChartEnd +=
        projectStatusTotal > 0 ? (status.count / projectStatusTotal) * 100 : 0

      return `${status.color} ${start}% ${statusChartEnd}%`
    })
    .join(", ")

  const recentLeads = [...(dashboard?.solicitudes_recientes ?? [])]
    .sort(
      (first, second) =>
        new Date(second.created_at).getTime() -
        new Date(first.created_at).getTime(),
    )

    .slice(0, 4)

  const dashboardActions: {
    key: string
    label: string
    tab: AdminTab
    icon: IconName
    matches: string[]
  }[] = (
    [
      {
        key: "solicitud",
        label: "Solicitud",
        tab: "solicitudes" as AdminTab,
        icon: "plus" as IconName,
        matches: ["solicitud", "lead"],
      },
      {
        key: "cliente",
        label: "Cliente",
        tab: "clientes" as AdminTab,
        icon: "user" as IconName,
        matches: ["cliente", "client"],
      },
      {
        key: "cotizacion",
        label: "Cotización",
        tab: "solicitudes" as AdminTab,
        icon: "file" as IconName,
        matches: ["cotizacion", "quote"],
      },
      {
        key: "proyecto",
        label: "Proyecto",
        tab: "proyectos" as AdminTab,
        icon: "spark" as IconName,
        matches: ["proyecto", "project"],
      },
      {
        key: "pagos",
        label: "Pagos",
        tab: "pagos" as AdminTab,
        icon: "money" as IconName,
        matches: ["pago", "payment"],
      },
    ]
  ).map((quickAction) => {
    const serverActions = Array.isArray(dashboard?.acciones_rapidas)
      ? dashboard.acciones_rapidas
      : []
    const serverAction = serverActions.find((action) => {
      const description =
        typeof action === "string"
          ? action
          : Object.values(action ?? {}).filter(Boolean).join(" ")
      const normalized = description.toLocaleLowerCase("es-PE")
      return quickAction.matches.some((match) => normalized.includes(match))
    })

    return {
      ...quickAction,
      label:
        typeof serverAction === "object" &&
        serverAction !== null &&
        (serverAction.label || serverAction.nombre || serverAction.titulo)
          ? serverAction.label || serverAction.nombre || serverAction.titulo!
          : quickAction.label,
    }
  })

  const formatDashboardDate = (date: string | null | undefined) => {
    if (!date) return "Fecha por confirmar"
    const dateOnly = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    const parsedDate = dateOnly
      ? new Date(
        Number(dateOnly[1]),
        Number(dateOnly[2]) - 1,
        Number(dateOnly[3]),
      )
      : new Date(date)
    if (Number.isNaN(parsedDate.getTime())) return date
    return new Intl.DateTimeFormat("es-PE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
      .format(parsedDate)
      .replace(/\./g, "")
  }

  const dashboardProjectName = (project: AdminDashboardProject) =>
    project.nombre || "Proyecto sin nombre"

  const dashboardClientName = (project: AdminDashboardProject) =>
    typeof project.cliente === "string"
      ? project.cliente
      : project.cliente?.nombre || "Cliente sin nombre"

  const stockAlertName = (alert: AdminDashboardStockAlert) =>
    alert.nombre || alert.producto || "Producto"

  const incomeVariation = Number(dashboard?.variacion_ingresos_porcentaje)
  const incomeVariationLabel = Number.isFinite(incomeVariation)
    ? `${incomeVariation > 0 ? "+" : ""}${incomeVariation.toLocaleString("es-PE", { maximumFractionDigits: 1 })}%`
    : "Sin variación registrada"

  const serviceItems = catalogItems.filter(isServiceCatalogItem)
  const servicePlanningAlerts = serviceItems.filter(
    (service) =>
      !service.planificacion?.estado_preparacion ||
      (!service.planificacion?.tiempo_estimado_dias &&
        service.planificacion?.estado_preparacion !== "pausado"),
  ).length
  const filteredCatalogItems =
    catalogType === "servicios"
      ? serviceItems
          .filter(
            (service) =>
              matchesServiceFilter(
                serviceFilters.category,
                service.category_id,
              ) &&
              matchesServiceFilter(
                serviceFilters.priority,
                service.planificacion?.prioridad,
              ) &&
              matchesServiceFilter(
                serviceFilters.standardization,
                service.planificacion?.estandarizacion,
              ) &&
              matchesServiceFilter(
                serviceFilters.availability,
                service.planificacion?.estado_preparacion,
              ),
          )
          .sort((first, second) => {
            const priorityRank = { alta: 0, media: 1, baja: 2 }
            const firstRank =
              first.planificacion?.prioridad == null
                ? 3
                : priorityRank[first.planificacion.prioridad]
            const secondRank =
              second.planificacion?.prioridad == null
                ? 3
                : priorityRank[second.planificacion.prioridad]
            return firstRank - secondRank || first.orden - second.orden
          })
      : catalogItems

  return (
    <div className="portal-shell admin-shell">
      <aside className="portal-sidebar">
        <Brand light logoUrl={siteSettings.brand.logo_url || undefined} />
        <nav>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? "active" : ""}
              onClick={() => {
                setTab(item.id)
                setMobileNavOpen(false)
              }}
            >
              <Icon name={item.icon} size={17} />
              {item.label}
              {item.id === "pagos" && dashboard?.pagos_por_verificar ? (
                <i>{dashboard.pagos_por_verificar}</i>
              ) : null}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="account">
            <span>{session.usuario.name.slice(0, 2).toUpperCase()}</span>
            <p>
              <b>{session.usuario.name}</b>
              {session.usuario.email}
            </p>
          </div>
          <button
            className="admin-logout-button"
            type="button"
            disabled={logoutBusy}
            onClick={() => void logout()}
          >
            {logoutBusy ? "Cerrando sesión..." : "Cerrar sesión"}
          </button>
          <button type="button" onClick={onClose}>
            Volver al sitio
          </button>
        </div>
      </aside>

      <main className="portal-main">
        <header className="portal-topbar">
          <button
            className="mobile-portal-brand"
            type="button"
            onClick={onClose}
          >
            <Brand logoUrl={siteSettings.brand.logo_url || undefined} />
          </button>
          <div>
            <span>{session.usuario.name}</span>
            <button
              className="mobile-admin-logout"
              type="button"
              disabled={logoutBusy}
              onClick={() => void logout()}
            >
              {logoutBusy ? "Cerrando..." : "Cerrar sesión"}
            </button>
          </div>
        </header>
        <div className="portal-content">
          <div className="portal-heading">
            <div>
              <span>Administración</span>
              <h1>{tabs.find((item) => item.id === tab)?.label}</h1>
            </div>
            {(tab === "resumen" || tab === "agenda") && (
              <input
                aria-label="Mes"
                type="month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
              />
            )}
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
          {loading && <p>Cargando información...</p>}

          {tab === "resumen" && !dashboard && (
            <section className="portal-panel admin-dashboard-empty" aria-live="polite">
              {loading ? (
                <p>Cargando el resumen del panel...</p>
              ) : error ? (
                <>
                  <h2>No se pudo cargar el resumen</h2>
                  <p>Revisa tu conexión e inténtalo nuevamente.</p>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void refresh("resumen")}
                  >
                    Reintentar
                  </button>
                </>
              ) : (
                <>
                  <h2>Resumen no disponible</h2>
                  <p>Actualiza para consultar los datos administrativos.</p>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void refresh("resumen")}
                  >
                    Cargar resumen
                  </button>
                </>
              )}
            </section>
          )}

          {tab === "resumen" && dashboard && (
            <>
              <p className="admin-dashboard-period">
                Datos del periodo: <strong>{dashboard.periodo}</strong>
              </p>
              <div className="admin-dashboard-kpis">
                <article className="admin-kpi-card admin-kpi-featured">
                  <div>
                    <span className="card-label">Ingresos confirmados</span>
                    <span className="admin-kpi-icon">S/</span>
                  </div>
                  <strong>
                    S/ {formatCurrency(dashboard.ingresos_confirmados)}
                  </strong>
                  <p>Variación del periodo: {incomeVariationLabel}</p>
                </article>
                <article className="admin-kpi-card">
                  <span className="card-label">Solicitudes nuevas</span>
                  <strong>{dashboard.leads_nuevos}</strong>
                  <p>Solicitudes recibidas en el periodo</p>
                </article>
                <article className="admin-kpi-card">
                  <span className="card-label">Proyectos activos</span>
                  <strong>{dashboard.proyectos_en_progreso}</strong>
                  <p>{dashboard.proyectos_vencidos.length} vencidos</p>
                </article>
                <article className="admin-kpi-card">
                  <span className="card-label">Pagos pendientes</span>
                  <strong>{dashboard.pagos_pendientes}</strong>
                  <p>{dashboard.cotizaciones_pendientes} cotizaciones pendientes</p>
                </article>
              </div>

              <section className="portal-panel admin-dashboard-quick-actions">
                <div className="panel-head">
                  <div>
                    <h2>Accesos rápidos</h2>
                    <p>Ve directamente a las tareas administrativas.</p>
                  </div>
                </div>
                <div className="admin-quick-action-list">
                  {dashboardActions.map((action) => (
                    <button
                      key={action.key}
                      type="button"
                      onClick={() => setTab(action.tab)}
                    >
                      <span aria-hidden="true">
                        <Icon name={action.icon} size={15} />
                      </span>
                      {action.label}
                      <i aria-hidden="true">
                        <Icon name="arrow" size={14} />
                      </i>
                    </button>
                  ))}
                </div>
              </section>

              <div className="admin-dashboard-list-grid">
                <section className="portal-panel admin-dashboard-list-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Próximas entregas</h2>
                      <p>Proyectos con fecha de entrega cercana.</p>
                    </div>
                    <button type="button" onClick={() => setTab("proyectos")}>
                      Ver proyectos →
                    </button>
                  </div>
                  {dashboard.proximas_entregas.length === 0 ? (
                    <div className="admin-dashboard-list-empty">
                      <p>No hay entregas próximas para este periodo.</p>
                      <button type="button" onClick={() => setTab("proyectos")}>
                        Ver proyectos
                      </button>
                    </div>
                  ) : (
                    dashboard.proximas_entregas.map((project) => (
                      <article
                        className="admin-dashboard-record"
                        key={project.id}
                      >
                        <span className="admin-record-icon">
                          <Icon name="arrow" size={14} />
                        </span>
                        <div>
                          <strong>{dashboardProjectName(project)}</strong>
                          <small>{dashboardClientName(project)}</small>
                        </div>
                        <span>{formatDashboardDate(project.fecha_entrega)}</span>
                      </article>
                    ))
                  )}
                </section>

                <section className="portal-panel admin-dashboard-list-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Proyectos vencidos</h2>
                      <p>Entregas que requieren seguimiento.</p>
                    </div>
                    <button type="button" onClick={() => setTab("proyectos")}>
                      Gestionar →
                    </button>
                  </div>
                  {dashboard.proyectos_vencidos.length === 0 ? (
                    <div className="admin-dashboard-list-empty">
                      <p>No hay proyectos vencidos.</p>
                      <button type="button" onClick={() => setTab("proyectos")}>
                        Ver proyectos
                      </button>
                    </div>
                  ) : (
                    dashboard.proyectos_vencidos.map((project) => (
                      <article
                        className="admin-dashboard-record overdue"
                        key={project.id}
                      >
                        <span className="admin-record-icon">!</span>
                        <div>
                          <strong>{dashboardProjectName(project)}</strong>
                          <small>{dashboardClientName(project)}</small>
                        </div>
                        <span>{formatDashboardDate(project.fecha_entrega)}</span>
                      </article>
                    ))
                  )}
                </section>
              </div>

              <section className="portal-panel admin-recent-leads">
                <div className="panel-head">
                  <div>
                    <h2>Solicitudes recientes</h2>
                    <p>Últimos contactos recibidos desde la web.</p>
                  </div>
                  <button type="button" onClick={() => setTab("solicitudes")}>
                    Ver solicitudes →
                  </button>
                </div>
                {recentLeads.length === 0 ? (
                  <div className="admin-dashboard-list-empty">
                    <p>Aún no hay solicitudes recientes.</p>
                    <button type="button" onClick={() => setTab("solicitudes")}>
                      Abrir solicitudes
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="admin-lead-table-head">
                      <span>Cliente</span>
                      <span>Servicio</span>
                      <span>Fecha</span>
                      <span>Estado</span>
                    </div>
                    {recentLeads.map((lead) => (
                      <div className="admin-lead-table-row" key={lead.id}>
                        <span className="admin-lead-name">
                          <i>{lead.nombre.slice(0, 1).toUpperCase()}</i>
                          <b>
                            {lead.nombre}
                            <small>
                              {lead.email ?? lead.telefono ?? "Sin contacto"}
                            </small>
                          </b>
                        </span>
                        <span>{lead.servicio}</span>
                        <span>{formatDashboardDate(lead.created_at)}</span>
                        <span
                          className={`admin-lead-status status-${lead.estado}`}
                        >
                          {leadStatusLabels[lead.estado]}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </section>

              <div className="admin-dashboard-list-grid">
                <section className="portal-panel admin-dashboard-list-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Próximas reservas</h2>
                      <p>{dashboard.reservas_del_mes} reservas este mes.</p>
                    </div>
                    <button type="button" onClick={() => setTab("agenda")}>
                      Abrir agenda →
                    </button>
                  </div>
                  {dashboard.proximas_reservas.length === 0 ? (
                    <div className="admin-dashboard-list-empty">
                      <p>No hay próximas reservas.</p>
                      <button type="button" onClick={() => setTab("agenda")}>
                        Consultar agenda
                      </button>
                    </div>
                  ) : (
                    dashboard.proximas_reservas.map((reservation) => (
                      <article
                        className="admin-dashboard-record"
                        key={reservation.id}
                      >
                        <span className="admin-record-icon">
                          <Icon name="calendar" size={14} />
                        </span>
                        <div>
                          <strong>{reservation.nombre}</strong>
                          <small>
                            {reservation.email ??
                              reservation.telefono ??
                              "Sin contacto"}
                          </small>
                        </div>
                        <span>
                          {formatDashboardDate(
                            reservation.slot?.date ?? reservation.fecha ?? null,
                          )}{" "}
                          · {reservation.slot?.time ?? reservation.hora ?? ""}
                        </span>
                      </article>
                    ))
                  )}
                </section>

                <section className="portal-panel admin-dashboard-chart-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Proyectos por estado</h2>
                      <p>Distribución actual de los proyectos de clientes.</p>
                    </div>
                    <span className="admin-chart-total">
                      {projectStatusTotal} en total
                    </span>
                  </div>
                  {projectStatusTotal === 0 ? (
                    <div className="admin-chart-empty">
                      <span>
                        <Icon name="spark" size={18} />
                      </span>
                      <p>Aún no hay proyectos para mostrar.</p>
                      <button type="button" onClick={() => setTab("proyectos")}>
                        Ver proyectos
                      </button>
                    </div>
                  ) : (
                    <div className="admin-status-chart">
                      <div
                        className="admin-status-donut"
                        style={{
                          background: `conic-gradient(${projectStatusGradient})`,
                        }}
                      >
                        <div>
                          <strong>{projectStatusTotal}</strong>
                          <span>proyectos</span>
                        </div>
                      </div>
                      <div className="admin-status-legend">
                        {projectStatusData.map((status) => (
                          <div key={status.key}>
                            <i style={{ background: status.color }} />
                            <span>{status.label}</span>
                            <b>{status.count}</b>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              <div className="admin-dashboard-list-grid admin-dashboard-alerts">
                <section className="portal-panel admin-dashboard-list-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Alertas de stock</h2>
                      <p>Productos que requieren reposición o seguimiento.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("stock-servicios")}
                    >
                      Ver inventario →
                    </button>
                  </div>
                  {dashboard.inventario.alertas.length === 0 ? (
                    <div className="admin-dashboard-list-empty">
                      <p>No hay alertas de stock.</p>
                      <button
                        type="button"
                        onClick={() => setTab("stock-servicios")}
                      >
                        Ver inventario
                      </button>
                    </div>
                  ) : (
                    dashboard.inventario.alertas.map((alert) => {
                      const stock =
                        alert.stock_actual ??
                        alert.cantidad_disponible ??
                        alert.stock
                      const minimum =
                        alert.stock_minimo ??
                        alert.cantidad_minima ??
                        alert.punto_reorden
                      return (
                        <article
                          className="admin-dashboard-record overdue"
                          key={alert.id}
                        >
                          <span className="admin-record-icon">!</span>
                          <div>
                            <strong>{stockAlertName(alert)}</strong>
                            <small>
                              {stock != null
                                ? `${stock} disponibles`
                                : "Stock bajo"}
                              {minimum != null ? ` · mínimo ${minimum}` : ""}
                            </small>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab("stock-servicios")}
                          >
                            Revisar
                          </button>
                        </article>
                      )
                    })
                  )}
                </section>

                <section className="portal-panel admin-dashboard-list-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Pagos por verificar</h2>
                      <p>
                        {dashboard.pagos_pendientes} pagos pendientes en total.
                      </p>
                    </div>
                    <button type="button" onClick={() => setTab("pagos")}>
                      Revisar pagos →
                    </button>
                  </div>
                  {dashboard.pagos_por_verificar === 0 ? (
                    <div className="admin-dashboard-list-empty">
                      <p>No hay pagos por verificar.</p>
                      <button type="button" onClick={() => setTab("pagos")}>
                        Abrir pagos
                      </button>
                    </div>
                  ) : (
                    <div className="admin-payment-alert">
                      <span className="admin-record-icon">
                        <Icon name="money" size={15} />
                      </span>
                      <p>
                        <strong>{dashboard.pagos_por_verificar}</strong>
                        <small>
                          {dashboard.pagos_por_verificar === 1
                            ? "pago requiere"
                            : "pagos requieren"}{" "}
                          revisión
                        </small>
                      </p>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => setTab("pagos")}
                      >
                        Gestionar
                      </button>
                    </div>
                  )}
                </section>
              </div>

              {projectCapacity && (
                <div className="portal-panel admin-capacity-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Cupos de proyectos del mes</h2>
                      <p>
                        {projectCapacity.reserved} reservados ·{" "}
                        {projectCapacity.available} disponibles
                      </p>
                    </div>
                  </div>
                  <form
                    className="quote-fields"
                    onSubmit={(event) => void submitCapacity(event)}
                  >
                    <label>
                      Capacidad mensual
                      <input
                        type="number"
                        min={projectCapacity.reserved}
                        max="1000"
                        required
                        value={capacityDraft}
                        onChange={(event) =>
                          setCapacityDraft(event.target.value)
                        }
                      />
                    </label>
                    <button className="button" type="submit">
                      Actualizar cupos
                    </button>
                  </form>
                  {projectCapacity.alerta_pocos_cupos && (
                    <p className="form-status error">
                      Alerta: quedan pocos cupos de proyectos este mes.
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "solicitudes" && (
            <div className="portal-panel">
              <div className="panel-head">
                <div>
                  <h2>Solicitudes y cotizaciones</h2>
                  <p>
                    Actualiza el seguimiento y gestiona las propuestas de cada
                    cliente.
                  </p>
                </div>
              </div>
              {leads.length === 0 && <p>No hay solicitudes registradas.</p>}
              {leads.map((lead) => (
                <article className="payment-row" key={lead.id}>
                  <span>
                    <Icon name="message" size={15} />
                  </span>
                  <p>
                    <b>
                      {lead.nombre}
                      {lead.empresa ? ` · ${lead.empresa}` : ""}
                    </b>
                    {lead.email ?? lead.telefono ?? "Sin contacto"} ·{" "}
                    {lead.servicio} ·{" "}
                    {new Date(lead.created_at).toLocaleDateString("es-PE")}
                  </p>
                  <strong>
                    {lead.inversion_estimada == null
                      ? "A cotizar"
                      : `Estimado inicial: S/ ${formatCurrency(lead.inversion_estimada)}`}
                  </strong>
                  <select
                    aria-label={`Estado de solicitud ${lead.nombre}`}
                    value={lead.estado}
                    onChange={(event) => {
                      if (!session) return

                      void runAction(
                        async () => {
                          const updated = await updateAdminLead(
                            session.token,
                            lead.id,
                            event.target.value as AdminLead["estado"],
                          )

                          setLeads((items) =>
                            items.map((item) =>
                              item.id === updated.id
                                ? { ...item, ...updated }
                                : item,
                            ),
                          )
                        },
                        "Estado de solicitud actualizado.",
                        "solicitudes",
                      )
                    }}
                  >
                    {([
                      "nuevo",
                      "contactado",
                      "cotizado",
                      "ganado",
                      "perdido",
                    ] as AdminLead["estado"][]).map((state) => (
                      <option key={state} value={state}>
                        {leadStatusLabels[state]}
                      </option>
                    ))}
                  </select>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      setExpandedLeadId(
                        expandedLeadId === lead.id ? null : lead.id,
                      )
                    }
                  >
                    {expandedLeadId === lead.id ? "Cerrar" : "Cotizaciones"}
                  </button>
                  {!lead.client && (
                    <>
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={creatingClientAccessId === lead.id}
                        onClick={() => {
                          if (lead.email?.trim()) {
                            void createClientAccess(lead, lead.email)
                            return
                          }

                          setError("")
                          setNotice("")
                          setClientAccessEmailLeadId(lead.id)
                          setClientAccessEmail("")
                        }}
                      >
                        {creatingClientAccessId === lead.id
                          ? "Creando acceso..."
                          : "Crear acceso cliente"}
                      </button>
                      {clientAccessEmailLeadId === lead.id && (
                        <form
                          className="admin-client-access-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            void createClientAccess(lead, clientAccessEmail)
                          }}
                        >
                          <label htmlFor={`client-access-email-${lead.id}`}>
                            La solicitud no tiene correo. Ingresa el correo del
                            cliente para crear su acceso.
                          </label>
                          <input
                            id={`client-access-email-${lead.id}`}
                            type="email"
                            autoComplete="email"
                            maxLength={255}
                            required
                            value={clientAccessEmail}
                            onChange={(event) =>
                              setClientAccessEmail(event.target.value)
                            }
                          />
                          <button
                            className="button"
                            type="submit"
                            disabled={creatingClientAccessId === lead.id}
                          >
                            {creatingClientAccessId === lead.id
                              ? "Creando..."
                              : "Continuar"}
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => {
                              setClientAccessEmailLeadId(null)
                              setClientAccessEmail("")
                            }}
                          >
                            Cancelar
                          </button>
                        </form>
                      )}
                    </>
                  )}
                  {lead.client && (
                    <span className="form-status success">
                      Cuenta creada; administra su contraseña desde la pestaña
                      Clientes.
                    </span>
                  )}
                  {lead.mensaje && (
                    <p className="form-status admin-lead-notes">
                      {lead.mensaje}
                    </p>
                  )}
                  {expandedLeadId === lead.id && (
                    <div className="portal-panel">
                      <h3>Propuestas de {lead.nombre}</h3>
                      {lead.cotizaciones.map((quote) => (
                        <div className="payment-row" key={quote.id}>
                          <span>
                            <IconCheck />
                          </span>
                          <p>
                            <b>{quote.servicio}</b>
                            {quote.descripcion}
                          </p>
                          <strong>
                            {quote.estado === "borrador" &&
                            Number(quote.monto) === 0
                              ? "A cotizar"
                              : `S/ ${formatCurrency(quote.monto)}`}
                          </strong>
                          <select
                            aria-label={`Estado cotización ${quote.servicio}`}
                            value={quote.estado}
                            onChange={(event) =>
                              void changeQuoteStatus(
                                quote,
                                event.target.value as AdminQuote["estado"],
                              )
                            }
                          >
                            {([
                              "borrador",
                              "enviada",
                              "aceptada",
                              "rechazada",
                            ] as AdminQuote["estado"][]).map((state) => (
                              <option key={state} value={state}>
                                {quoteStatusLabels[state]}
                              </option>
                            ))}
                          </select>
                          {quote.estado === "borrador" && (
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => editQuote(quote)}
                            >
                              Editar precio y alcance
                            </button>
                          )}
                          {quote.estado === "enviada" && (
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() => void resendQuote(quote)}
                            >
                              Reenviar correo
                            </button>
                          )}
                        </div>
                      ))}
                      {quoteEditDraft.id !== null &&
                        lead.cotizaciones.some(
                          (quote) => quote.id === quoteEditDraft.id,
                        ) && (
                          <form
                            className="auth-form"
                            onSubmit={(event) => {
                              const quote = lead.cotizaciones.find(
                                (item) => item.id === quoteEditDraft.id,
                              )

                              if (quote) void submitQuoteEdit(event, quote)
                            }}
                          >
                            <h3>Editar cotización</h3>
                            <label>
                              Servicio
                              <input
                                required
                                maxLength={255}
                                value={quoteEditDraft.servicio}
                                onChange={(event) =>
                                  setQuoteEditDraft({
                                    ...quoteEditDraft,
                                    servicio: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Alcance del proyecto
                              <textarea
                                required
                                maxLength={5000}
                                value={quoteEditDraft.descripcion}
                                onChange={(event) =>
                                  setQuoteEditDraft({
                                    ...quoteEditDraft,
                                    descripcion: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              Monto confirmado (S/)
                              <input
                                required
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={quoteEditDraft.monto}
                                onChange={(event) =>
                                  setQuoteEditDraft({
                                    ...quoteEditDraft,
                                    monto: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <button className="button" type="submit">
                              Guardar precio y alcance
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              onClick={() =>
                                setQuoteEditDraft({
                                  id: null,
                                  servicio: "",
                                  descripcion: "",
                                  monto: "",
                                })
                              }
                            >
                              Cancelar
                            </button>
                          </form>
                        )}
                      {lead.cotizaciones.length === 0 && (
                        <p>Aún no hay cotizaciones.</p>
                      )}
                      <form
                        className="auth-form"
                        onSubmit={(event) => void submitQuote(event, lead)}
                      >
                        <h3>Nueva cotización</h3>
                        <label>
                          Servicio
                          <input
                            required
                            maxLength={255}
                            value={quoteDraft.servicio}
                            onChange={(event) =>
                              setQuoteDraft({
                                ...quoteDraft,
                                servicio: event.target.value,
                              })
                            }
                          />
                        </label>
                        <label>
                          Alcance del proyecto
                          <textarea
                            required
                            maxLength={5000}
                            value={quoteDraft.descripcion}
                            onChange={(event) =>
                              setQuoteDraft({
                                ...quoteDraft,
                                descripcion: event.target.value,
                              })
                            }
                          />
                        </label>
                        <label>
                          Monto (S/)
                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            value={quoteDraft.monto}
                            onChange={(event) =>
                              setQuoteDraft({
                                ...quoteDraft,
                                monto: event.target.value,
                              })
                            }
                          />
                        </label>
                        <button className="button" type="submit">
                          Crear cotización
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {tab === "clientes" && (
            <AdminClients token={session.token} refreshKey={clientRefreshKey} />
          )}

          {tab === "proyectos" && (
            <div className="portal-panel">
              <div className="panel-head">
                <div>
                  <h2>Proyectos de clientes</h2>
                  <p>
                    Gestiona la recepción, preparación, revisión y entrega de
                    los servicios.
                  </p>
                </div>
              </div>
              {projects.length === 0 && <p>No hay proyectos registrados.</p>}
              {projects.map((project) => (
                <article className="admin-project-entry" key={project.id}>
                  <div className="payment-row">
                    <span>
                      <Icon name="spark" size={15} />
                    </span>
                    <p>
                      <b>{project.nombre}</b>
                      {project.cotizacion?.servicio
                        ? `${project.cotizacion.servicio} · `
                        : ""}
                      {project.client?.nombre ?? "Cliente"}
                      {project.client?.empresa
                        ? ` · ${project.client.empresa}`
                        : ""}
                    </p>
                    <strong>{project.progreso}%</strong>
                    <select
                      aria-label={`Estado proyecto ${project.nombre}`}
                      value={project.estado}
                      onChange={(event) => {
                        if (!session) return

                        void runAction(
                          async () => {
                            const updated = await updateAdminProject(
                              session.token,
                              project.id,
                              {
                                estado: event.target.value,

                                progreso: project.progreso,
                              },
                            )

                            setProjects((items) =>
                              items.map((item) =>
                                item.id === updated.id ? updated : item,
                              ),
                            )
                          },
                          "Estado del proyecto actualizado.",
                          "proyectos",
                        )
                      }}
                    >
                      {[
                        "planificacion",
                        "en_progreso",
                        "revision",
                        "completado",
                        "pausado",
                      ].map((state) => (
                        <option key={state} value={state}>
                          {projectStatusLabels[state] ?? state.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                    <label>
                      Progreso
                      <input
                        aria-label={`Progreso ${project.nombre}`}
                        type="number"
                        min="0"
                        max="100"
                        value={project.progreso}
                        onChange={(event) => {
                          const progreso = Number(event.target.value)

                          setProjects((items) =>
                            items.map((item) =>
                              item.id === project.id
                                ? { ...item, progreso }
                                : item,
                            ),
                          )
                        }}
                        onBlur={() => {
                          if (!session) return

                          const latest = projects.find(
                            (item) => item.id === project.id,
                          )

                          if (latest)
                            void runAction(
                              () =>
                                updateAdminProject(session.token, project.id, {
                                  estado: latest.estado,
                                  progreso: latest.progreso,
                                }),
                              "Progreso del proyecto actualizado.",
                              "proyectos",
                            )
                        }}
                      />
                    </label>
                  </div>
                  {session && (
                    <ProjectFulfillmentCard
                      token={session.token}
                      project={project}
                      onUpdated={(updated) =>
                        setProjects((items) =>
                          items.map((item) =>
                            item.id === updated.id ? updated : item,
                          ),
                        )
                      }
                    />
                  )}
                </article>
              ))}
            </div>
          )}

          {tab === "agenda" && (
            <>
              <div className="portal-panel">
                <div className="panel-head">
                  <div>
                    <h2>Reservas de agenda</h2>
                    <p>Reservas activas del mes seleccionado.</p>
                  </div>
                </div>
                {reservations.length === 0 && (
                  <p>No hay reservas activas este mes.</p>
                )}
                {reservations.map((reservation) => (
                  <div className="payment-row" key={reservation.id}>
                    <span>
                      <Icon name="clock" size={15} />
                    </span>
                    <p>
                      <b>{reservation.nombre}</b>
                      {reservation.email ??
                        reservation.telefono ??
                        "Sin contacto"}
                    </p>
                    <strong>
                      {new Date(
                        `${reservation.slot.date}T00:00:00`,
                      ).toLocaleDateString("es-PE")}{" "}
                      · {reservation.slot.time.slice(0, 5)}
                    </strong>
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => {
                        if (
                          session &&
                          window.confirm(
                            "¿Cancelar esta reserva y liberar el horario?",
                          )
                        ) {
                          void runAction(
                            () =>
                              cancelAdminReservation(
                                session.token,
                                reservation.id,
                              ),
                            "Reserva cancelada y horario liberado.",
                            "agenda",
                          )
                        }
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                ))}
              </div>
              <div className="portal-panel">
                <div className="panel-head">
                  <div>
                    <h2>Horarios disponibles</h2>
                    <p>Configura capacidad y disponibilidad de la agenda.</p>
                  </div>
                </div>
                <form
                  className="quote-fields"
                  onSubmit={(event) => void submitSlot(event)}
                >
                  <label>
                    Fecha
                    <input
                      type="date"
                      required
                      min={localDate()}
                      value={slotDraft.date}
                      onChange={(event) =>
                        setSlotDraft({ ...slotDraft, date: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Hora
                    <select
                      value={slotDraft.time}
                      onChange={(event) =>
                        setSlotDraft({ ...slotDraft, time: event.target.value })
                      }
                    >
                      {["09:00", "10:30", "15:00", "16:30"].map((time) => (
                        <option key={time}>{time}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Capacidad
                    <input
                      type="number"
                      min="1"
                      max="100"
                      required
                      value={slotDraft.capacity}
                      onChange={(event) =>
                        setSlotDraft({
                          ...slotDraft,
                          capacity: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Horario activo
                    <input
                      type="checkbox"
                      checked={slotDraft.active}
                      onChange={(event) =>
                        setSlotDraft({
                          ...slotDraft,
                          active: event.target.checked,
                        })
                      }
                    />
                  </label>
                  <button className="button" type="submit">
                    Guardar horario
                  </button>
                </form>
                {slots.map((slot) => (
                  <div className="payment-row" key={slot.id}>
                    <span>
                      <Icon name="clock" size={15} />
                    </span>
                    <p>
                      <b>
                        {new Date(`${slot.date}T00:00:00`).toLocaleDateString(
                          "es-PE",
                        )}{" "}
                        · {slot.time.slice(0, 5)}
                      </b>
                      {slot.active ? "Activo" : "Inactivo"}
                    </p>
                    <strong>
                      {slot.available} / {slot.capacity} disponibles
                    </strong>
                    <button
                      type="button"
                      onClick={() =>
                        setSlotDraft({
                          date: slot.date,

                          time: slot.time.slice(0, 5),

                          capacity: String(slot.capacity),

                          active: slot.active,
                        })
                      }
                    >
                      Editar horario
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "pagos" && (
            <div className="portal-panel">
              <div className="panel-head">
                <div>
                  <h2>Pagos y comprobantes</h2>
                  <p>
                    Verifica comprobantes de transferencias y pagos manuales por
                    Yape/Plin.
                  </p>
                </div>
              </div>
              {payments.length === 0 && <p>No hay pagos registrados.</p>}
              {payments.map((payment) => (
                <div className="payment-row" key={payment.id}>
                  <span>
                    <Icon name="money" size={15} />
                  </span>
                  <p>
                    <b>
                      {payment.project.nombre} · {payment.project.client.nombre}
                    </b>
                    {payment.milestone?.titulo ?? "Proyecto completo"} ·{" "}
                    {payment.method === "card"
                      ? "Tarjeta"
                      : payment.method === "yape_plin"
                        ? "Yape/Plin"
                        : "Transferencia"}{" "}
                    · {payment.status.replace(/_/g, " ")}
                  </p>
                  <strong>S/ {formatCurrency(payment.amount)}</strong>
                  {payment.receipt && (
                    <button
                      type="button"
                      disabled={downloadingId === payment.receipt.id}
                      onClick={() => void downloadReceipt(payment)}
                    >
                      {downloadingId === payment.receipt.id
                        ? "Descargando..."
                        : "Ver comprobante"}
                    </button>
                  )}
                  {payment.status === "comprobante_enviado" && (
                    <>
                      <button
                        className="button"
                        type="button"
                        onClick={() => void verifyPayment(payment)}
                      >
                        Verificar y generar recibo
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() =>
                          session &&
                          void runAction(
                            () =>
                              updateAdminPayment(
                                session.token,
                                payment.id,
                                "rechazado",
                              ),
                            "Pago rechazado.",
                            "pagos",
                          )
                        }
                      >
                        Rechazar
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "logistica" && <AdminLogistics token={session.token} />}

          {tab === "stock-servicios" && (
            <AdminServiceStock token={session.token} />
          )}

          {tab === "carritos-servicios" && (
            <AdminServiceCartSessions token={session.token} />
          )}

          {tab === "configuracion" && (
            <form
              className="portal-panel auth-form admin-settings-form"
              onSubmit={(event) => void submitSiteSettings(event)}
            >
              <div className="panel-head">
                <div>
                  <h2>SEO y URL pública</h2>
                  <p>
                    Edita los metadatos de la página de inicio y su URL
                    amigable.
                  </p>
                </div>
              </div>
              <label>
                Título SEO
                <input
                  required
                  maxLength={70}
                  value={siteSettings.seo.title}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      seo: { ...siteSettings.seo, title: event.target.value },
                    })
                  }
                />
              </label>
              <label>
                Meta descripción
                <textarea
                  required
                  maxLength={160}
                  value={siteSettings.seo.description}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      seo: {
                        ...siteSettings.seo,
                        description: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label>
                Slug de inicio
                <input
                  maxLength={100}
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  placeholder="dejar vacío para usar /"
                  value={siteSettings.seo.slug ?? ""}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      seo: { ...siteSettings.seo, slug: event.target.value },
                    })
                  }
                />
                <small>
                  Solo minúsculas, números y guiones. El servidor frontal debe
                  reescribir esa ruta a la SPA.
                </small>
              </label>
              <label>
                Imagen Open Graph (URL pública)
                <input
                  type="url"
                  value={siteSettings.seo.og_image}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      seo: {
                        ...siteSettings.seo,
                        og_image: event.target.value,
                      },
                    })
                  }
                />
              </label>

              <div className="panel-head">
                <div>
                  <h2>Marca y tema</h2>
                  <p>
                    El tema inicial conserva los colores actuales de
                    DigitalPyme.
                  </p>
                </div>
              </div>
              <label>
                Logo (URL de imagen)
                <input
                  type="url"
                  value={siteSettings.brand.logo_url}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      brand: { logo_url: event.target.value },
                    })
                  }
                />
              </label>
              <div className="panel-head">
                <div>
                  <h2>Datos de contacto</h2>
                  <p>
                    El número se muestra públicamente y se usa en los enlaces de
                    WhatsApp.
                  </p>
                </div>
              </div>
              <label>
                WhatsApp público
                <input
                  type="tel"
                  inputMode="tel"
                  pattern="\+?[1-9][0-9]{7,14}"
                  placeholder="+51XXXXXXXXX"
                  value={siteSettings.contact.whatsapp_phone ?? ""}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      contact: {
                        ...siteSettings.contact,
                        whatsapp_phone: event.target.value || null,
                      },
                    })
                  }
                />
                <small>
                  Incluye el código de país, por ejemplo +51 seguido del número.
                  Déjalo vacío para ocultar el acceso a WhatsApp.
                </small>
              </label>
              <div className="admin-color-fields">
                {([
                  ["dark", "Azul profundo"],

                  ["lime", "Ámbar CTA"],

                  ["cream", "Fondo base"],
                ] as const).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="color"
                      value={siteSettings.theme[key]}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,
                          theme: {
                            ...siteSettings.theme,
                            [key]: event.target.value,
                          },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <label>
                Tipografía de texto
                <select
                  value={siteSettings.theme.font_sans}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      theme: {
                        ...siteSettings.theme,
                        font_sans: event.target.value,
                      },
                    })
                  }
                >
                  {["Manrope", "DM Sans", "Inter", "Lato", "Montserrat"].map(
                    (font) => (
                      <option key={font}>{font}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Tipografía de títulos
                <select
                  value={siteSettings.theme.font_display}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      theme: {
                        ...siteSettings.theme,
                        font_display: event.target.value,
                      },
                    })
                  }
                >
                  {[
                    "Playfair Display",
                    "DM Serif Display",
                    "Georgia",
                    "Inter",
                    "Lato",
                    "Manrope",
                    "Montserrat",
                  ].map((font) => (
                    <option key={font}>{font}</option>
                  ))}
                </select>
              </label>

              <div className="panel-head">
                <div>
                  <h2>Modalidad y cobertura</h2>
                  <p>
                    La modalidad define cómo se atienden los servicios
                    digitales. Las zonas de envío aplican a tiendas en línea.
                  </p>
                </div>
              </div>
              <label>
                Modalidad de servicios digitales
                <select
                  value={siteSettings.coverage.digital_mode}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,

                      coverage: {
                        ...siteSettings.coverage,
                        digital_mode: event.target
                          .value as SiteSettings["coverage"]["digital_mode"],
                      },
                    })
                  }
                >
                  <option value="virtual_presencial_lima">
                    Virtual en Perú y presencial en Lima
                  </option>
                  <option value="virtual">Virtual en todo el Perú</option>
                </select>
              </label>
              <h3>Zonas de envío para tiendas en línea</h3>
              <p>
                Configura el costo base del envío estándar por ubicación y el
                plazo referencial. Express y same-day suman la diferencia de su
                tarifa frente a la estándar. Estas opciones se consultan en{" "}
                <code>/api/cobertura</code>.
              </p>
              {siteSettings.coverage.shipping_zones.map((zone, index) => (
                <div
                  className="admin-zone-row"
                  key={`${index}-${zone.location}`}
                >
                  <label>
                    Ubicación
                    <input
                      required
                      maxLength={120}
                      value={zone.location}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,

                          coverage: {
                            ...siteSettings.coverage,

                            shipping_zones:
                              siteSettings.coverage.shipping_zones.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, location: event.target.value }
                                    : item,
                              ),
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Base estándar (S/)
                    <input
                      type="number"
                      min="0"
                      max="999999"
                      step="0.01"
                      required
                      value={zone.fee}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,

                          coverage: {
                            ...siteSettings.coverage,

                            shipping_zones:
                              siteSettings.coverage.shipping_zones.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, fee: event.target.value }
                                    : item,
                              ),
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Plazo (días)
                    <input
                      type="number"
                      min="0"
                      max="365"
                      value={zone.delivery_days ?? ""}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,

                          coverage: {
                            ...siteSettings.coverage,

                            shipping_zones:
                              siteSettings.coverage.shipping_zones.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? {
                                        ...item,
                                        delivery_days:
                                          event.target.value === ""
                                            ? null
                                            : Number(event.target.value),
                                      }
                                    : item,
                              ),
                          },
                        })
                      }
                    />
                  </label>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      setSiteSettings({
                        ...siteSettings,

                        coverage: {
                          ...siteSettings.coverage,
                          shipping_zones:
                            siteSettings.coverage.shipping_zones.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                        },
                      })
                    }
                  >
                    Quitar zona
                  </button>
                </div>
              ))}
              <button
                className="button button-secondary"
                type="button"
                onClick={addShippingZone}
              >
                Agregar zona de envío
              </button>

              <h3>Opciones de envío</h3>
              <p>
                Tarifas y tiempos de envío de la tienda en línea. Same-day solo
                se ofrece para Lima.
              </p>
              {siteSettings.coverage.shipping_methods.map((method, index) => (
                <div className="admin-zone-row" key={method.key}>
                  <label>
                    {method.nombre} · Costo (S/)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={method.cost}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,

                          coverage: {
                            ...siteSettings.coverage,
                            shipping_methods:
                              siteSettings.coverage.shipping_methods.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, cost: event.target.value }
                                    : item,
                              ),
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Tiempo estimado (días)
                    <input
                      type="number"
                      min="0"
                      max="365"
                      value={method.delivery_days}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,

                          coverage: {
                            ...siteSettings.coverage,
                            shipping_methods:
                              siteSettings.coverage.shipping_methods.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? {
                                        ...item,
                                        delivery_days: Number(
                                          event.target.value,
                                        ),
                                      }
                                    : item,
                              ),
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Disponible
                    <select
                      value={String(method.enabled)}
                      onChange={(event) =>
                        setSiteSettings({
                          ...siteSettings,

                          coverage: {
                            ...siteSettings.coverage,
                            shipping_methods:
                              siteSettings.coverage.shipping_methods.map(
                                (item, itemIndex) =>
                                  itemIndex === index
                                    ? {
                                        ...item,
                                        enabled: event.target.value === "true",
                                      }
                                    : item,
                              ),
                          },
                        })
                      }
                    >
                      <option value="true">Sí</option>
                      <option value="false">No</option>
                    </select>
                  </label>
                </div>
              ))}
              <label>
                Envío gratis desde (S/)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={siteSettings.coverage.free_shipping_threshold}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,

                      coverage: {
                        ...siteSettings.coverage,
                        free_shipping_threshold: event.target.value,
                      },
                    })
                  }
                />
              </label>

              <div className="panel-head">
                <div>
                  <h2>Garantía y términos</h2>
                  <p>
                    Textos informativos editables; confirma las condiciones
                    aplicables en cada propuesta.
                  </p>
                </div>
              </div>
              <label>
                Borrador de política de privacidad
                <textarea
                  maxLength={10000}
                  value={siteSettings.legal.privacy ?? ""}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      legal: {
                        ...siteSettings.legal,
                        privacy: event.target.value || null,
                      },
                    })
                  }
                />
                <small>
                  Completa y revisa el texto antes de publicarlo. El enlace solo
                  aparece cuando hay contenido.
                </small>
              </label>
              <label>
                Publicar política de privacidad
                <input
                  type="checkbox"
                  checked={siteSettings.legal.privacy_published}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      legal: {
                        ...siteSettings.legal,
                        privacy_published: event.target.checked,
                      },
                    })
                  }
                />
                <small>
                  Al activarlo, el borrador se mostrará en el pie de página.
                  Verifica identidad legal, proveedores y plazos antes de
                  publicarlo.
                </small>
              </label>
              <label>
                Garantía y devoluciones
                <textarea
                  maxLength={5000}
                  value={siteSettings.legal.warranty}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      legal: {
                        ...siteSettings.legal,
                        warranty: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label>
                Política de devoluciones para pedidos físicos
                <textarea
                  maxLength={5000}
                  value={siteSettings.legal.returns}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      legal: {
                        ...siteSettings.legal,
                        returns: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label>
                Cambios, cancelaciones y reembolsos de servicios digitales
                <textarea
                  maxLength={5000}
                  value={siteSettings.legal.service_changes}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      legal: {
                        ...siteSettings.legal,
                        service_changes: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label>
                Términos de contratación
                <textarea
                  maxLength={5000}
                  value={siteSettings.legal.terms}
                  onChange={(event) =>
                    setSiteSettings({
                      ...siteSettings,
                      legal: {
                        ...siteSettings.legal,
                        terms: event.target.value,
                      },
                    })
                  }
                />
              </label>

              <button className="button" type="submit">
                Guardar configuración
              </button>
            </form>
          )}

          {tab === "catalogos" && (
            <div className="portal-panel">
              <div className="panel-head">
                <div>
                  <h2>Contenido de la web</h2>
                  <p>
                    Administra servicios, proyectos del portafolio y testimonios
                    publicados.
                  </p>
                </div>
                <button
                  className="button"
                  type="button"
                  onClick={newCatalogItem}
                >
                  Nuevo elemento
                </button>
                <select
                  aria-label="Tipo de contenido"
                  value={catalogType}
                  onChange={(event) => {
                    setCatalogType(event.target.value as AdminCatalogType)

                    setEditingCatalogId(null)

                    setCatalogDraft({ activo: true, orden: "1" })
                  }}
                >
                  <option value="servicios">Servicios</option>
                  <option value="portafolio">Portafolio</option>
                  <option value="testimonios">Testimonios</option>
                </select>
              </div>
              {catalogType === "servicios" && (
                <div className="quote-fields">
                  <div className="panel-head">
                    <div>
                      <h3>Almacenamiento inteligente</h3>
                      <p>
                        Clasifica, prioriza y revisa disponibilidad y plazos
                        estimados de cada servicio.
                      </p>
                    </div>
                  </div>
                  <label>
                    Categoría o línea
                    <select
                      value={serviceFilters.category}
                      onChange={(event) =>
                        setServiceFilters({
                          ...serviceFilters,
                          category: event.target.value,
                        })
                      }
                    >
                      <option value="">Todas las categorías</option>
                      <option value="none">Sin categoría</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Prioridad
                    <select
                      value={serviceFilters.priority}
                      onChange={(event) =>
                        setServiceFilters({
                          ...serviceFilters,
                          priority: event.target.value,
                        })
                      }
                    >
                      <option value="">Todas las prioridades</option>
                      <option value="none">Sin definir</option>
                      <option value="alta">Alta</option>
                      <option value="media">Media</option>
                      <option value="baja">Baja</option>
                    </select>
                  </label>
                  <label>
                    Estandarización
                    <select
                      value={serviceFilters.standardization}
                      onChange={(event) =>
                        setServiceFilters({
                          ...serviceFilters,
                          standardization: event.target.value,
                        })
                      }
                    >
                      <option value="">Todos los niveles</option>
                      <option value="none">Sin definir</option>
                      <option value="plantilla">Base lista</option>
                      <option value="a_medida">A medida</option>
                    </select>
                  </label>
                  <label>
                    Disponibilidad
                    <select
                      value={serviceFilters.availability}
                      onChange={(event) =>
                        setServiceFilters({
                          ...serviceFilters,
                          availability: event.target.value,
                        })
                      }
                    >
                      <option value="">Todos los estados</option>
                      <option value="none">Sin definir</option>
                      <option value="disponible">Disponible</option>
                      <option value="en_preparacion">En preparación</option>
                      <option value="pausado">Pausado</option>
                    </select>
                  </label>
                  {servicePlanningAlerts > 0 && (
                    <p className="form-status" role="status">
                      {servicePlanningAlerts} servicio
                      {servicePlanningAlerts === 1 ? "" : "s"} sin
                      disponibilidad o plazo definidos. Completa su ficha para
                      revisar esos pendientes.
                    </p>
                  )}
                </div>
              )}
              <form
                className="auth-form"
                onSubmit={(event) => void submitCatalogItem(event)}
              >
                <h3>
                  {editingCatalogId === null
                    ? "Añadir elemento"
                    : "Editar elemento"}
                </h3>
                {catalogFields[catalogType].map((field) => (
                  <label key={field.name}>
                    {field.label}
                    {field.type === "checkbox" ? (
                      <input
                        type="checkbox"
                        checked={Boolean(catalogDraft[field.name])}
                        onChange={(event) =>
                          setCatalogDraft({
                            ...catalogDraft,
                            [field.name]: event.target.checked,
                          })
                        }
                      />
                    ) : field.type === "textarea" ? (
                      <textarea
                        required={
                          ![
                            "descripcion",
                            "descripcion_larga",
                            "incluye",
                            "desafio",
                            "solucion",
                            "entregables",
                            "tecnologias",
                          ].includes(field.name)
                        }
                        value={String(catalogDraft[field.name] ?? "")}
                        onChange={(event) =>
                          setCatalogDraft({
                            ...catalogDraft,
                            [field.name]: event.target.value,
                          })
                        }
                      />
                    ) : field.type === "select" ? (
                      <select
                        value={String(catalogDraft[field.name] ?? "")}
                        onChange={(event) =>
                          setCatalogDraft({
                            ...catalogDraft,

                            [field.name]: event.target.value,

                            ...(field.name === "category_id"
                              ? { subcategory_id: "" }
                              : {}),
                          })
                        }
                      >
                        <option value="">Sin asignar</option>
                        {field.name === "etiqueta" &&
                          ["Nuevo", "Más vendido", "-20%", "Destacado"].map(
                            (tag) => (
                              <option key={tag} value={tag}>
                                {tag}
                              </option>
                            ),
                          )}
                        {field.name === "category_id" &&
                          categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.nombre}
                            </option>
                          ))}
                        {field.name === "subcategory_id" &&
                          categories
                            .flatMap((category) => category.subcategories ?? [])

                            .filter(
                              (subcategory) =>
                                !catalogDraft.category_id ||
                                subcategory.category_id ===
                                  Number(catalogDraft.category_id),
                            )

                            .map((subcategory) => (
                              <option
                                key={subcategory.id}
                                value={subcategory.id}
                              >
                                {subcategory.nombre}
                              </option>
                            ))}
                        {field.name === "planificacion_prioridad" &&
                          Object.entries(servicePriorityLabels).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        {field.name === "planificacion_estandarizacion" &&
                          Object.entries(serviceStandardizationLabels).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        {field.name === "planificacion_estado_preparacion" &&
                          Object.entries(serviceAvailabilityLabels).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        {field.name === "related_service_id" &&
                          adminServices.map((service) => (
                            <option
                              key={service.id ?? service.nombre}
                              value={service.id}
                            >
                              {service.nombre}
                            </option>
                          ))}
                      </select>
                    ) : (
                      <input
                        type={field.type === "number" ? "number" : "text"}
                        required={
                          ![
                            "precio_desde",
                            "orden",
                            "imagen_alt",
                            "slug",
                            "planificacion_tiempo_estimado_dias",
                          ].includes(field.name)
                        }
                        min={
                          field.name === "planificacion_tiempo_estimado_dias"
                            ? 1
                            : field.type === "number"
                              ? 0
                              : undefined
                        }
                        step={
                          field.name === "precio_desde"
                            ? "0.01"
                            : field.type === "number"
                              ? "1"
                              : undefined
                        }
                        value={String(catalogDraft[field.name] ?? "")}
                        onChange={(event) =>
                          setCatalogDraft({
                            ...catalogDraft,
                            [field.name]: event.target.value,
                          })
                        }
                      />
                    )}
                  </label>
                ))}
                <div className="quote-nav">
                  {editingCatalogId !== null && (
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => {
                        setEditingCatalogId(null)
                        setCatalogDraft({})
                      }}
                    >
                      Cancelar edición
                    </button>
                  )}
                  <button className="button" type="submit">
                    Guardar
                  </button>
                </div>
              </form>
              {filteredCatalogItems.map((item) => (
                <div className="payment-row" key={item.id}>
                  <span>
                    <Icon name="file" size={15} />
                  </span>
                  <p>
                    <b>
                      {String(
                        ("nombre" in item ? item.nombre : null) ??
                          ("autor" in item ? item.autor : null) ??
                          ("contenido" in item ? item.contenido : ""),
                      )}
                    </b>
                    {"categoria" in item
                      ? item.categoria
                      : item.activo
                        ? "Publicado"
                        : "Oculto"}
                    {isServiceCatalogItem(item) && (
                      <>
                        <br />
                        <small>
                          {categories.find(
                            (category) => category.id === item.category_id,
                          )?.nombre ?? "Sin categoría"}
                          {" · Prioridad "}
                          {item.planificacion?.prioridad
                            ? servicePriorityLabels[
                                item.planificacion.prioridad
                              ]
                            : "sin definir"}
                          {" · "}
                          {item.planificacion?.estandarizacion
                            ? serviceStandardizationLabels[
                                item.planificacion.estandarizacion
                              ]
                            : "Nivel sin definir"}
                          {" · "}
                          {item.planificacion?.estado_preparacion
                            ? serviceAvailabilityLabels[
                                item.planificacion.estado_preparacion
                              ]
                            : "Disponibilidad sin definir"}
                          {" · Plazo "}
                          {item.planificacion?.tiempo_estimado_dias
                            ? `${item.planificacion.tiempo_estimado_dias} días`
                            : "por definir"}
                          {(!item.planificacion?.tiempo_estimado_dias &&
                            item.planificacion?.estado_preparacion !==
                              "pausado") ||
                          !item.planificacion?.estado_preparacion ? (
                            <>
                              <br />
                              <span>
                                Alerta: revisa la disponibilidad o define el
                                plazo estimado.
                              </span>
                            </>
                          ) : null}
                        </small>
                      </>
                    )}
                  </p>
                  <strong>
                    {"precio_desde" in item && item.precio_desde != null
                      ? `S/ ${formatCurrency(item.precio_desde)}`
                      : `#${item.orden}`}
                  </strong>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => editCatalogItem(item)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        session &&
                        item.id != null &&
                        window.confirm("¿Eliminar este elemento?")
                      ) {
                        void runAction(
                          () =>
                            deleteAdminCatalogItem(
                              session.token,
                              catalogType,
                              item.id as number,
                            ),
                          "Elemento eliminado.",
                          "catalogos",
                        )
                      }
                    }}
                  >
                    Eliminar
                  </button>
                </div>
              ))}
              <div className="portal-panel">
                <div className="panel-head">
                  <div>
                    <h2>Categorías y subcategorías</h2>
                    <p>
                      Organiza los servicios en niveles; puedes asignarlos al
                      editar cada servicio.
                    </p>
                  </div>
                </div>
                <form
                  className="quote-fields"
                  onSubmit={(event) => void saveCategory(event)}
                >
                  <label>
                    <span>Nueva categoría</span>
                    <input
                      required
                      maxLength={120}
                      value={categoryDraft}
                      onChange={(event) => setCategoryDraft(event.target.value)}
                    />
                  </label>
                  <button className="button" type="submit">
                    Añadir categoría
                  </button>
                </form>
                <form
                  className="quote-fields"
                  onSubmit={(event) => void saveSubcategory(event)}
                >
                  <label>
                    <span>Categoría</span>
                    <select
                      required
                      value={subcategoryDraft.category_id}
                      onChange={(event) =>
                        setSubcategoryDraft({
                          ...subcategoryDraft,
                          category_id: event.target.value,
                        })
                      }
                    >
                      <option value="">Selecciona una categoría</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Nueva subcategoría</span>
                    <input
                      required
                      maxLength={120}
                      value={subcategoryDraft.nombre}
                      onChange={(event) =>
                        setSubcategoryDraft({
                          ...subcategoryDraft,
                          nombre: event.target.value,
                        })
                      }
                    />
                  </label>
                  <button className="button" type="submit">
                    Añadir subcategoría
                  </button>
                </form>
                {categories.map((category) => (
                  <div className="payment-row" key={category.id}>
                    <span>•</span>
                    <p>
                      <b>{category.nombre}</b>
                      {(category.subcategories ?? [])
                        .map((subcategory) => subcategory.nombre)
                        .join(" · ") || "Sin subcategorías"}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          session &&
                          window.confirm(
                            "¿Eliminar esta categoría y sus subcategorías? Los servicios conservarán el resto de sus datos.",
                          )
                        ) {
                          void runAction(
                            () =>
                              deleteAdminCategory(session.token, category.id),
                            "Categoría eliminada.",
                            "catalogos",
                          )
                        }
                      }}
                    >
                      Eliminar
                    </button>
                    {(category.subcategories ?? []).map((subcategory) => (
                      <button
                        key={subcategory.id}
                        type="button"
                        onClick={() => {
                          if (
                            session &&
                            window.confirm(
                              `¿Eliminar la subcategoría "${subcategory.nombre}"?`,
                            )
                          ) {
                            void runAction(
                              () =>
                                deleteAdminSubcategory(
                                  session.token,
                                  subcategory.id,
                                ),
                              "Subcategoría eliminada.",
                              "catalogos",
                            )
                          }
                        }}
                      >
                        Quitar {subcategory.nombre}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
              <div className="portal-panel">
                <div className="panel-head">
                  <div>
                    <h2>Reseñas pendientes y publicadas</h2>
                    <p>
                      Solo las aprobadas aparecen en la página pública del
                      servicio.
                    </p>
                  </div>
                </div>
                {reviews.length === 0 && <p>Aún no hay reseñas recibidas.</p>}
                {reviews.map((review) => (
                  <div className="payment-row" key={review.id}>
                    <span aria-label={`${review.calificacion} de 5 estrellas`}>
                      {"★".repeat(review.calificacion)}
                      {"☆".repeat(5 - review.calificacion)}
                    </span>
                    <p>
                      <b>
                        {review.titulo ||
                          review.service?.nombre ||
                          review.nombre}
                      </b>
                      {review.nombre} · {review.service?.nombre}:{" "}
                      {review.comentario}
                    </p>
                    <strong>
                      {review.aprobada ? "Publicada" : "Pendiente"}
                    </strong>
                    <button
                      type="button"
                      onClick={() => {
                        if (session)
                          void runAction(
                            () =>
                              moderateAdminReview(
                                session.token,
                                review.id,
                                !review.aprobada,
                              ),
                            review.aprobada
                              ? "Reseña ocultada."
                              : "Reseña aprobada.",
                            "catalogos",
                          )
                      }}
                    >
                      {review.aprobada ? "Ocultar" : "Aprobar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (session && window.confirm("¿Eliminar esta reseña?"))
                          void runAction(
                            () => deleteAdminReview(session.token, review.id),
                            "Reseña eliminada.",
                            "catalogos",
                          )
                      }}
                    >
                      Eliminar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        {mobileNavOpen && (
          <div
            className="portal-mobile-sheet"
            role="dialog"
            aria-label="Todas las secciones de administración"
          >
            <div className="portal-mobile-sheet-head">
              <strong>Secciones del panel</strong>
              <button
                type="button"
                aria-label="Cerrar menú de secciones"
                onClick={() => setMobileNavOpen(false)}
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="portal-mobile-sheet-grid">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={tab === item.id ? "active" : ""}
                  onClick={() => {
                    setTab(item.id)
                    setMobileNavOpen(false)
                  }}
                >
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {item.id === "pagos" && dashboard?.pagos_por_verificar ? (
                    <span className="portal-mobile-nav-badge">
                      {dashboard.pagos_por_verificar}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>
        )}
        <nav className="portal-mobile-nav" aria-label="Navegación móvil">
          {tabs
            .filter((item) =>
              ["resumen", "solicitudes", "proyectos", "pagos"].includes(item.id),
            )
            .map((item) => (
              <button
                key={item.id}
                type="button"
                className={!mobileNavOpen && tab === item.id ? "active" : ""}
                onClick={() => {
                  setTab(item.id)
                  setMobileNavOpen(false)
                }}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
                {item.id === "pagos" && dashboard?.pagos_por_verificar ? (
                  <span className="portal-mobile-nav-badge">
                    {dashboard.pagos_por_verificar}
                  </span>
                ) : null}
              </button>
            ))}
          <button
            type="button"
            className={
              mobileNavOpen ||
              !["resumen", "solicitudes", "proyectos", "pagos"].includes(tab)
                ? "active"
                : ""
            }
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            <Icon name={mobileNavOpen ? "x" : "menu"} size={17} />
            <span>Más ({tabs.length})</span>
          </button>
        </nav>
      </main>
    </div>
  )
}

function IconCheck() {
  return <Icon name="check" size={14} />
}

export default AdminPortal
