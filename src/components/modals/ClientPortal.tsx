import React, { useEffect, useRef, useState } from "react"
import Brand from "../common/Brand"
import Icon from "../common/Icon"
import ClientStoreOrders from "../../ClientStoreOrders"
import {
  adminLogin,
  approveProjectMilestone,
  changeClientPassword,
  clientLogin,
  clientLogout,
  createClientServiceRequest,
  downloadClientPaymentReceipt,
  downloadProjectFile,
  getClientPaymentOptions,
  getClientProject,
  getClientProjects,
  getClientQuotes,
  registerClient,
  respondToClientQuote,
  respondToProjectDelivery,
  submitClientTransfer,
  uploadTransferReceipt,
  type ClientPaymentOptions,
  type ClientQuote,
  type ClientQuoteResponse,
  type ClientProject,
  type ClientSession,
  type ProjectFile,
  type ProjectPayment,
  type ProjectServiceRequest,
  SESSION_EXPIRED_EVENT,
} from "../../lib/api"
import { formatCurrency } from "../../constants/siteData"
import { useScrollLock } from "../../hooks/useScrollLock"

export type PortalTab = "resumen" | "cotizaciones" | "proyecto" | "pagos" | "archivos" | "pedidos" | "cuenta"
export type CheckoutDemoMethod = "card" | "paypal" | "yape"
export type CheckoutDemoTarget = { label: string; amount: number }
type TransferMethod = "bank_transfer" | "yape_plin"
type TransferTarget = CheckoutDemoTarget & { milestoneId?: number }
type TransferSubmission = {
  method: TransferMethod
  operationNumber: string
  file: File
}
type PortalActivityItem = {
  id: string
  title: string
  detail: string
  date: string | null
  status?: string
}

function formatPortalDate(value: string | null | undefined): string {
  if (!value) return "Fecha no disponible"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Fecha no disponible"
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

function formatClientProjectName(value: string): string {
  return value.replace(/^p[aá]gina\s+web$/i, "Página web")
}

function restoreClientSession(): ClientSession | null {
  try {
    localStorage.removeItem("digitalpyme.client.token")
    localStorage.removeItem("digitalpyme.client.user")
    const token = sessionStorage.getItem("digitalpyme.client.token")
    const usuario = sessionStorage.getItem("digitalpyme.client.user")
    if (!token || !usuario) return null
    return { token, usuario: JSON.parse(usuario) as ClientSession["usuario"] }
  } catch {
    return null
  }
}

function PortalSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="portal-skeleton" role="status" aria-label="Cargando información">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}

export function ProjectPaymentDemo({
  target,
  method,
  notice,
  onMethodChange,
  onSimulate,
  onClose,
}: {
  target: CheckoutDemoTarget
  method: CheckoutDemoMethod
  notice: string
  onMethodChange: (method: CheckoutDemoMethod) => void
  onSimulate: () => void
  onClose: () => void
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose])

  const methods: { id: CheckoutDemoMethod; label: string; detail: string }[] = [
    {
      id: "card",
      label: "Tarjeta de crédito o débito",
      detail: "Visa · Mastercard · American Express",
    },
    {
      id: "paypal",
      label: "PayPal",
      detail: "Pago mediante una futura conexión con PayPal",
    },
    {
      id: "yape",
      label: "Yape",
      detail: "Pago con Yape cuando se habilite el proveedor",
    },
  ]

  return (
    <div
      className="modal-backdrop checkout-demo-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="checkout-demo-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-demo-title"
      >
        <header className="checkout-demo-header">
          <div>
            <span className="kicker">Portal cliente · modo de prueba</span>
            <h2 id="checkout-demo-title">Método de pago</h2>
          </div>
          <button
            className="modal-close"
            type="button"
            aria-label="Cerrar métodos de pago"
            onClick={onClose}
          >
            <Icon name="x" />
          </button>
        </header>
        <div className="checkout-demo-amount">
          <span>{target.label}</span>
          <strong>S/ {formatCurrency(target.amount)}</strong>
        </div>
        <p className="checkout-demo-warning" role="note">
          Esta es solo una vista de demostración. No ingreses datos reales: no
          hay una pasarela conectada y no se realizará ningún cobro.
        </p>
        <fieldset className="checkout-demo-methods">
          <legend>Elige una opción</legend>
          {methods.map((item) => (
            <label
              key={item.id}
              className={method === item.id ? "selected" : ""}
            >
              <input
                type="radio"
                name="checkout-demo-method"
                value={item.id}
                checked={method === item.id}
                onChange={() => onMethodChange(item.id)}
              />
              <span
                className={`checkout-demo-mark checkout-demo-mark-${item.id}`}
                aria-hidden="true"
              >
                {item.id === "card" ? "▰" : item.id === "paypal" ? "P" : "Y"}
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              {item.id === "card" && (
                <span className="checkout-demo-card-brands">VISA · MC</span>
              )}
            </label>
          ))}
        </fieldset>
        <div className="checkout-demo-detail" aria-live="polite">
          {method === "card" && (
            <p>
              Los campos de tarjeta aparecerán únicamente al conectar una
              pasarela segura. Esta demo no recopila números, fechas ni códigos
              de seguridad.
            </p>
          )}
          {method === "paypal" && (
            <p>
              PayPal se podrá habilitar cuando se integre un proveedor. Por
              ahora esta opción solo muestra el diseño del proceso.
            </p>
          )}
          {method === "yape" && (
            <p>
              El pago con Yape se habilitará al integrar la solución
              correspondiente. No se muestra un QR real ni se registra una
              operación.
            </p>
          )}
        </div>
        {notice && (
          <p className="checkout-demo-result" role="status">
            {notice}
          </p>
        )}
        <button
          className="button checkout-demo-submit"
          type="button"
          onClick={onSimulate}
        >
          Simular (sin cobro)
        </button>
        <p className="checkout-demo-legal">
          La solicitud y los pagos reales siguen sujetos a la cotización
          aceptada y a la configuración del proveedor.
        </p>
      </section>
    </div>
  )
}

function ProjectTransferModal({
  target,
  bankTransfer,
  yapePlin,
  onSubmit,
  onClose,
}: {
  target: TransferTarget
  bankTransfer: ClientPaymentOptions["bank_transfer"]
  yapePlin: ClientPaymentOptions["yape_plin"]
  onSubmit: (submission: TransferSubmission) => Promise<void>
  onClose: () => void
}) {
  const [method, setMethod] = useState<TransferMethod>("bank_transfer")
  const [operationNumber, setOperationNumber] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState("")

  const copyValue = async (label: string, value: string | null) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      window.setTimeout(() => setCopied(""), 1800)
    } catch {
      setError("No se pudo copiar. Selecciona y copia el dato manualmente.")
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    if (!file) {
      setError("Adjunta el comprobante de la transferencia.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("El comprobante no puede superar los 5 MB.")
      return
    }

    setBusy(true)
    try {
      await onSubmit({ method, operationNumber: operationNumber.trim(), file })
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo enviar el comprobante.",
      )
    } finally {
      setBusy(false)
    }
  }

  const accountDetails = [
    { label: "Titular de la cuenta", value: bankTransfer.holder },
    { label: "RUC / Documento", value: bankTransfer.document },
    {
      label: `Cuenta ${bankTransfer.bank || "BCP"} soles`,
      value: bankTransfer.account,
      copy: true,
    },
    { label: "CCI", value: bankTransfer.cci, copy: true },
    ...(yapePlin.enabled
      ? [{ label: "Yape / Plin", value: yapePlin.phone }]
      : []),
  ]

  return (
    <div
      className="modal-backdrop client-transfer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section
        className="client-transfer-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="client-transfer-title"
      >
        <header className="client-transfer-header">
          <div>
            <span className="kicker">Portal cliente · transferencia</span>
            <h2 id="client-transfer-title">Envía tu comprobante</h2>
            <p>{target.label}</p>
          </div>
          <button
            className="modal-close"
            type="button"
            aria-label="Cerrar transferencia"
            disabled={busy}
            onClick={onClose}
          >
            <Icon name="x" />
          </button>
        </header>

        <div className="client-transfer-columns">
          <section className="client-transfer-details" aria-labelledby="transfer-details-title">
            <h3 id="transfer-details-title">1. Datos para transferir</h3>
            <div className="client-transfer-amount">
              <span>Monto exacto a pagar</span>
              <strong>S/ {formatCurrency(target.amount)}</strong>
            </div>
            <dl>
              {accountDetails.map(({ label, value, copy }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <span>{value || "No configurado"}</span>
                    {copy && value && (
                      <button
                        type="button"
                        onClick={() => void copyValue(label, value)}
                      >
                        {copied === label ? "Copiado" : "Copiar"}
                      </button>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <p>
              Si los datos de la cuenta no aparecen, consulta con DigitalPyme
              antes de transferir.
            </p>
          </section>

          <form
            className="client-transfer-form"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <h3>2. Confirma tu transferencia</h3>
            <label>
              Banco / Medio
              <select
                value={method}
                disabled={busy}
                onChange={(event) =>
                  setMethod(event.target.value as TransferMethod)
                }
              >
                <option value="bank_transfer">Transferencia bancaria</option>
                {yapePlin.enabled && (
                  <option value="yape_plin">Yape / Plin</option>
                )}
              </select>
            </label>
            <label>
              N.º de operación
              <input
                required
                maxLength={120}
                value={operationNumber}
                disabled={busy}
                onChange={(event) => setOperationNumber(event.target.value)}
                placeholder="Ej. 0123456789"
              />
            </label>
            <label>
              Comprobante (imagen o PDF, máximo 5 MB)
              <input
                required
                type="file"
                accept="image/jpeg,image/png,application/pdf,.jpg,.jpeg,.png,.pdf"
                disabled={busy}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            {file && <small className="client-transfer-file">{file.name}</small>}
            {error && (
              <p className="form-status error" role="alert">
                {error}
              </p>
            )}
            <button className="button" type="submit" disabled={busy}>
              {busy ? "Enviando comprobante..." : "Enviar comprobante"}
            </button>
            <p>
              El pago quedará pendiente hasta que el administrador verifique
              el comprobante.
            </p>
          </form>
        </div>
      </section>
    </div>
  )
}

export default function ClientPortal({
  onClose,
  onAdminLogin,
}: {
  onClose: () => void
  onAdminLogin: (session: ClientSession) => void
}) {
  useScrollLock(true)

  const [session, setSession] = useState<ClientSession | null>(
    restoreClientSession,
  )
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [registrationName, setRegistrationName] = useState("")
  const [passwordConfirmation, setPasswordConfirmation] = useState("")
  const [showPasswordConfirmation, setShowPasswordConfirmation] =
    useState(false)
  const [authMode, setAuthMode] = useState<"login" | "register">("login")
  const [projects, setProjects] = useState<ClientProject[]>([])
  const [quotes, setQuotes] = useState<ClientQuote[]>([])
  const [quotesLoading, setQuotesLoading] = useState(false)
  const [quotesError, setQuotesError] = useState("")
  const [quoteActionId, setQuoteActionId] = useState<number | null>(null)
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
    null,
  )
  const [selectedProject, setSelectedProject] = useState<ClientProject | null>(
    null,
  )
  const [paymentOptions, setPaymentOptions] =
    useState<ClientPaymentOptions | null>(null)
  const [tab, setTab] = useState<PortalTab>("resumen")
  const [loading, setLoading] = useState(false)
  const [projectLoading, setProjectLoading] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [loginBusy, setLoginBusy] = useState(false)
  const [deliveryBusy, setDeliveryBusy] = useState(false)
  const [deliveryComments, setDeliveryComments] = useState("")
  const [serviceRequestType, setServiceRequestType] =
    useState<ProjectServiceRequest["type"]>("ajuste")
  const [serviceRequestReason, setServiceRequestReason] = useState("")
  const [serviceRequestBusy, setServiceRequestBusy] = useState(false)
  const [serviceRequestError, setServiceRequestError] = useState("")
  const [serviceRequestNotice, setServiceRequestNotice] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState("")
  const [showChangePasswords, setShowChangePasswords] = useState(false)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [checkoutDemoTarget, setCheckoutDemoTarget] =
    useState<CheckoutDemoTarget | null>(null)
  const [transferTarget, setTransferTarget] = useState<TransferTarget | null>(
    null,
  )
  const [checkoutDemoMethod, setCheckoutDemoMethod] =
    useState<CheckoutDemoMethod>("card")
  const [checkoutDemoNotice, setCheckoutDemoNotice] = useState("")
  const [refreshBusy, setRefreshBusy] = useState(false)
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null)
  const portalHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const passwordStrength =
    password.length === 0
      ? 0
      : [
          password.length >= 12,
          /[A-Z]/.test(password),
          /[a-z]/.test(password),
          /\d/.test(password),
          /[^A-Za-z0-9]/.test(password),
        ].filter(Boolean).length
  const passwordConfirmationMatches =
    passwordConfirmation.length > 0 && password === passwordConfirmation
  const newPasswordRequirements = [
    { label: "12 caracteres o más", met: newPassword.length >= 12 },
    { label: "una mayúscula", met: /[A-Z]/.test(newPassword) },
    { label: "una minúscula", met: /[a-z]/.test(newPassword) },
    { label: "un número", met: /\d/.test(newPassword) },
    { label: "un carácter especial", met: /[^A-Za-z0-9]/.test(newPassword) },
  ]
  const newPasswordStrength =
    newPassword.length === 0
      ? 0
      : newPasswordRequirements.filter((requirement) => requirement.met).length
  const newPasswordMeetsRequirements =
    newPassword.length >= 12 && newPasswordStrength >= 4
  const unmetNewPasswordRequirements = newPasswordRequirements
    .filter((requirement) => !requirement.met)
    .map((requirement) => requirement.label)
  const newPasswordStrengthMessage =
    newPasswordMeetsRequirements
      ? newPasswordStrength === 5
        ? "Contraseña segura: cumple los 5 requisitos."
        : "Contraseña válida: cumple 4 de 5 requisitos."
      : `Aún no cumple. Revisa: ${unmetNewPasswordRequirements.join(", ")}. Se requieren al menos 12 caracteres y cumplir 4 de 5 requisitos.`
  const newPasswordMatches =
    newPasswordConfirmation.length > 0 &&
    newPassword === newPasswordConfirmation

  useEffect(() => {
    if (!session) return
    const frame = window.requestAnimationFrame(() =>
      portalHeadingRef.current?.focus(),
    )
    return () => window.cancelAnimationFrame(frame)
  }, [tab, session])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      if (transferTarget) {
        setTransferTarget(null)
      } else if (checkoutDemoTarget) {
        setCheckoutDemoTarget(null)
      } else {
        onClose()
      }
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose, checkoutDemoTarget, transferTarget])

  useEffect(() => {
    const expireSession = () => {
      sessionStorage.removeItem("digitalpyme.client.token")
      sessionStorage.removeItem("digitalpyme.client.user")
      localStorage.removeItem("digitalpyme.client.token")
      localStorage.removeItem("digitalpyme.client.user")
      setSession(null)
      setError("Tu sesión venció. Inicia sesión nuevamente.")
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, expireSession)
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, expireSession)
  }, [])

  useEffect(() => {
    if (!session || session.usuario.must_change_password) return
    let active = true
    setLoading(true)
    setError("")

    void getClientProjects(session.token)
      .then((loadedProjects) => {
        if (!active) return
        setProjects(loadedProjects)
        setLastUpdatedAt(new Date())
        setSelectedProjectId((current) =>
          current && loadedProjects.some((project) => project.id === current)
            ? current
            : (loadedProjects[0]?.id ?? null),
        )
      })
      .catch((loadError) => {
        if (!active) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : "No se pudieron cargar tus proyectos.",
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [session])

  useEffect(() => {
    if (!session || session.usuario.must_change_password) {
      setQuotes([])
      setQuotesLoading(false)
      setQuotesError("")
      return
    }

    let active = true
    setQuotesLoading(true)
    setQuotesError("")

    void getClientQuotes(session.token)
      .then((loadedQuotes) => {
        if (active) {
          setQuotes(loadedQuotes)
          setLastUpdatedAt(new Date())
        }
      })
      .catch((loadError) => {
        if (!active) return
        setQuotes([])
        setQuotesError(
          loadError instanceof Error
            ? loadError.message
            : "No se pudieron cargar tus cotizaciones.",
        )
      })
      .finally(() => {
        if (active) setQuotesLoading(false)
      })

    return () => {
      active = false
    }
  }, [session])

  useEffect(() => {
    if (
      !session ||
      session.usuario.must_change_password ||
      selectedProjectId === null
    ) {
      setSelectedProject(null)
      setPaymentOptions(null)
      setProjectLoading(false)
      return
    }

    let active = true
    setProjectLoading(true)
    setSelectedProject(null)
    setPaymentOptions(null)
    setError("")
    setServiceRequestError("")
    setServiceRequestNotice("")
    setServiceRequestReason("")
    setServiceRequestType("ajuste")
    void Promise.all([
      getClientProject(session.token, selectedProjectId),
      getClientPaymentOptions(session.token, selectedProjectId),
    ])
      .then(([project, options]) => {
        if (active) {
          setSelectedProject(project)
          setPaymentOptions(options)
          setLastUpdatedAt(new Date())
        }
      })
      .catch((loadError) => {
        if (active)
          setError(
            loadError instanceof Error
              ? loadError.message
              : "No se pudo cargar el proyecto.",
          )
      })
      .finally(() => {
        if (active) setProjectLoading(false)
      })

    return () => {
      active = false
    }
  }, [session, selectedProjectId])

  const closePortal = () => {
    setSession(null)
    setProjects([])
    setSelectedProject(null)
    sessionStorage.removeItem("digitalpyme.client.token")
    sessionStorage.removeItem("digitalpyme.client.user")
    localStorage.removeItem("digitalpyme.client.token")
    localStorage.removeItem("digitalpyme.client.user")
    onClose()
  }

  const login = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoginBusy(true)
    setError("")
    setNotice("")

    try {
      let result: ClientSession
      let isAdmin = false

      // Attempt client login first to avoid unnecessary 401s on the admin endpoint
      try {
        result = await clientLogin(email, password)
        sessionStorage.removeItem("digitalpyme.admin.token")
        sessionStorage.removeItem("digitalpyme.admin.user")
      } catch (clientErr) {
        // If client login fails, check if an admin is logging in through this form
        try {
          result = await adminLogin(email, password)
          isAdmin = true
        } catch {
          throw clientErr
        }
      }

      if (isAdmin) {
        onAdminLogin(result)
        return
      }
      sessionStorage.setItem("digitalpyme.client.token", result.token)
      sessionStorage.setItem(
        "digitalpyme.client.user",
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

  const register = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoginBusy(true)
    setError("")
    setNotice("")

    try {
      const result = await registerClient({
        nombre: registrationName.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      })
      sessionStorage.removeItem("digitalpyme.admin.token")
      sessionStorage.removeItem("digitalpyme.admin.user")
      sessionStorage.setItem("digitalpyme.client.token", result.token)
      sessionStorage.setItem(
        "digitalpyme.client.user",
        JSON.stringify(result.usuario),
      )
      setSession(result)
      setPassword("")
      setPasswordConfirmation("")
      setNotice(
        result.notificacion_admin_enviada
          ? "Cuenta creada. También se notificó al administrador; tu contraseña no se comparte por correo."
          : "Cuenta creada, pero no se envió el aviso al administrador. El servidor necesita correo saliente (SMTP) configurado.",
      )
    } catch (registrationError) {
      setError(
        registrationError instanceof Error
          ? registrationError.message
          : "No se pudo crear la cuenta.",
      )
    } finally {
      setLoginBusy(false)
    }
  }

  const approveMilestone = async (milestoneId: number) => {
    if (!session || !selectedProject) return
    setError("")
    setNotice("")

    try {
      const approved = await approveProjectMilestone(
        session.token,
        selectedProject.id,
        milestoneId,
      )
      setSelectedProject({
        ...selectedProject,
        milestones: selectedProject.milestones.map((milestone) =>
          milestone.id === approved.id ? approved : milestone,
        ),
      })
      setNotice("Hito aprobado correctamente.")
    } catch (approvalError) {
      setError(
        approvalError instanceof Error
          ? approvalError.message
          : "No se pudo aprobar el hito.",
      )
    }
  }

  const respondToDelivery = async (
    action: "approve" | "request_changes",
  ) => {
    if (!session || !selectedProject) return
    setDeliveryBusy(true)
    setError("")
    setNotice("")

    try {
      const updatedProject = await respondToProjectDelivery(
        session.token,
        selectedProject.id,
        {
          action,
          ...(action === "request_changes"
            ? { comments: deliveryComments.trim() }
            : {}),
        },
      )
      setSelectedProject(updatedProject)
      setProjects((current) =>
        current.map((project) =>
          project.id === updatedProject.id
            ? { ...project, estado: updatedProject.estado, progreso: updatedProject.progreso }
            : project,
        ),
      )
      setDeliveryComments("")
      setNotice(
        action === "approve"
          ? "Entrega aprobada. ¡Gracias por tu confirmación!"
          : "Registramos tus comentarios y avisamos al equipo de DigitalPyme.",
      )
    } catch (deliveryError) {
      setError(
        deliveryError instanceof Error
          ? deliveryError.message
          : "No se pudo registrar tu respuesta a la entrega.",
      )
    } finally {
      setDeliveryBusy(false)
    }
  }

  const submitServiceRequest = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    if (!session || !selectedProject) return
    setServiceRequestBusy(true)
    setServiceRequestError("")
    setServiceRequestNotice("")

    try {
      const created = await createClientServiceRequest(
        session.token,
        selectedProject.id,
        {
          type: serviceRequestType,
          reason: serviceRequestReason.trim(),
        },
      )
      const serviceRequests = [
        created,
        ...(selectedProject.service_requests ?? []),
      ]
      const updatedProject = { ...selectedProject, service_requests: serviceRequests }
      setSelectedProject(updatedProject)
      setProjects((current) =>
        current.map((project) =>
          project.id === updatedProject.id
            ? { ...project, service_requests: serviceRequests }
            : project,
        ),
      )
      setServiceRequestReason("")
      setServiceRequestNotice(
        "Solicitud registrada correctamente. Puedes consultar su estado aquí.",
      )
    } catch (requestError) {
      setServiceRequestError(
        requestError instanceof Error
          ? requestError.message
          : "No se pudo enviar la solicitud.",
      )
    } finally {
      setServiceRequestBusy(false)
    }
  }

  const refreshPayments = async (projectId: number) => {
    if (!session) return

    const [options, project] = await Promise.all([
      getClientPaymentOptions(session.token, projectId),
      getClientProject(session.token, projectId),
    ])
    setPaymentOptions(options)
    setSelectedProject(project)
    setLastUpdatedAt(new Date())
  }

  const refreshClientQuotes = async (): Promise<boolean> => {
    if (!session) return false
    setQuotesLoading(true)
    setQuotesError("")

    try {
      setQuotes(await getClientQuotes(session.token))
      setLastUpdatedAt(new Date())
      return true
    } catch (loadError) {
      setQuotes([])
      setQuotesError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudieron actualizar tus cotizaciones.",
      )
      return false
    } finally {
      setQuotesLoading(false)
    }
  }

  const selectTab = (nextTab: PortalTab) => {
    setTab(nextTab)
    if (nextTab === "cotizaciones") void refreshClientQuotes()
  }

  const refreshPortal = async () => {
    if (!session) return
    setRefreshBusy(true)
    setError("")
    setNotice("")
    try {
      const loadedProjects = await getClientProjects(session.token)
      const quotesUpdated = await refreshClientQuotes()
      setProjects(loadedProjects)
      const nextProjectId =
        selectedProjectId &&
        loadedProjects.some((project) => project.id === selectedProjectId)
          ? selectedProjectId
          : (loadedProjects[0]?.id ?? null)
      setSelectedProjectId(nextProjectId)
      if (nextProjectId !== null) {
        await refreshPayments(nextProjectId)
      } else {
        setSelectedProject(null)
        setPaymentOptions(null)
      }
      setLastUpdatedAt(new Date())
      setNotice(
        quotesUpdated
          ? "Información actualizada."
          : "Proyectos actualizados; no se pudieron actualizar las cotizaciones.",
      )
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No se pudo actualizar el portal.",
      )
    } finally {
      setRefreshBusy(false)
    }
  }

  const respondToQuote = async (
    quoteId: number,
    respuesta: ClientQuoteResponse,
  ) => {
    if (!session) return
    const quote = quotes.find((item) => item.id === quoteId)
    if (!quote || quote.estado !== "enviada") {
      setQuotesError(
        "Esta cotización ya no está disponible para responder. Actualiza la lista.",
      )
      return
    }

    const actionLabel = respuesta === "aceptada" ? "aceptar" : "rechazar"
    if (
      !window.confirm(
        `¿Confirmas que deseas ${actionLabel} la cotización de ${quote.servicio}?`,
      )
    )
      return

    setQuoteActionId(quoteId)
    setQuotesError("")
    setError("")
    setNotice("")

    try {
      const updatedQuote = await respondToClientQuote(
        session.token,
        quoteId,
        respuesta,
      )
      setQuotes((current) =>
        current.map((item) =>
          item.id === updatedQuote.id ? { ...item, ...updatedQuote } : item,
        ),
      )

      if (respuesta === "rechazada") {
        setNotice("Cotización rechazada. Gracias por confirmar tu decisión.")
        return
      }

      setNotice("Cotización aceptada.")
      try {
        const loadedProjects = await getClientProjects(session.token)
        const createdProject = loadedProjects.find(
          (project) => project.cotizacion?.id === quoteId,
        )
        setProjects(loadedProjects)
        if (createdProject) {
          setSelectedProjectId(createdProject.id)
          setTab("proyecto")
          setNotice(
            "Cotización aceptada. Tu proyecto ya está disponible en Mi proyecto.",
          )
        } else {
          setError(
            "La cotización se aceptó, pero aún no aparece el proyecto. Actualiza el portal o contacta a DigitalPyme.",
          )
        }
      } catch (loadError) {
        setError(
          `La cotización se aceptó, pero no se pudo cargar el proyecto: ${
            loadError instanceof Error
              ? loadError.message
              : "inténtalo de nuevo más tarde."
          }`,
        )
      }
    } catch (responseError) {
      const errorMessage =
        responseError instanceof Error
          ? responseError.message
          : "No se pudo registrar tu respuesta a la cotización."

      try {
        const latestQuotes = await getClientQuotes(session.token)
        setQuotes(latestQuotes)
        setLastUpdatedAt(new Date())

        const latestQuote = latestQuotes.find((item) => item.id === quoteId)
        if (latestQuote && latestQuote.estado !== "enviada") {
          setQuotesError("")
          if (latestQuote.estado === "aceptada") {
            setNotice("Esta cotización ya estaba aceptada. Revisando tu proyecto...")
            try {
              const loadedProjects = await getClientProjects(session.token)
              setProjects(loadedProjects)
              const createdProject = loadedProjects.find(
                (project) => project.cotizacion?.id === quoteId,
              )
              if (createdProject) {
                setSelectedProjectId(createdProject.id)
                setTab("proyecto")
                setNotice(
                  "La cotización ya estaba aceptada. Tu proyecto está disponible en Mi proyecto.",
                )
              } else {
                setError(
                  "La cotización ya está aceptada, pero el proyecto aún no aparece. Actualiza el portal o contacta a DigitalPyme.",
                )
              }
            } catch (loadError) {
              setError(
                `La cotización ya está aceptada, pero no se pudo cargar el proyecto: ${
                  loadError instanceof Error
                    ? loadError.message
                    : "inténtalo de nuevo más tarde."
                }`,
              )
            }
          } else {
            setNotice("Esta cotización ya había sido rechazada. La lista se actualizó.")
          }
          return
        }

        setQuotesError(errorMessage)
      } catch (refreshError) {
        setQuotes([])
        setQuotesError(
          `${errorMessage} No se pudo sincronizar el estado de la cotización: ${
            refreshError instanceof Error
              ? refreshError.message
              : "inténtalo de nuevo más tarde."
          }`,
        )
      }
    } finally {
      setQuoteActionId(null)
    }
  }

  const openTransferModal = (
    label: string,
    amount: number,
    milestoneId?: number,
  ) => {
    setTransferTarget({ label, amount, milestoneId })
  }

  const submitTransfer = async (submission: TransferSubmission) => {
    if (!session || !activeProject || !transferTarget) {
      throw new Error("No se pudo identificar el proyecto para este pago.")
    }

    setError("")
    setNotice("")
    const result = await submitClientTransfer(session.token, {
      projectId: activeProject.id,
      amount: transferTarget.amount,
      method: submission.method,
      operationNumber: submission.operationNumber,
      file: submission.file,
      milestoneId: transferTarget.milestoneId,
    })
    setTransferTarget(null)
    setNotice(result.mensaje)
    try {
      await refreshPayments(activeProject.id)
    } catch (refreshError) {
      setError(
        `El comprobante se envió, pero no se pudo actualizar el historial: ${
          refreshError instanceof Error
            ? refreshError.message
            : "inténtalo nuevamente."
        }`,
      )
    }
  }

  const openCheckoutDemo = (label: string, amount: number) => {
    setCheckoutDemoTarget({ label, amount })
    setCheckoutDemoMethod("card")
    setCheckoutDemoNotice("")
  }

  const sendReceipt = async (payment: ProjectPayment, file?: File) => {
    if (!session || !activeProject || !file) return
    setError("")
    setNotice("")

    try {
      await uploadTransferReceipt(
        session.token,
        activeProject.id,
        payment.id,
        file,
      )
      setNotice(
        `Comprobante enviado. El administrador revisará el pago por ${
          payment.method === "yape_plin" ? "Yape/Plin" : "transferencia"
        }.`,
      )
      await refreshPayments(activeProject.id)
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "No se pudo subir el comprobante.",
      )
    }
  }

  const downloadFile = async (file: ProjectFile) => {
    if (!session || !selectedProject) return
    setDownloadingId(file.id)
    setError("")

    try {
      const result = await downloadProjectFile(
        session.token,
        selectedProject.id,
        file.id,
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
          : "No se pudo descargar el archivo.",
      )
    } finally {
      setDownloadingId(null)
    }
  }

  const downloadPaymentReceipt = async (payment: ProjectPayment) => {
    if (!session || !selectedProject || payment.status !== "pagado") return
    setDownloadingId(payment.id)
    setError("")

    try {
      const result = await downloadClientPaymentReceipt(
        session.token,
        selectedProject.id,
        payment.id,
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
          : "No se pudo descargar el recibo.",
      )
    } finally {
      setDownloadingId(null)
    }
  }

  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!session) return
    if (!newPasswordMeetsRequirements) {
      setError(newPasswordStrengthMessage)
      return
    }
    if (!newPasswordMatches) {
      setError("Las contraseñas no coinciden.")
      return
    }
    setError("")
    setNotice("")

    try {
      const result = await changeClientPassword(session.token, {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: newPasswordConfirmation,
      })
      setNotice(result.mensaje)
      sessionStorage.removeItem("digitalpyme.client.token")
      sessionStorage.removeItem("digitalpyme.client.user")
      localStorage.removeItem("digitalpyme.client.token")
      localStorage.removeItem("digitalpyme.client.user")
      setSession(null)
      setCurrentPassword("")
      setNewPassword("")
      setNewPasswordConfirmation("")
    } catch (passwordError) {
      setError(
        passwordError instanceof Error
          ? passwordError.message
          : "No se pudo actualizar la contraseña.",
      )
    }
  }

  const logout = async () => {
    if (!session) return
    try {
      await clientLogout(session.token)
      closePortal()
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : "No se pudo cerrar la sesión.",
      )
    }
  }

  if (!session) {
    return (
      <main className="auth-shell">
        <section className="auth-story">
          <button className="auth-brand" onClick={onClose} type="button">
            <Brand light />
          </button>
          <div className="auth-story-copy">
            <span className="kicker kicker-light">Tu espacio de trabajo</span>
            <h1>Todo tu proyecto, en un solo lugar.</h1>
            <p>
              Revisa tus avances, aprueba entregables y mantente en contacto con
              nuestro equipo.
            </p>
            <div className="auth-proof">
              <span>
                <Icon name="check" />
              </span>
              <p>
                <b>Avances transparentes</b>Seguimiento de tu proyecto en tiempo
                real.
              </p>
            </div>
            <div className="auth-proof">
              <span>
                <Icon name="file" />
              </span>
              <p>
                <b>Archivos y comprobantes</b>Documentos de tu proyecto siempre
                disponibles.
              </p>
            </div>
          </div>
          <small>© 2025 DigitalPyme. Hecho en Perú.</small>
        </section>
        <section className="auth-form-wrap">
          <button
            className="auth-close"
            type="button"
            aria-label="Volver a la página"
            onClick={onClose}
          >
            <Icon name="x" />
          </button>
          <form
            className="auth-form"
            onSubmit={authMode === "login" ? login : register}
          >
            <div className="auth-mobile-logo">
              <Brand />
            </div>
            <span className="kicker">
              {authMode === "login"
                ? "Bienvenido de nuevo"
                : "Únete a DigitalPyme"}
            </span>
            <h2>{authMode === "login" ? "Ingresar" : "Crear cuenta"}</h2>
            <p>
              {authMode === "login"
                ? "Ingresa con tu cuenta de cliente o administrador. Te llevaremos al panel que corresponda."
                : "Regístrate como cliente para acceder a tu portal. El administrador recibirá tu nombre y correo, nunca tu contraseña."}
            </p>
            {notice && <p className="form-status success">{notice}</p>}
            {authMode === "register" && (
              <label>
                Nombre completo
                <input
                  type="text"
                  autoComplete="name"
                  maxLength={255}
                  required
                  value={registrationName}
                  onChange={(event) => setRegistrationName(event.target.value)}
                />
              </label>
            )}
            <label>
              Correo electrónico
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              Contraseña
              <span className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    authMode === "login" ? "current-password" : "new-password"
                  }
                  minLength={authMode === "register" ? 12 : undefined}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="password-visibility-toggle"
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
                    <circle cx="12" cy="12" r="2.5" />
                    {showPassword && <path d="m4 4 16 16" />}
                  </svg>
                </button>
              </span>
            </label>
            {authMode === "register" && password.length > 0 && (
              <div
                className="password-strength"
                aria-live="polite"
                data-strength={passwordStrength}
              >
                <span>
                  {passwordStrength <= 2
                    ? "Contraseña débil"
                    : passwordStrength === 3
                      ? "Contraseña regular"
                      : "Contraseña segura"}
                </span>
                <i>
                  {Array.from({ length: 5 }, (_, index) => (
                    <b
                      key={index}
                      className={index < passwordStrength ? "active" : ""}
                    />
                  ))}
                </i>
              </div>
            )}
            {authMode === "register" && (
              <label>
                Confirmar contraseña
                <span className="password-field">
                  <input
                    type={showPasswordConfirmation ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={12}
                    required
                    value={passwordConfirmation}
                    onChange={(event) =>
                      setPasswordConfirmation(event.target.value)
                    }
                  />
                  <button
                    type="button"
                    className="password-visibility-toggle"
                    aria-label={
                      showPasswordConfirmation
                        ? "Ocultar confirmación de contraseña"
                        : "Mostrar confirmación de contraseña"
                    }
                    aria-pressed={showPasswordConfirmation}
                    onClick={() =>
                      setShowPasswordConfirmation((visible) => !visible)
                    }
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
                      <circle cx="12" cy="12" r="2.5" />
                      {showPasswordConfirmation && <path d="m4 4 16 16" />}
                    </svg>
                  </button>
                </span>
                {passwordConfirmation.length > 0 && (
                  <small
                    className={
                      passwordConfirmationMatches
                        ? "password-match is-valid"
                        : "password-match is-invalid"
                    }
                  >
                    {passwordConfirmationMatches
                      ? "Las contraseñas coinciden"
                      : "Las contraseñas no coinciden"}
                  </small>
                )}
              </label>
            )}
            {error && (
              <p className="form-status error" role="alert" aria-live="polite">
                {error}
              </p>
            )}
            {authMode === "login" && (
              <a className="auth-recovery-link" href="mailto:hola@digitalpyme.pe?subject=Recuperación%20de%20contraseña">
                ¿Olvidaste tu contraseña?
              </a>
            )}
            <button
              className="button"
              type="submit"
              disabled={
                loginBusy ||
                (authMode === "register" &&
                  (!passwordConfirmationMatches || passwordStrength < 4))
              }
            >
              {loginBusy
                ? authMode === "login"
                  ? "Ingresando..."
                  : "Creando cuenta..."
                : authMode === "login"
                  ? "Ingresar"
                  : "Registrarme"}
            </button>
            <button
              className="auth-mode-toggle"
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login")
                setShowPassword(false)
                setShowPasswordConfirmation(false)
                setError("")
                setNotice("")
              }}
            >
              {authMode === "login"
                ? "¿No tienes cuenta? Crear cuenta de cliente"
                : "¿Ya tienes cuenta? Ingresar"}
            </button>
            <small>
              <Icon name="check" size={13} /> Acceso privado y seguro
            </small>
          </form>
        </section>
      </main>
    )
  }

  if (session.usuario.must_change_password) {
    return (
      <main className="auth-shell">
        <section className="auth-story">
          <div className="auth-story-copy">
            <span className="kicker kicker-light">Seguridad de la cuenta</span>
            <h1>Actualiza tu contraseña para continuar.</h1>
            <p>
              El administrador asignó una contraseña temporal. Define una nueva,
              personal y segura.
            </p>
          </div>
        </section>
        <section className="auth-form-wrap">
          <form
            className="auth-form"
            onSubmit={(event) => void updatePassword(event)}
          >
            <span className="kicker">Cambio obligatorio</span>
            <h2>Crea tu contraseña</h2>
            <p>
              Usa al menos 12 caracteres y cumple 4 de los 5 requisitos que
              aparecen debajo. Después del cambio, vuelve a ingresar con tu
              nueva contraseña.
            </p>
            <button
              type="button"
              className="password-all-toggle"
              aria-pressed={showChangePasswords}
              onClick={() =>
                setShowChangePasswords((visible) => !visible)
              }
            >
              {showChangePasswords
                ? "Ocultar contraseñas"
                : "Mostrar contraseñas"}
            </button>
            <label>
              Contraseña temporal
              <span className="password-field">
                <input
                  type={showChangePasswords ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </span>
            </label>
            <label>
              Nueva contraseña
              <span className="password-field">
                <input
                  type={showChangePasswords ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </span>
            </label>
            {newPassword.length > 0 && (
              <div
                className="password-strength"
                aria-live="polite"
                data-strength={newPasswordStrength}
              >
                <span>{newPasswordStrengthMessage}</span>
                <i>
                  {Array.from({ length: 5 }, (_, index) => (
                    <b
                      key={index}
                      className={index < newPasswordStrength ? "active" : ""}
                    />
                  ))}
                </i>
              </div>
            )}
            <label>
              Confirmar nueva contraseña
              <span className="password-field">
                <input
                  type={showChangePasswords ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={newPasswordConfirmation}
                  onChange={(event) =>
                    setNewPasswordConfirmation(event.target.value)
                  }
                />
              </span>
              {newPasswordConfirmation.length > 0 && (
                <small
                  className={
                    newPasswordMatches
                      ? "password-match is-valid"
                      : "password-match is-invalid"
                  }
                >
                  {newPasswordMatches
                    ? "Las contraseñas coinciden"
                    : "Las contraseñas no coinciden"}
                </small>
              )}
            </label>
            {error && <p className="form-status error">{error}</p>}
            {notice && <p className="form-status success">{notice}</p>}
            <button
              className="button"
              type="submit"
              disabled={!newPasswordMeetsRequirements || !newPasswordMatches}
            >
              Actualizar y continuar
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void logout()}
            >
              Cerrar sesión
            </button>
          </form>
        </section>
      </main>
    )
  }

  const activeProject = selectedProject
  const files = activeProject?.documents ?? []
  const payments = paymentOptions?.payments ?? []
  const quoteAmount = activeProject?.cotizacion
    ? Number(activeProject.cotizacion.monto)
    : 0
  const hasActiveFullPayment = payments.some(
    (payment) =>
      payment.milestone_id === null &&
      ["pendiente", "comprobante_enviado", "pagado"].includes(payment.status),
  )
  const hasPaidFullPayment = payments.some(
    (payment) =>
      payment.milestone_id === null && payment.status === "pagado",
  )
  const hasActiveMilestonePayment = payments.some(
    (payment) =>
      payment.milestone_id !== null &&
      ["pendiente", "comprobante_enviado", "pagado"].includes(payment.status),
  )
  const paidAmount = payments
    .filter((payment) => payment.status === "pagado")
    .reduce((sum, payment) => sum + Number(payment.amount), 0)
  const verifiedPaidAmount = Number(paymentOptions?.totals?.paid ?? paidAmount)
  const pendingVerificationAmount = Number(
    paymentOptions?.totals?.to_verify ??
      payments
        .filter((payment) => payment.status === "comprobante_enviado")
        .reduce((sum, payment) => sum + Number(payment.amount), 0),
  )
  const fullPaymentUnderReview =
    quoteAmount > 0 &&
    pendingVerificationAmount >= quoteAmount &&
    verifiedPaidAmount < quoteAmount
  const approvedMilestones =
    activeProject?.milestones.filter(
      (milestone) => milestone.estado === "aprobado",
    ).length ?? 0
  const milestonesPendingReview =
    activeProject?.milestones.filter(
      (milestone) => milestone.estado === "pendiente_aprobacion",
    ).length ?? 0
  const milestonesPending =
    activeProject?.milestones.filter(
      (milestone) => milestone.estado === "pendiente",
    ).length ?? 0
  const pendingPaymentsCount = payments.filter((payment) =>
    ["pendiente", "comprobante_enviado"].includes(payment.status),
  ).length
  const pendingQuotesCount = quotes.filter(
    (quote) => quote.estado === "enviada",
  ).length
  const pendingClientActions =
    milestonesPendingReview +
    pendingPaymentsCount +
    (activeProject?.estado === "revision" ? 1 : 0) +
    (activeProject?.service_requests ?? []).filter(
      (request) => ["pendiente", "en_revision"].includes(request.status),
    ).length
  const totalPendingClientActions =
    pendingClientActions + pendingQuotesCount
  const pendingProjectActions = Math.max(
    pendingClientActions - pendingPaymentsCount,
    0,
  )
  const remainingBalance = Math.max(quoteAmount - verifiedPaidAmount, 0)
  const milestoneBars = [
    { label: "Aprobados", count: approvedMilestones },
    { label: "En revisión", count: milestonesPendingReview },
    { label: "Pendientes", count: milestonesPending },
  ]
  const milestoneBarScale = Math.max(
    ...milestoneBars.map((item) => item.count),
    1,
  )
  const stages = [
    "Pedido recibido",
    "Preparando servicio",
    "Entrega para revisar",
    "Servicio entregado",
  ]
  const stageIndex =
    activeProject?.estado === "completado"
      ? 3
      : activeProject?.estado === "revision"
        ? 2
        : activeProject?.estado === "en_progreso"
          ? 1
          : 0
  const projectStatusLabels: Record<string, string> = {
    planificacion: "Pedido recibido",
    en_progreso: "Preparando servicio",
    revision: "Entrega lista para revisar",
    completado: "Servicio entregado",
    pausado: "En pausa",
  }
  const projectActivity: PortalActivityItem[] = activeProject
    ? [
        {
          id: `project-${activeProject.id}`,
          title: "Proyecto iniciado",
          detail: projectStatusLabels[activeProject.estado] ?? activeProject.estado,
          date: activeProject.fecha_inicio,
          status: activeProject.estado,
        },
        ...activeProject.milestones.map((milestone) => ({
          id: `milestone-${milestone.id}`,
          title: milestone.titulo,
          detail:
            milestone.estado === "aprobado"
              ? "Hito aprobado"
              : milestone.estado === "pendiente_aprobacion"
                ? "Esperando tu revisión"
                : "Hito pendiente",
          date: milestone.approved_at,
          status: milestone.estado,
        })),
        ...(activeProject.service_requests ?? []).map((request) => ({
          id: `request-${request.id}`,
          title: "Solicitud de servicio",
          detail: request.reason,
          date: request.updated_at || request.created_at,
          status: request.status.replace(/_/g, " "),
        })),
        ...payments.map((payment) => ({
          id: `payment-${payment.id}`,
          title:
            payment.milestone?.titulo ??
            (payment.milestone_id ? "Pago por hito" : "Pago del proyecto"),
          detail: `Pago ${payment.status.replace(/_/g, " ")}`,
          date: payment.paid_at ?? payment.created_at,
          status: payment.status,
        })),
        ...(activeProject.documents ?? []).map((document) => ({
          id: `file-${document.id}`,
          title: document.original_name,
          detail:
            document.tipo === "comprobante"
              ? "Comprobante agregado"
              : "Documento disponible",
          date: document.created_at,
        })),
        ...(activeProject.entrega_enviada_at
          ? [{
              id: `delivery-${activeProject.id}`,
              title: "Entrega lista para revisar",
              detail: activeProject.resumen_entrega ?? "El equipo compartió una entrega.",
              date: activeProject.entrega_enviada_at,
              status: "revision",
            }]
          : []),
        ...(activeProject.entregado_at
          ? [{
              id: `delivered-${activeProject.id}`,
              title: "Servicio entregado",
              detail: "El proyecto fue marcado como entregado.",
              date: activeProject.entregado_at,
              status: "completado",
            }]
          : []),
      ]
        .filter((item) => item.date && !Number.isNaN(new Date(item.date).getTime()))
        .sort(
          (left, right) =>
            new Date(right.date!).getTime() - new Date(left.date!).getTime(),
        )
    : []
  const portalNotifications = [
    ...quotes
      .filter((quote) => quote.estado === "enviada")
      .map((quote) => ({
        id: `quote-${quote.id}`,
        title: `Cotización pendiente: ${quote.servicio}`,
        detail: "Revisa la propuesta y responde desde Cotizaciones.",
        tab: "cotizaciones" as const,
      })),
    ...(activeProject?.estado === "revision"
      ? [{
          id: "delivery-review",
          title: "Tu entrega espera revisión",
          detail: "Aprueba la entrega o envía comentarios al equipo.",
          tab: "proyecto" as const,
        }]
      : []),
    ...(milestonesPendingReview > 0
      ? [{
          id: "milestones-review",
          title: `${milestonesPendingReview} hito${milestonesPendingReview === 1 ? "" : "s"} por revisar`,
          detail: "Confirma los hitos para que el proyecto continúe.",
          tab: "proyecto" as const,
        }]
      : []),
    ...(pendingPaymentsCount > 0
      ? [{
          id: "payments-pending",
          title: `${pendingPaymentsCount} pago${pendingPaymentsCount === 1 ? "" : "s"} pendiente${pendingPaymentsCount === 1 ? "" : "s"}`,
          detail: "Consulta el estado o adjunta el comprobante solicitado.",
          tab: "pagos" as const,
        }]
      : []),
    ...((activeProject?.service_requests ?? [])
      .filter((request) => ["pendiente", "en_revision"].includes(request.status))
      .map((request) => ({
        id: `service-request-${request.id}`,
        title: "Solicitud en seguimiento",
        detail: request.type.replace(/_/g, " "),
        tab: "proyecto" as const,
      }))),
  ]

  const renderFileList = (fileList: ProjectFile[]) =>
    fileList.length === 0 ? (
      <p>No hay archivos disponibles por ahora.</p>
    ) : (
      <div className="file-list">
        {fileList.map((file) => (
          <div key={file.id}>
            <span className="summary-icon lilac">
              <Icon name="file" size={17} />
            </span>
            <p>
              <b>{file.original_name}</b>
              <small>
                {file.tipo === "comprobante" ? "Comprobante" : "Documento"} ·{" "}
                {(file.size / 1024).toFixed(0)} KB
              </small>
            </p>
            <button
              type="button"
              disabled={downloadingId === file.id}
              onClick={() => void downloadFile(file)}
            >
              {downloadingId === file.id ? "Descargando..." : "Descargar"}
            </button>
          </div>
        ))}
      </div>
    )

  return (
    <div className="portal-shell client-portal-shell">
      <aside className="portal-sidebar">
        <Brand light />
        <nav>
          <span className="portal-nav-label">TU ESPACIO</span>
          {([
            ["resumen", "Resumen", "grid"],
            ["cotizaciones", "Cotizaciones", "file"],
            ["proyecto", "Mi proyecto", "spark"],
            ["pagos", "Pagos", "money"],
            ["archivos", "Archivos", "file"],
            ["pedidos", "Pedidos", "grid"],
          ] as const).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              className={tab === key ? "active" : ""}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => selectTab(key)}
            >
              <Icon name={icon} size={17} />
              {label}
              {(key === "proyecto" && pendingProjectActions > 0) ||
              (key === "pagos" && pendingPaymentsCount > 0) ||
              (key === "cotizaciones" && pendingQuotesCount > 0) ? (
                <span
                  className="portal-nav-badge"
                  aria-label={
                    key === "proyecto"
                      ? `${pendingProjectActions} acciones pendientes`
                      : key === "pagos"
                        ? `${pendingPaymentsCount} pagos pendientes`
                        : `${pendingQuotesCount} cotizaciones por revisar`
                  }
                >
                  {key === "proyecto"
                    ? pendingProjectActions
                    : key === "pagos"
                      ? pendingPaymentsCount
                      : pendingQuotesCount}
                </span>
              ) : null}
            </button>
          ))}
          <span className="portal-nav-label portal-nav-label-secondary">
            CUENTA
          </span>
          {([["cuenta", "Mi cuenta", "user"]] as const).map(
            ([key, label, icon]) => (
              <button
                key={key}
                type="button"
                className={tab === key ? "active" : ""}
                aria-current={tab === key ? "page" : undefined}
                onClick={() => setTab(key)}
              >
                <Icon name={icon} size={17} />
                {label}
              </button>
            ),
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="account">
            <span>{session.usuario.name.slice(0, 2).toUpperCase()}</span>
            <p>
              <b>{session.usuario.name}</b>
              {session.usuario.email}
            </p>
          </div>
          <button type="button" onClick={() => void logout()}>
            <Icon name="x" size={15} /> Cerrar sesión
          </button>
          <button type="button" onClick={onClose}>
            <Icon name="arrow" size={15} /> Volver al sitio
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
            <Brand />
          </button>
          <div className="payment-row__actions">
            <button
              type="button"
              aria-label="Ir a mi cuenta"
              title="Mi cuenta"
              onClick={() => setTab("cuenta")}
            >
              <Icon name="user" size={17} />
            </button>
          </div>
        </header>
        <div className="portal-content">
          <div className="portal-heading">
            <div>
              <span>Bienvenido, {session.usuario.name}</span>
              <h1 ref={portalHeadingRef} tabIndex={-1}>
                {tab === "resumen"
                  ? "Resumen de tu proyecto"
                  : tab === "cotizaciones"
                    ? "Mis cotizaciones"
                    : tab === "proyecto"
                      ? "Mi proyecto"
                      : tab === "pagos"
                        ? "Pagos"
                        : tab === "archivos"
                          ? "Archivos y comprobantes"
                          : tab === "pedidos"
                            ? "Mis pedidos"
                            : "Mi cuenta"}
              </h1>
            </div>
            <div className="portal-heading-actions">
              {projects.length > 0 && (
                <select
                  aria-label="Seleccionar proyecto"
                  value={selectedProjectId ?? ""}
                  onChange={(event) =>
                    setSelectedProjectId(Number(event.target.value))
                  }
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.nombre}
                    </option>
                  ))}
                </select>
              )}
              {session && (
                <button
                  className="portal-refresh-button"
                  type="button"
                  onClick={() => void refreshPortal()}
                  disabled={refreshBusy}
                  aria-label="Actualizar información del portal"
                >
                  <Icon name="refresh" size={16} />
                  <span>{refreshBusy ? "Actualizando..." : "Actualizar"}</span>
                </button>
              )}
              {lastUpdatedAt && (
                <small className="portal-last-updated">
                  Actualizado {formatPortalDate(lastUpdatedAt.toISOString())}
                </small>
              )}
            </div>
          </div>

          {error && (
            <p className="form-status error" role="alert" aria-live="polite">
              {error}
              <button type="button" onClick={() => void refreshPortal()}>
                Reintentar
              </button>
            </p>
          )}
          {notice && (
            <p className="form-status success" role="status" aria-live="polite">
              {notice}
            </p>
          )}
          {tab !== "cotizaciones" && (loading || projectLoading) && (
            <PortalSkeleton rows={4} />
          )}
          {!loading &&
            projects.length === 0 &&
            !error &&
            tab !== "pedidos" &&
            tab !== "cotizaciones" &&
            tab !== "resumen" && (
              <div className="portal-panel">
                <h2>Aún no tienes proyectos activos</h2>
                <p>
                  Cuando aceptes una propuesta, aquí podrás revisar tu
                  presupuesto y los avances.
                </p>
              </div>
            )}
          {tab === "pedidos" && <ClientStoreOrders token={session.token} />}

          {tab === "cotizaciones" && (
            <section
              className="portal-panel client-quotes-panel"
              aria-labelledby="client-quotes-title"
            >
              <div className="panel-head">
                <div>
                  <h2 id="client-quotes-title">Mis cotizaciones</h2>
                  <p>
                    Revisa las propuestas enviadas y confirma tu decisión.
                  </p>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void refreshClientQuotes()}
                  disabled={quotesLoading}
                >
                  {quotesLoading ? "Actualizando..." : "Actualizar"}
                </button>
              </div>
              {quotesError && (
                <p className="form-status error" role="alert">
                  {quotesError}
                  <button
                    type="button"
                    onClick={() => void refreshClientQuotes()}
                    disabled={quotesLoading}
                  >
                    Reintentar
                  </button>
                </p>
              )}
              {quotesLoading ? (
                <PortalSkeleton rows={2} />
              ) : !quotesError && quotes.length === 0 ? (
                <div className="client-quotes-empty">
                  <span>
                    <Icon name="file" size={19} />
                  </span>
                  <h3>Aún no tienes cotizaciones</h3>
                  <p>
                    Cuando DigitalPyme envíe una propuesta, aparecerá aquí.
                    También revisa el correo asociado a tu cuenta.
                  </p>
                </div>
              ) : (
                <div className="client-quotes-list">
                  {quotes.map((quote) => {
                    const amount = Number(quote.monto)
                    const statusLabel =
                      quote.estado === "enviada"
                        ? "Pendiente de respuesta"
                        : quote.estado === "aceptada"
                          ? "Aceptada"
                          : "Rechazada"

                    return (
                      <article
                        className="client-quote-card"
                        key={quote.id}
                        aria-labelledby={`client-quote-${quote.id}-title`}
                      >
                        <div className="client-quote-heading">
                          <div>
                            <span
                              className={`client-quote-status is-${quote.estado}`}
                            >
                              {statusLabel}
                            </span>
                            <h3 id={`client-quote-${quote.id}-title`}>
                              {quote.servicio}
                            </h3>
                          </div>
                          <strong>
                            {Number.isFinite(amount)
                              ? `S/ ${formatCurrency(amount)}`
                              : `S/ ${quote.monto}`}
                          </strong>
                        </div>
                        <p className="client-quote-description">
                          {quote.descripcion || "La propuesta no incluye detalles adicionales."}
                        </p>
                        <div className="client-quote-meta">
                          <span>
                            Creada: {formatPortalDate(quote.created_at)}
                          </span>
                          {quote.responded_at && (
                            <span>
                              Respondida:{" "}
                              {formatPortalDate(quote.responded_at)}
                            </span>
                          )}
                        </div>
                        {quote.estado === "enviada" ? (
                          <>
                            <p className="client-quote-email-note">
                              Revisa el correo asociado para ver la propuesta
                              completa. Si no la encuentras, contacta a
                              DigitalPyme antes de responder.
                            </p>
                            <div className="portal-actions client-quote-actions">
                              <button
                                className="button"
                                type="button"
                                disabled={
                                  quoteActionId !== null || quotesError !== ""
                                }
                                onClick={() =>
                                  void respondToQuote(quote.id, "aceptada")
                                }
                              >
                                {quoteActionId === quote.id
                                  ? "Procesando..."
                                  : "Aceptar cotización"}
                              </button>
                              <button
                                className="button button-secondary"
                                type="button"
                                disabled={
                                  quoteActionId !== null || quotesError !== ""
                                }
                                onClick={() =>
                                  void respondToQuote(quote.id, "rechazada")
                                }
                              >
                                {quoteActionId === quote.id
                                  ? "Procesando..."
                                  : "Rechazar"}
                              </button>
                            </div>
                          </>
                        ) : (
                          <p className="client-quote-response-note">
                            {quote.estado === "aceptada"
                              ? "Aceptaste esta propuesta."
                              : "Rechazaste esta propuesta."}
                          </p>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {tab === "resumen" && !loading && !projectLoading && (
            <section
              className="client-dashboard"
              aria-label="Resumen del cliente"
            >
              {(activeProject || pendingQuotesCount > 0) && (
                <section
                  className="portal-notifications portal-panel"
                  aria-labelledby="portal-notifications-title"
                >
                  <div className="panel-head">
                    <div>
                      <h2 id="portal-notifications-title">
                        Notificaciones
                      </h2>
                      <p>
                        {totalPendingClientActions > 0
                          ? `${totalPendingClientActions} acción${totalPendingClientActions === 1 ? "" : "es"} requiere atención.`
                          : "Todo al día. No tienes acciones pendientes."}
                      </p>
                    </div>
                    {totalPendingClientActions > 0 && (
                      <span className="portal-notification-count">
                        {totalPendingClientActions}
                      </span>
                    )}
                  </div>
                  {portalNotifications.length > 0 ? (
                    <div className="portal-notification-list">
                      {portalNotifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.tab)}
                        >
                          <span className="portal-notification-icon">
                            <Icon
                              name={item.tab === "pagos" ? "money" : "file"}
                              size={16}
                            />
                          </span>
                          <span>
                            <b>{item.title}</b>
                            <small>{item.detail}</small>
                          </span>
                          <Icon name="chevron" size={16} />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="portal-notification-empty">
                      Te avisaremos aquí cuando haya algo que revisar.
                    </p>
                  )}
                </section>
              )}
              {activeProject ? (
                <>
                  <div className="client-dashboard-metrics">
                    <article className="client-metric-card client-metric-featured">
                      <span>Presupuesto aprobado</span>
                      <strong>S/ {formatCurrency(quoteAmount)}</strong>
                      <small>
                        {formatClientProjectName(
                          activeProject.cotizacion?.servicio ??
                            activeProject.nombre,
                        )}
                      </small>
                    </article>
                    <article className="client-metric-card">
                      <span>Total pagado</span>
                      <strong>S/ {formatCurrency(verifiedPaidAmount)}</strong>
                      <small>Pagos verificados</small>
                    </article>
                    <article className="client-metric-card">
                      <span>Saldo del proyecto</span>
                      <strong>S/ {formatCurrency(remainingBalance)}</strong>
                      <small>Según pagos verificados</small>
                    </article>
                  </div>

                  <div className="client-dashboard-grid">
                    <div className="client-dashboard-main">
                      <section className="portal-panel client-chart-panel">
                        <div className="panel-head">
                          <div>
                            <h2>Hitos del proyecto</h2>
                            <p>Estado actual de tus entregables.</p>
                          </div>
                          <button
                            className="client-text-button"
                            type="button"
                            onClick={() => setTab("proyecto")}
                          >
                            Ver proyecto <Icon name="arrow" size={14} />
                          </button>
                        </div>
                        {activeProject.milestones.length === 0 ? (
                          <div className="client-chart-empty">
                            <span>
                              <Icon name="spark" size={18} />
                            </span>
                            <p>Aún no hay hitos registrados para mostrar.</p>
                          </div>
                        ) : (
                          <div className="client-milestone-chart">
                            {milestoneBars.map((item) => (
                              <div
                                className="client-milestone-bar"
                                key={item.label}
                              >
                                <div className="client-milestone-bar-value">
                                  {item.count}
                                </div>
                                <div className="client-milestone-bar-track">
                                  <i
                                    className={
                                      item.count > 0 ? "has-value" : ""
                                    }
                                    style={{
                                      height: `${(item.count / milestoneBarScale) * 100}%`,
                                    }}
                                  />
                                </div>
                                <span>{item.label}</span>
                              </div>
                            ))}
                            <div className="client-milestone-chart-total">
                              <strong>{activeProject.milestones.length}</strong>
                              <span>hitos en total</span>
                            </div>
                          </div>
                        )}
                      </section>

                      <section className="portal-panel client-transactions-panel">
                        <div className="panel-head">
                          <div>
                            <h2>Actividad reciente</h2>
                            <p>Pagos registrados y estado de verificación.</p>
                          </div>
                          <button
                            className="client-text-button"
                            type="button"
                            onClick={() => setTab("pagos")}
                          >
                            Ver pagos <Icon name="arrow" size={14} />
                          </button>
                        </div>
                        {payments.length === 0 ? (
                          <p>
                            Aún no hay pagos registrados para este proyecto.
                          </p>
                        ) : (
                          <>
                            <div className="client-transaction-head">
                              <span>Concepto</span>
                              <span>Fecha</span>
                              <span>Estado</span>
                              <span>Monto</span>
                            </div>
                            {payments.slice(0, 5).map((payment) => (
                              <div
                                className="client-transaction-row"
                                key={payment.id}
                              >
                                <span className="client-transaction-method">
                                  <i
                                    className={
                                      payment.status === "pagado"
                                        ? "is-paid"
                                        : ""
                                    }
                                  >
                                    <Icon
                                      name={
                                        payment.status === "pagado"
                                          ? "check"
                                          : "money"
                                      }
                                      size={14}
                                    />
                                  </i>
                                  <b>
                                    {payment.milestone?.titulo ??
                                      (payment.milestone_id
                                        ? "Pago por hito"
                                        : "Proyecto completo")}
                                    <small>
                                      {payment.method === "card"
                                        ? "Tarjeta"
                                        : payment.method === "yape_plin"
                                          ? "Yape/Plin"
                                          : "Transferencia bancaria"}
                                    </small>
                                  </b>
                                </span>
                                <span>
                                  {new Date(
                                    payment.created_at,
                                  ).toLocaleDateString("es-PE")}
                                </span>
                                <i
                                  className={`client-transaction-status ${
                                    payment.status === "pagado" ? "is-paid" : ""
                                  }`}
                                >
                                  {payment.status.replace(/_/g, " ")}
                                </i>
                                <strong>
                                  S/ {formatCurrency(Number(payment.amount))}
                                </strong>
                              </div>
                            ))}
                          </>
                        )}
                      </section>
                    </div>

                    <aside className="client-dashboard-aside">
                      <section className="client-project-card client-performance-card">
                        <div className="client-performance-heading">
                          <span className="client-project-card-label">
                            AVANCE DEL PROYECTO
                          </span>
                          <Icon name="grid" size={17} />
                        </div>
                        <div className="client-project-card-heading">
                          <h2>{formatClientProjectName(activeProject.nombre)}</h2>
                          <div
                            className="client-project-radial"
                            style={{
                              background: `conic-gradient(var(--lime) ${activeProject.progreso}%, #48635e 0)`,
                            }}
                          >
                            <strong>{activeProject.progreso}%</strong>
                            <span>avance</span>
                          </div>
                        </div>
                        <span className="client-project-status">
                          <i />
                          {projectStatusLabels[activeProject.estado] ??
                            activeProject.estado.replace(/_/g, " ")}
                        </span>
                        <div className="client-project-progress">
                          <i style={{ width: `${activeProject.progreso}%` }} />
                        </div>
                        <div className="client-project-delivery">
                          <span>Hitos aprobados</span>
                          <b>
                            {approvedMilestones} de{" "}
                            {activeProject.milestones.length}
                          </b>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab("proyecto")}
                        >
                          Ver proyecto <Icon name="arrow" size={15} />
                        </button>
                      </section>

                      <section className="portal-panel client-next-card">
                        <span className="client-next-card-icon">
                          <Icon name="calendar" size={16} />
                        </span>
                        <span className="client-project-card-label">
                          PRÓXIMO PASO
                        </span>
                        <h3>
                          {activeProject.milestones.find(
                            (milestone) => milestone.estado !== "aprobado",
                          )?.titulo ??
                            (activeProject.estado === "completado"
                              ? "Proyecto completado"
                              : "Pendiente de coordinación")}
                        </h3>
                        <p>
                          {activeProject.fecha_entrega
                            ? `Fecha de entrega estimada: ${activeProject.fecha_entrega}`
                            : "Revisa tus hitos para conocer las próximas entregas."}
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab("proyecto")}
                        >
                          Ver avances <Icon name="arrow" size={14} />
                        </button>
                      </section>
                    </aside>
                  </div>
                </>
              ) : projects.length > 0 ? (
                <div className="portal-panel client-dashboard-empty">
                  <p>
                    {loading
                      ? "Cargando el resumen del proyecto..."
                      : "No se pudo mostrar el resumen del proyecto seleccionado."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="client-dashboard-metrics">
                    <article className="client-metric-card client-metric-featured">
                      <span>Proyectos activos</span>
                      <strong>0</strong>
                      <small>Tu próximo proyecto puede empezar aquí</small>
                    </article>
                    <article className="client-metric-card">
                      <span>Pagos verificados</span>
                      <strong>—</strong>
                      <small>Sin actividad todavía</small>
                    </article>
                    <article className="client-metric-card">
                      <span>Archivos disponibles</span>
                      <strong>0</strong>
                      <small>Documentos de proyecto</small>
                    </article>
                  </div>

                  <div className="client-dashboard-grid">
                    <div className="client-dashboard-main">
                      <section className="portal-panel client-chart-panel">
                        <div className="panel-head">
                          <div>
                            <h2>Actividad del proyecto</h2>
                            <p>
                              Hitos y entregables aparecerán aquí cuando inicie
                              tu proyecto.
                            </p>
                          </div>
                        </div>
                        <div className="client-chart-empty">
                          <span>
                            <Icon name="spark" size={18} />
                          </span>
                          <p>
                            Tus hitos y entregables aparecerán aquí cuando inicie
                            tu proyecto.
                          </p>
                        </div>
                      </section>

                      <section className="portal-panel client-transactions-panel">
                        <div className="panel-head">
                          <div>
                            <h2>Actividad reciente</h2>
                            <p>Pagos y movimientos de tus proyectos.</p>
                          </div>
                        </div>
                        <div className="client-empty-activity">
                          <span className="client-activity-icon">
                            <Icon name="money" size={15} />
                          </span>
                          <div>
                            <b>Sin movimientos por ahora</b>
                            <small>
                              Tu actividad aparecerá en este espacio.
                            </small>
                          </div>
                        </div>
                      </section>
                    </div>

                    <aside className="client-dashboard-aside">
                      <section className="client-project-card client-performance-card client-empty-project-card">
                        <div className="client-performance-heading">
                          <span className="client-project-card-label">
                            TU ESPACIO DIGITALPYME
                          </span>
                          <Icon name="grid" size={17} />
                        </div>
                        <div className="client-empty-project-visual">
                          <Icon name="spark" size={25} />
                        </div>
                        <h2>Empieza tu próximo proyecto</h2>
                        <p>
                          Explora los servicios y sigue estos pasos para
                          gestionar todo desde tu portal.
                        </p>
                        <ol className="client-empty-project-steps">
                          <li>
                            <span>01</span>
                            <b>Elige el servicio que necesitas</b>
                          </li>
                          <li>
                            <span>02</span>
                            <b>Revisa y acepta tu propuesta</b>
                          </li>
                          <li>
                            <span>03</span>
                            <b>Consulta avances, pagos y archivos aquí</b>
                          </li>
                        </ol>
                        <button type="button" onClick={onClose}>
                          Explorar servicios <Icon name="arrow" size={15} />
                        </button>
                      </section>
                      <section className="portal-panel client-next-card">
                        <span className="client-next-card-icon">
                          <Icon name="file" size={16} />
                        </span>
                        <span className="client-project-card-label">
                          TUS DOCUMENTOS
                        </span>
                        <h3>Archivos y comprobantes</h3>
                        <p>
                          Cuando haya documentos de tu proyecto, podrás
                          descargarlos desde aquí.
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab("archivos")}
                        >
                          Ir a archivos <Icon name="arrow" size={14} />
                        </button>
                      </section>
                    </aside>
                  </div>
                </>
              )}
            </section>
          )}

          {activeProject &&
            !projectLoading &&
            (tab === "resumen" || tab === "proyecto") && (
              <section
                className="portal-panel portal-activity-timeline"
                aria-labelledby="portal-activity-title"
              >
                <div className="panel-head">
                  <div>
                    <h2 id="portal-activity-title">Actividad reciente</h2>
                    <p>
                      Cambios, entregas, documentos y pagos de este proyecto.
                    </p>
                  </div>
                </div>
                {projectActivity.length === 0 ? (
                  <p className="portal-activity-empty">
                    Aún no hay actividad registrada. Aquí aparecerán las
                    actualizaciones del proyecto.
                  </p>
                ) : (
                  <ol>
                    {projectActivity.slice(0, 8).map((item) => (
                      <li key={item.id}>
                        <span className="portal-activity-marker">
                          <Icon name="check" size={13} />
                        </span>
                        <div>
                          <b>{item.title}</b>
                          <p>{item.detail}</p>
                          <small>{formatPortalDate(item.date)}</small>
                        </div>
                        {item.status && (
                          <span className="portal-activity-status">
                            {item.status.replace(/_/g, " ")}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}

          {activeProject &&
            !projectLoading &&
            (tab === "resumen" || tab === "proyecto") && (
            <>
              {tab === "proyecto" && (
                <div className="project-overview">
                  <div>
                    <span>Proyecto</span>
                    <strong>{formatClientProjectName(activeProject.nombre)}</strong>
                    <div className="progress-track">
                      <i style={{ width: `${activeProject.progreso}%` }} />
                    </div>
                  </div>
                  <div>
                    <span>Estado</span>
                    <b>
                      {projectStatusLabels[activeProject.estado] ??
                        activeProject.estado.replace(/_/g, " ")}
                    </b>
                  </div>
                  <div>
                    <span>Progreso</span>
                    <b>{activeProject.progreso}%</b>
                  </div>
                  <div>
                    <span>Entrega</span>
                    <b>{activeProject.fecha_entrega ?? "Por definir"}</b>
                  </div>
                </div>
              )}
              {tab === "proyecto" && (
                <div className="portal-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Presupuesto y avances</h2>
                      <p>
                        {formatClientProjectName(
                          activeProject.cotizacion?.servicio ??
                            activeProject.nombre,
                        )}
                      </p>
                    </div>
                    <strong>S/ {formatCurrency(quoteAmount)}</strong>
                  </div>
                  {activeProject.cotizacion?.descripcion && (
                    <p>{activeProject.cotizacion.descripcion}</p>
                  )}
                  {(activeProject.estado === "revision" ||
                    activeProject.estado === "completado") &&
                    (activeProject.resumen_entrega ||
                      activeProject.url_entregable) && (
                      <section
                        className="portal-panel client-service-delivery"
                        aria-labelledby="service-delivery-title"
                      >
                        <h2 id="service-delivery-title">
                          {activeProject.estado === "completado"
                            ? "Servicio entregado"
                            : "Entregable listo para revisar"}
                        </h2>
                        {activeProject.modalidad_entrega && (
                          <p>
                            Modalidad:{" "}
                            <b>
                              {activeProject.modalidad_entrega ===
                              "infra_cliente"
                                ? "Implementación en tu infraestructura"
                                : "Despliegue o soporte gestionado"}
                            </b>
                          </p>
                        )}
                        {activeProject.resumen_entrega && (
                          <p>{activeProject.resumen_entrega}</p>
                        )}
                        {activeProject.url_entregable && (
                          <a
                            className="button"
                            href={activeProject.url_entregable}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Abrir entregable
                          </a>
                        )}
                      </section>
                    )}
                  {activeProject.estado === "revision" && (
                    <section
                      className="portal-panel client-delivery-review"
                      aria-labelledby="delivery-review-title"
                    >
                      <h2 id="delivery-review-title">Revisa la entrega</h2>
                      <p>
                        Aprueba el trabajo o indícanos qué ajustes necesitas.
                      </p>
                      <label>
                        Comentarios para solicitar cambios
                        <textarea
                          maxLength={2000}
                          minLength={5}
                          value={deliveryComments}
                          onChange={(event) =>
                            setDeliveryComments(event.target.value)
                          }
                        />
                      </label>
                      <div className="portal-actions">
                        <button
                          className="button"
                          type="button"
                          disabled={deliveryBusy}
                          onClick={() => void respondToDelivery("approve")}
                        >
                          Aprobar entrega
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          disabled={
                            deliveryBusy || deliveryComments.trim().length < 5
                          }
                          onClick={() =>
                            void respondToDelivery("request_changes")
                          }
                        >
                          Solicitar cambios
                        </button>
                      </div>
                    </section>
                  )}
                  <section
                    className="portal-panel client-service-requests"
                    aria-labelledby="service-requests-title"
                  >
                    <h2 id="service-requests-title">
                      Cambios, incidencias o cancelación
                    </h2>
                    <p>
                      Describe tu solicitud. Se revisará según el alcance y las
                      condiciones de la propuesta; enviarla no confirma un
                      reembolso ni un cambio de alcance.
                    </p>
                    <form
                      className="auth-form"
                      onSubmit={(event) => void submitServiceRequest(event)}
                    >
                      <label>
                        Tipo de solicitud
                        <select
                          value={serviceRequestType}
                          disabled={serviceRequestBusy}
                          onChange={(event) =>
                            setServiceRequestType(
                              event.target.value as ProjectServiceRequest["type"],
                            )
                          }
                        >
                          <option value="ajuste">Ajuste o corrección</option>
                          <option value="incidencia">Incidencia</option>
                          <option value="cancelacion">Cancelación</option>
                          <option value="reembolso">Reembolso</option>
                          <option value="reprogramacion">Reprogramación</option>
                        </select>
                      </label>
                      <label>
                        Motivo y detalle
                        <textarea
                          required
                          minLength={10}
                          maxLength={4000}
                          value={serviceRequestReason}
                          disabled={serviceRequestBusy}
                          onChange={(event) =>
                            setServiceRequestReason(event.target.value)
                          }
                        />
                      </label>
                      {serviceRequestError && (
                        <p className="form-status error" role="alert">
                          {serviceRequestError}
                        </p>
                      )}
                      {serviceRequestNotice && (
                        <p className="form-status success" role="status">
                          {serviceRequestNotice}
                        </p>
                      )}
                      <button
                        className="button"
                        type="submit"
                        disabled={
                          serviceRequestBusy ||
                          serviceRequestReason.trim().length < 10
                        }
                      >
                        {serviceRequestBusy
                          ? "Enviando..."
                          : "Enviar solicitud"}
                      </button>
                    </form>
                    <div className="client-service-request-list">
                      <h3>Seguimiento de solicitudes</h3>
                      {(activeProject.service_requests ?? []).length === 0 ? (
                        <p>Aún no has enviado solicitudes para este proyecto.</p>
                      ) : (
                        activeProject.service_requests?.map((serviceRequest) => (
                          <article key={serviceRequest.id}>
                            <strong>
                              #{serviceRequest.id} ·{" "}
                              {{
                                ajuste: "Ajuste o corrección",
                                incidencia: "Incidencia",
                                cancelacion: "Cancelación",
                                reembolso: "Reembolso",
                                reprogramacion: "Reprogramación",
                              }[serviceRequest.type]}
                            </strong>
                            <p>
                              Estado:{" "}
                              {{
                                pendiente: "Recibida",
                                en_revision: "En revisión",
                                resuelta: "Resuelta",
                                cerrada: "Cerrada",
                              }[serviceRequest.status]}
                            </p>
                            <p>{serviceRequest.reason}</p>
                            {serviceRequest.response_message && (
                              <p>
                                <b>Respuesta de DigitalPyme:</b>{" "}
                                {serviceRequest.response_message}
                              </p>
                            )}
                            {serviceRequest.resolution_amount !== null &&
                              serviceRequest.resolution_currency && (
                                <p>
                                  Monto registrado:{" "}
                                  {serviceRequest.resolution_currency === "PEN"
                                    ? "S/ PEN"
                                    : "$ USD"}{" "}
                                  {formatCurrency(
                                    Number(serviceRequest.resolution_amount),
                                  )}
                                </p>
                              )}
                          </article>
                        ))
                      )}
                    </div>
                  </section>
                  <div className="timeline">
                    {stages.map((stage, index) => (
                      <div
                        key={stage}
                        className={`timeline-step ${
                          index < stageIndex ? "done" : ""
                        } ${index === stageIndex ? "current" : ""}`}
                      >
                        <span>
                          {index < stageIndex ? (
                            <Icon name="check" size={15} />
                          ) : (
                            `0${index + 1}`
                          )}
                        </span>
                        <h3>{stage}</h3>
                      </div>
                    ))}
                  </div>
                  <h2>Hitos del proyecto</h2>
                  {activeProject.milestones.length === 0 && (
                    <p>Aún no hay hitos registrados.</p>
                  )}
                  {activeProject.milestones.map((milestone) => (
                    <div className="payment-row" key={milestone.id}>
                      <span>
                        <Icon
                          name={
                            milestone.estado === "aprobado" ? "check" : "file"
                          }
                          size={15}
                        />
                      </span>
                      <p>
                        <b>{milestone.titulo}</b>
                        {milestone.descripcion}
                      </p>
                      <strong>
                        {milestone.monto === null
                          ? "—"
                          : `S/ ${formatCurrency(Number(milestone.monto))}`}
                      </strong>
                      <i
                        className={
                          milestone.estado === "aprobado"
                            ? "pagado"
                            : "pendiente"
                        }
                      >
                        {milestone.estado.replace(/_/g, " ")}
                      </i>
                      {milestone.estado === "pendiente_aprobacion" && (
                        <button
                          className="button"
                          type="button"
                          onClick={() => void approveMilestone(milestone.id)}
                        >
                          Aprobar hito
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeProject && tab === "archivos" && (
            <div className="portal-panel">
              <div className="panel-head">
                <div>
                  <h2>Documentos de tu proyecto</h2>
                  <p>Descarga archivos y comprobantes disponibles.</p>
                </div>
              </div>
              {renderFileList(files)}
            </div>
          )}

          {activeProject && tab === "pagos" && (
            <>
              <div className="payment-summary">
                <div>
                  <span>Presupuesto aceptado</span>
                  <strong>S/ {formatCurrency(quoteAmount)}</strong>
                </div>
                <div>
                  <span>Pagado</span>
                  <strong>
                    S/{" "}
                    {formatCurrency(verifiedPaidAmount)}
                  </strong>
                </div>
                <div>
                  <span>Por verificar</span>
                  <strong>
                    S/{" "}
                    {formatCurrency(pendingVerificationAmount)}
                  </strong>
                </div>
              </div>

              <div className="portal-panel">
                <div className="panel-head">
                  <div>
                    <h2>Realizar un pago</h2>
                    <p>Paga el presupuesto completo o un hito aprobado.</p>
                  </div>
                </div>
                <div className="payment-row">
                  <span>
                    <Icon name="money" size={16} />
                  </span>
                  <p>
                    <b>Proyecto completo</b>
                    {formatClientProjectName(
                      activeProject.cotizacion?.servicio ?? activeProject.nombre,
                    )}
                  </p>
                  <strong>S/ {formatCurrency(quoteAmount)}</strong>
                  <i
                    className={
                      hasPaidFullPayment || fullPaymentUnderReview
                        ? "pagado"
                        : "próximo"
                    }
                  >
                    {hasPaidFullPayment
                      ? "Aprobado"
                      : fullPaymentUnderReview
                        ? "Pago en verificación"
                        : hasActiveFullPayment
                          ? "Pago pendiente"
                          : "Disponible"}
                  </i>
                  <div className="payment-row__actions">
                    <button
                      className="button"
                      type="button"
                      disabled={
                        hasActiveFullPayment ||
                        hasActiveMilestonePayment ||
                        fullPaymentUnderReview
                      }
                      onClick={() =>
                        openTransferModal(
                          formatClientProjectName(
                            activeProject.cotizacion?.servicio ??
                              activeProject.nombre,
                          ),
                          quoteAmount,
                        )
                      }
                    >
                      {fullPaymentUnderReview
                        ? "Pago en verificación"
                        : hasPaidFullPayment
                          ? "Pago aprobado"
                          : "Transferencia"}
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={
                        hasActiveFullPayment || hasActiveMilestonePayment
                      }
                      onClick={() =>
                        openCheckoutDemo(
                          formatClientProjectName(
                            activeProject.cotizacion?.servicio ??
                              activeProject.nombre,
                          ),
                          quoteAmount,
                        )
                      }
                    >
                      Pasarela de pago
                    </button>
                  </div>
                </div>

                {activeProject.milestones
                  .filter(
                    (milestone) =>
                      milestone.estado === "aprobado" &&
                      milestone.monto !== null &&
                      Number(milestone.monto) > 0,
                  )
                  .map((milestone) => {
                    const milestonePayments = payments.filter(
                      (payment) => payment.milestone_id === milestone.id,
                    )
                    const isActive =
                      hasActiveFullPayment ||
                      milestonePayments.some((payment) =>
                        ["pendiente", "comprobante_enviado", "pagado"].includes(
                          payment.status,
                        ),
                      )
                    const isPaid = milestonePayments.some(
                      (payment) => payment.status === "pagado",
                    )
                    return (
                      <div className="payment-row" key={milestone.id}>
                        <span>
                          <Icon name="check" size={16} />
                        </span>
                        <p>
                          <b>{milestone.titulo}</b>Hito aprobado
                        </p>
                        <strong>
                          S/ {formatCurrency(Number(milestone.monto))}
                        </strong>
                        <i className={isPaid ? "pagado" : "próximo"}>
                          {isPaid ? "pagado" : "disponible"}
                        </i>
                        <div>
                          <button
                            className="button"
                            type="button"
                            disabled={isActive}
                            onClick={() =>
                              openTransferModal(
                                milestone.titulo,
                                Number(milestone.monto),
                                milestone.id,
                              )
                            }
                          >
                            Transferencia
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            disabled={isActive}
                            onClick={() =>
                              openCheckoutDemo(
                                milestone.titulo,
                                Number(milestone.monto),
                              )
                            }
                          >
                            Pasarela de pago
                          </button>
                        </div>
                      </div>
                    )
                  })}

              </div>

              <div className="portal-panel">
                <div className="panel-head">
                  <div>
                    <h2>Historial de pagos</h2>
                    <p>El estado se actualiza cuando se verifica el pago.</p>
                  </div>
                </div>
                {payments.length === 0 && (
                  <p>Aún no hay pagos registrados para este proyecto.</p>
                )}
                {payments.map((payment) => (
                  <div
                    className="payment-row client-payment-history-row"
                    key={payment.id}
                  >
                    <span>
                      <Icon
                        name={payment.status === "pagado" ? "check" : "money"}
                        size={16}
                      />
                    </span>
                    <p>
                      <b>
                        {payment.milestone?.titulo ??
                          (payment.milestone_id
                            ? "Pago por hito"
                            : "Proyecto completo")}
                      </b>
                      {payment.method === "card"
                        ? "Tarjeta · Mercado Pago"
                        : payment.method === "yape_plin"
                          ? "Yape/Plin"
                          : "Transferencia bancaria"}{" "}
                      ·{" "}
                      {formatPortalDate(payment.created_at)}
                      {payment.operation_number
                        ? ` · Operación ${payment.operation_number}`
                        : ""}
                    </p>
                    <strong>S/ {formatCurrency(Number(payment.amount))}</strong>
                    <i
                      className={
                        payment.status === "pagado"
                          ? "pagado payment-status-badge"
                          : payment.status === "fallido" ||
                              payment.status === "rechazado"
                            ? "pendiente payment-status-badge"
                            : "próximo payment-status-badge"
                      }
                    >
                      {payment.status === "pagado"
                        ? "Aprobado"
                        : payment.status === "rechazado"
                          ? "Rechazado"
                          : payment.status === "comprobante_enviado"
                            ? "Pendiente"
                            : payment.status === "pendiente"
                              ? "Pendiente de comprobante"
                              : "Fallido"}
                    </i>
                    {payment.status === "pagado" && (
                      <button
                        type="button"
                        disabled={downloadingId === payment.id}
                        onClick={() => void downloadPaymentReceipt(payment)}
                      >
                        {downloadingId === payment.id
                          ? "Preparando recibo..."
                          : "Descargar recibo PDF"}
                      </button>
                    )}
                    {payment.receipt && (
                      <button
                        type="button"
                        disabled={downloadingId === payment.receipt.id}
                        onClick={() => void downloadFile(payment.receipt!)}
                      >
                        {downloadingId === payment.receipt.id
                          ? "Abriendo voucher..."
                          : "Ver voucher"}
                      </button>
                    )}
                    {payment.method !== "card" &&
                      payment.status === "pendiente" &&
                      !payment.receipt && (
                        <label className="button">
                          Adjuntar comprobante
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            hidden
                            onChange={(event) => {
                              const file = event.target.files?.[0]
                              if (file) void sendReceipt(payment, file)
                              event.currentTarget.value = ""
                            }}
                          />
                        </label>
                      )}
                    {payment.receipt && (
                      <i
                        className={
                          payment.status === "pagado" ? "pagado" : "pendiente"
                        }
                      >
                        {payment.status === "pagado"
                          ? "verificado"
                          : "en revisión"}
                      </i>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "cuenta" && (
            <div className="portal-panel">
              <section className="portal-profile-panel" aria-labelledby="portal-profile-title">
                <div className="panel-head">
                  <div>
                    <h2 id="portal-profile-title">Datos de tu cuenta</h2>
                    <p>Información vinculada a tu acceso al portal.</p>
                  </div>
                </div>
                <dl className="portal-profile-details">
                  <div>
                    <dt>Nombre</dt>
                    <dd>{session.usuario.name}</dd>
                  </div>
                  <div>
                    <dt>Correo</dt>
                    <dd>{session.usuario.email}</dd>
                  </div>
                </dl>
                <p className="portal-profile-note">
                  Para cambiar tu nombre o correo, solicita la actualización al
                  equipo de soporte.
                </p>
                <a
                  className="button button-secondary"
                  href={`mailto:hola@digitalpyme.pe?subject=${encodeURIComponent("Actualización de datos de mi cuenta")}&body=${encodeURIComponent(`Solicito actualizar los datos de mi cuenta del portal.\nCorreo actual: ${session.usuario.email}`)}`}
                >
                  Solicitar cambio de datos
                </a>
              </section>
              <div className="panel-head">
                <div>
                  <h2>Cambiar contraseña</h2>
                  <p>
                    Usa al menos 12 caracteres y cumple 4 de los 5 requisitos
                    que aparecen debajo.
                  </p>
                </div>
              </div>
              <form className="auth-form" onSubmit={updatePassword}>
                <button
                  type="button"
                  className="password-all-toggle"
                  aria-pressed={showChangePasswords}
                  onClick={() =>
                    setShowChangePasswords((visible) => !visible)
                  }
                >
                  {showChangePasswords
                    ? "Ocultar contraseñas"
                    : "Mostrar contraseñas"}
                </button>
                <label>
                  Contraseña actual
                  <span className="password-field">
                    <input
                      type={showChangePasswords ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                    />
                  </span>
                </label>
                <label>
                  Nueva contraseña
                  <span className="password-field">
                    <input
                      type={showChangePasswords ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={12}
                      required
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                    />
                  </span>
                </label>
                {newPassword.length > 0 && (
                  <div
                    className="password-strength"
                    aria-live="polite"
                    data-strength={newPasswordStrength}
                  >
                    <span>{newPasswordStrengthMessage}</span>
                    <i>
                      {Array.from({ length: 5 }, (_, index) => (
                        <b
                          key={index}
                          className={index < newPasswordStrength ? "active" : ""}
                        />
                      ))}
                    </i>
                  </div>
                )}
                <label>
                  Confirmar nueva contraseña
                  <span className="password-field">
                    <input
                      type={showChangePasswords ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={12}
                      required
                      value={newPasswordConfirmation}
                      onChange={(event) =>
                        setNewPasswordConfirmation(event.target.value)
                      }
                    />
                  </span>
                  {newPasswordConfirmation.length > 0 && (
                    <small
                      className={
                        newPasswordMatches
                          ? "password-match is-valid"
                          : "password-match is-invalid"
                      }
                    >
                      {newPasswordMatches
                        ? "Las contraseñas coinciden"
                        : "Las contraseñas no coinciden"}
                    </small>
                  )}
                </label>
                <button
                  className="button"
                  type="submit"
                  disabled={!newPasswordMeetsRequirements || !newPasswordMatches}
                >
                  Actualizar contraseña
                </button>
              </form>
            </div>
          )}
        </div>
        <nav className="portal-mobile-nav">
          {([
            ["resumen", "Resumen", "grid"],
            ["cotizaciones", "Cotizaciones", "file"],
            ["proyecto", "Proyecto", "spark"],
            ["pagos", "Pagos", "money"],
            ["archivos", "Archivos", "file"],
            ["pedidos", "Pedidos", "grid"],
            ["cuenta", "Cuenta", "user"],
          ] as const).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              className={tab === key ? "active" : ""}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => selectTab(key)}
            >
              <Icon name={icon} size={17} />
              {label}
              {(key === "proyecto" && pendingProjectActions > 0) ||
              (key === "pagos" && pendingPaymentsCount > 0) ||
              (key === "cotizaciones" && pendingQuotesCount > 0) ? (
                <span
                  className="portal-mobile-nav-badge"
                  aria-label={
                    key === "proyecto"
                      ? `${pendingProjectActions} acciones pendientes`
                      : key === "pagos"
                        ? `${pendingPaymentsCount} pagos pendientes`
                        : `${pendingQuotesCount} cotizaciones por revisar`
                  }
                >
                  {key === "proyecto"
                    ? pendingProjectActions
                    : key === "pagos"
                      ? pendingPaymentsCount
                      : pendingQuotesCount}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
      </main>
      {transferTarget && paymentOptions && (
        <ProjectTransferModal
          target={transferTarget}
          bankTransfer={paymentOptions.bank_transfer}
          yapePlin={paymentOptions.yape_plin}
          onSubmit={submitTransfer}
          onClose={() => setTransferTarget(null)}
        />
      )}
      {checkoutDemoTarget && (
        <ProjectPaymentDemo
          target={checkoutDemoTarget}
          method={checkoutDemoMethod}
          notice={checkoutDemoNotice}
          onMethodChange={(method) => {
            setCheckoutDemoMethod(method)
            setCheckoutDemoNotice("")
          }}
          onSimulate={() =>
            setCheckoutDemoNotice(
              "Prueba visual completada. No se realizó ningún cobro ni se registró un pago en el panel del cliente o del administrador.",
            )
          }
          onClose={() => setCheckoutDemoTarget(null)}
        />
      )}
    </div>
  )
}
