import { useEffect, useState } from "react"

import {
  updateAdminProject,
  updateAdminServiceRequest,
  type AdminProject,
  type ProjectServiceRequest,
} from "./lib/api"

const checklistItems = [
  ["alcance_confirmado", "Alcance de la propuesta confirmado"],
  ["brief_revisado", "Brief y objetivos revisados"],
  ["insumos_recibidos", "Contenido y recursos de marca recibidos"],
  ["accesos_coordinados", "Accesos necesarios coordinados"],
] as const

type ServiceRequestDraft = {
  status: Exclude<ProjectServiceRequest["status"], "pendiente">
  resolution: Exclude<ProjectServiceRequest["resolution"], null> | ""
  resolution_amount: string
  resolution_currency: "PEN" | "USD" | ""
  response_message: string
  internal_notes: string
}

const serviceRequestTypes: Record<ProjectServiceRequest["type"], string> = {
  ajuste: "Ajuste o corrección",
  incidencia: "Incidencia",
  cancelacion: "Cancelación",
  reembolso: "Reembolso",
  reprogramacion: "Reprogramación",
}

const serviceRequestStatuses: Record<ProjectServiceRequest["status"], string> = {
  pendiente: "Pendiente",
  en_revision: "En revisión",
  resuelta: "Resuelta",
  cerrada: "Cerrada",
}

const serviceRequestResolutions: Record<
  Exclude<ProjectServiceRequest["resolution"], null>,
  string
> = {
  ajuste_incluido: "Ajuste/corrección incluida",
  reprogramacion: "Reprogramación acordada",
  compensacion: "Compensación acordada",
  reembolso_parcial: "Reembolso parcial registrado",
  reembolso_total: "Reembolso total registrado",
  cierre_no_procede: "Cierre: no procede",
}

function draftFromRequest(request: ProjectServiceRequest): ServiceRequestDraft {
  return {
    status: request.status === "pendiente" ? "en_revision" : request.status,
    resolution: request.resolution ?? "",
    resolution_amount:
      request.resolution_amount === null
        ? ""
        : String(request.resolution_amount),
    resolution_currency: request.resolution_currency ?? "",
    response_message: request.response_message ?? "",
    internal_notes: request.internal_notes ?? "",
  }
}

function whatsappUrl(
  phone: string | null | undefined,
  clientName: string,
  projectName: string,
  request: ProjectServiceRequest,
): string | null {
  const digits = (phone ?? "").replace(/\D/g, "")
  const internationalPhone = /^9\d{8}$/.test(digits) ? `51${digits}` : digits
  if (internationalPhone.length < 8 || internationalPhone.length > 15) return null

  const amount =
    request.resolution_amount !== null && request.resolution_currency
      ? ` Monto registrado: ${request.resolution_currency} ${Number(request.resolution_amount).toFixed(2)}.`
      : ""
  const message = [
    `Hola ${clientName}, actualizamos tu solicitud #${request.id} del proyecto "${projectName}".`,
    `Estado: ${serviceRequestStatuses[request.status]}.`,
    request.response_message,
    amount,
  ]
    .filter(Boolean)
    .join(" ")

  return `https://wa.me/${internationalPhone}?text=${encodeURIComponent(message)}`
}

function projectStatusWhatsAppUrl(project: AdminProject): string | null {
  const digits = (project.client.telefono ?? "").replace(/\D/g, "")
  const internationalPhone = /^9\d{8}$/.test(digits) ? `51${digits}` : digits
  if (internationalPhone.length < 8 || internationalPhone.length > 15) return null

  const payment =
    project.payments?.find((item) => item.status === "pagado") ??
    project.payments?.[0]
  const paymentMethods: Record<string, string> = {
    bank_transfer: "Transferencia bancaria",
    yape_plin: "Yape o Plin",
    card: "Tarjeta",
  }
  const statusLabels: Record<string, string> = {
    planificacion: "Pedido recibido",
    en_progreso: "Preparando servicio",
    revision: "Entrega para revisar",
    completado: "Servicio entregado",
    pausado: "En pausa",
  }
  const currencyLabel =
    payment?.currency === "USD"
      ? "$ USD"
      : payment?.currency === "PEN"
        ? "S/ PEN"
        : "pendiente de confirmar"
  const paymentSummary = payment
    ? `Pago: ${paymentMethods[payment.method] ?? payment.method}; ${currencyLabel} ${Number(payment.amount).toFixed(2)}.`
    : `Moneda: ${currencyLabel}. Método de pago pendiente de definir.`
  const message = [
    `Hola ${project.client.nombre}, te compartimos una actualización de tu servicio "${project.nombre}".`,
    `Estado: ${statusLabels[project.estado] ?? project.estado}.`,
    `Progreso: ${project.progreso} %.`,
    paymentSummary,
    project.resumen_entrega,
    project.url_entregable ? `Entregable: ${project.url_entregable}` : "",
  ]
    .filter(Boolean)
    .join(" ")

  return `https://wa.me/${internationalPhone}?text=${encodeURIComponent(message)}`
}

type Props = {
  token: string
  project: AdminProject
  onUpdated: (project: AdminProject) => void
}

export default function ProjectFulfillmentCard({
  token,
  project,
  onUpdated,
}: Props) {
  const [checklist, setChecklist] = useState<Record<string, boolean>>(
    project.recepcion_checklist ?? {},
  )
  const [notes, setNotes] = useState(project.notas_preparacion ?? "")
  const [deliveryMode, setDeliveryMode] = useState(project.modalidad_entrega ?? "")
  const [deliveryUrl, setDeliveryUrl] = useState(project.url_entregable ?? "")
  const [deliverySummary, setDeliverySummary] = useState(
    project.resumen_entrega ?? "",
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [serviceRequests, setServiceRequests] = useState(
    project.service_requests ?? [],
  )
  const [requestDrafts, setRequestDrafts] = useState<
    Record<number, ServiceRequestDraft>
  >({})
  const [requestBusyId, setRequestBusyId] = useState<number | null>(null)
  const [requestError, setRequestError] = useState("")
  const [requestNotice, setRequestNotice] = useState("")

  useEffect(() => {
    setChecklist(project.recepcion_checklist ?? {})
    setNotes(project.notas_preparacion ?? "")
    setDeliveryMode(project.modalidad_entrega ?? "")
    setDeliveryUrl(project.url_entregable ?? "")
    setDeliverySummary(project.resumen_entrega ?? "")
    setServiceRequests(project.service_requests ?? [])
    setRequestDrafts({})
  }, [
    project.id,
    project.recepcion_checklist,
    project.notas_preparacion,
    project.modalidad_entrega,
    project.url_entregable,
    project.resumen_entrega,
    project.service_requests,
  ])

  const paidPayment = project.payments?.find(
    (payment) => payment.status === "pagado",
  )
  const paymentCurrency =
    paidPayment?.currency ?? project.payments?.[0]?.currency ?? null
  const currencyLabel =
    paymentCurrency === "USD"
      ? "$ USD"
      : paymentCurrency === "PEN"
        ? "S/ PEN"
        : "Sin pago confirmado"
  const projectWhatsApp = projectStatusWhatsAppUrl(project)
  const checklistComplete = checklistItems.every(
    ([key]) => checklist[key] === true,
  )
  const readOnly = ["revision", "completado"].includes(project.estado)

  const save = async (
    estado = project.estado,
    progreso = project.progreso,
    successMessage = "Flujo de servicio actualizado.",
  ) => {
    setBusy(true)
    setError("")
    setNotice("")

    try {
      const updated = await updateAdminProject(token, project.id, {
        estado,
        progreso,
        recepcion_checklist: checklist,
        notas_preparacion: notes.trim() || null,
        modalidad_entrega:
          deliveryMode === "infra_cliente" || deliveryMode === "gestionada"
            ? deliveryMode
            : null,
        url_entregable: deliveryUrl.trim() || null,
        resumen_entrega: deliverySummary.trim() || null,
      })
      onUpdated(updated)
      setNotice(successMessage)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo actualizar el flujo del servicio.",
      )
    } finally {
      setBusy(false)
    }
  }

  const saveServiceRequest = async (serviceRequest: ProjectServiceRequest) => {
    const draft =
      requestDrafts[serviceRequest.id] ?? draftFromRequest(serviceRequest)
    setRequestBusyId(serviceRequest.id)
    setRequestError("")
    setRequestNotice("")

    try {
      const updated = await updateAdminServiceRequest(token, serviceRequest.id, {
        status: draft.status,
        resolution: draft.resolution || null,
        resolution_amount: draft.resolution_amount.trim()
          ? Number(draft.resolution_amount)
          : null,
        resolution_currency: draft.resolution_currency || null,
        response_message: draft.response_message.trim() || null,
        internal_notes: draft.internal_notes.trim() || null,
      })
      setServiceRequests((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      )
      setRequestDrafts((current) => ({
        ...current,
        [updated.id]: draftFromRequest(updated),
      }))
      setRequestNotice(`Solicitud #${updated.id} actualizada y notificada.`)
    } catch (saveError) {
      setRequestError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo actualizar la solicitud.",
      )
    } finally {
      setRequestBusyId(null)
    }
  }

  const updateRequestDraft = (
    serviceRequest: ProjectServiceRequest,
    updates: Partial<ServiceRequestDraft>,
  ) => {
    setRequestDrafts((current) => ({
      ...current,
      [serviceRequest.id]: {
        ...(current[serviceRequest.id] ?? draftFromRequest(serviceRequest)),
        ...updates,
      },
    }))
  }

  return (
    <section className="portal-panel project-fulfillment-card">
      <div className="panel-head">
        <div>
          <h3>Recepción, preparación y entrega</h3>
          <p>
            {project.cotizacion?.servicio ?? project.nombre} · Moneda:{" "}
            {currencyLabel} · Pago: {paidPayment ? "confirmado" : "pendiente"}
            {project.cotizacion?.estado
              ? ` · Cotización ${project.cotizacion.estado}`
              : ""}
          </p>
        </div>
        {projectWhatsApp && (
          <a
            className="button button-secondary"
            href={projectWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
          >
            Notificar avance por WhatsApp
          </a>
        )}
      </div>

      {project.recepcion_confirmada_at && (
        <p className="project-fulfillment-confirmed">
          Recepción confirmada:{" "}
          {new Date(project.recepcion_confirmada_at).toLocaleString("es-PE")}
        </p>
      )}

      {project.brief?.answers && (
        <details className="project-fulfillment-brief">
          <summary>
            Brief del cliente
            {project.brief.submitted_at
              ? ` · recibido ${new Date(project.brief.submitted_at).toLocaleDateString("es-PE")}`
              : ""}
          </summary>
          <dl>
            {Object.entries(project.brief.answers).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replace(/_/g, " ")}</dt>
                <dd>
                  {Array.isArray(value)
                    ? value.join(", ") || "Sin respuesta"
                    : value || "Sin respuesta"}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <h4>1. Recepción y levantamiento</h4>
      <div className="project-fulfillment-checklist">
        {checklistItems.map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={checklist[key] === true}
              disabled={busy || readOnly || project.estado !== "planificacion"}
              onChange={(event) =>
                setChecklist((current) => ({
                  ...current,
                  [key]: event.target.checked,
                }))
              }
            />
            {label}
          </label>
        ))}
        <p>
          Pago: <b>{paidPayment ? "confirmado" : "aún sin confirmar"}</b>
        </p>
      </div>
      {project.estado === "planificacion" && (
        <div className="portal-actions">
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={() =>
              void save(
                project.estado,
                project.progreso,
                "Checklist de recepción guardado.",
              )
            }
          >
            Guardar recepción
          </button>
          <button
            className="button"
            type="button"
            disabled={busy || !checklistComplete || !paidPayment}
            onClick={() =>
              void save(
                "en_progreso",
                Math.max(project.progreso, 10),
                "Recepción confirmada; el servicio está en preparación.",
              )
            }
          >
            Iniciar preparación
          </button>
        </div>
      )}

      <h4>2. Armado y preparación del entregable</h4>
      <label className="project-fulfillment-field">
        Notas internas de preparación
        <textarea
          maxLength={5000}
          value={notes}
          disabled={busy || readOnly}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      {project.estado === "en_progreso" && (
        <>
          <label className="project-fulfillment-field">
            Modalidad de implementación o entrega
            <select
              value={deliveryMode}
              disabled={busy}
              onChange={(event) =>
                setDeliveryMode(
                  event.target.value as "infra_cliente" | "gestionada" | "",
                )
              }
            >
              <option value="">Selecciona una modalidad</option>
              <option value="infra_cliente">
                Implementación en infraestructura del cliente
              </option>
              <option value="gestionada">
                Despliegue o soporte gestionado por DigitalPyme
              </option>
            </select>
          </label>
          <label className="project-fulfillment-field">
            Enlace seguro del entregable (opcional si ya subiste un archivo)
            <input
              type="url"
              maxLength={2048}
              placeholder="https://..."
              value={deliveryUrl}
              disabled={busy}
              onChange={(event) => setDeliveryUrl(event.target.value)}
            />
          </label>
          <label className="project-fulfillment-field">
            Resumen de lo entregado
            <textarea
              maxLength={3000}
              value={deliverySummary}
              disabled={busy}
              onChange={(event) => setDeliverySummary(event.target.value)}
            />
          </label>
          <div className="portal-actions">
            <button
              className="button button-secondary"
              type="button"
              disabled={busy}
              onClick={() =>
                void save(
                  project.estado,
                  project.progreso,
                  "Avance y notas guardados.",
                )
              }
            >
              Guardar preparación
            </button>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() =>
                void save(
                  "revision",
                  Math.max(project.progreso, 90),
                  "Entrega enviada al cliente para revisión.",
                )
              }
            >
              Enviar entrega a revisión
            </button>
          </div>
        </>
      )}

      {(project.estado === "revision" || project.estado === "completado") && (
        <div className="project-fulfillment-delivery">
          <h4>3. Entrega y puesta en marcha</h4>
          {project.modalidad_entrega && (
            <p>
              Modalidad:{" "}
              <b>
                {project.modalidad_entrega === "infra_cliente"
                  ? "Infraestructura del cliente"
                  : "Despliegue o soporte gestionado"}
              </b>
            </p>
          )}
          {project.resumen_entrega && <p>{project.resumen_entrega}</p>}
          {project.url_entregable && (
            <a
              href={project.url_entregable}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir entregable
            </a>
          )}
          <p>
            Estado:{" "}
            <b>
              {project.estado === "revision"
                ? "Esperando revisión del cliente"
                : "Servicio entregado"}
            </b>
          </p>
        </div>
      )}

      <section className="project-service-requests">
        <h4>Solicitudes de cambios y resolución</h4>
        <p>
          Gestiona ajustes, incidencias, cancelaciones, reembolsos y
          reprogramaciones de este servicio.
        </p>
        {serviceRequests.length === 0 ? (
          <p>Aún no hay solicitudes asociadas a este proyecto.</p>
        ) : (
          serviceRequests.map((serviceRequest) => {
            const draft =
              requestDrafts[serviceRequest.id] ??
              draftFromRequest(serviceRequest)
            const terminal = ["resuelta", "cerrada"].includes(
              serviceRequest.status,
            )
            const messageLink = whatsappUrl(
              project.client.telefono,
              project.client.nombre,
              project.nombre,
              serviceRequest,
            )

            return (
              <article
                className="project-service-request"
                key={serviceRequest.id}
              >
                <div className="panel-head">
                  <div>
                    <strong>
                      #{serviceRequest.id} · {serviceRequestTypes[serviceRequest.type]}
                    </strong>
                    <p>
                      {serviceRequestStatuses[serviceRequest.status]} ·{" "}
                      {new Date(serviceRequest.created_at).toLocaleString("es-PE")}
                    </p>
                  </div>
                  {messageLink && (
                    <a
                      className="button button-secondary"
                      href={messageLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Avisar por WhatsApp
                    </a>
                  )}
                </div>
                <p>{serviceRequest.reason}</p>
                <label>
                  Estado de la solicitud
                  <select
                    value={draft.status}
                    disabled={terminal || requestBusyId === serviceRequest.id}
                    onChange={(event) =>
                      updateRequestDraft(serviceRequest, {
                        status: event.target.value as ServiceRequestDraft["status"],
                      })
                    }
                  >
                    <option value="en_revision">En revisión</option>
                    <option value="resuelta">Resuelta</option>
                    <option value="cerrada">Cerrada</option>
                  </select>
                </label>
                <label>
                  Resolución aplicada
                  <select
                    value={draft.resolution}
                    disabled={requestBusyId === serviceRequest.id}
                    onChange={(event) =>
                      updateRequestDraft(serviceRequest, {
                        resolution: event.target.value as ServiceRequestDraft["resolution"],
                      })
                    }
                  >
                    <option value="">Selecciona una resolución</option>
                    {Object.entries(serviceRequestResolutions).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <div className="project-service-request-amount">
                  <label>
                    Monto de reembolso/compensación (opcional)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.resolution_amount}
                      disabled={requestBusyId === serviceRequest.id}
                      onChange={(event) =>
                        updateRequestDraft(serviceRequest, {
                          resolution_amount: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    Moneda
                    <select
                      value={draft.resolution_currency}
                      disabled={requestBusyId === serviceRequest.id}
                      onChange={(event) =>
                        updateRequestDraft(serviceRequest, {
                          resolution_currency: event.target.value as
                            | "PEN"
                            | "USD"
                            | "",
                        })
                      }
                    >
                      <option value="">Sin monto</option>
                      <option value="PEN">PEN · S/</option>
                      <option value="USD">USD · $</option>
                    </select>
                  </label>
                </div>
                <label>
                  Respuesta para el cliente
                  <textarea
                    maxLength={4000}
                    value={draft.response_message}
                    disabled={requestBusyId === serviceRequest.id}
                    onChange={(event) =>
                      updateRequestDraft(serviceRequest, {
                        response_message: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Notas internas (no visibles al cliente)
                  <textarea
                    maxLength={5000}
                    value={draft.internal_notes}
                    disabled={requestBusyId === serviceRequest.id}
                    onChange={(event) =>
                      updateRequestDraft(serviceRequest, {
                        internal_notes: event.target.value,
                      })
                    }
                  />
                </label>
                {serviceRequest.resolution && (
                  <p>
                    Resolución registrada:{" "}
                    <b>
                      {serviceRequestResolutions[serviceRequest.resolution]}
                    </b>
                    {serviceRequest.resolution_amount !== null &&
                      serviceRequest.resolution_currency &&
                      ` · ${serviceRequest.resolution_currency} ${Number(serviceRequest.resolution_amount).toFixed(2)}`}
                  </p>
                )}
                {serviceRequest.response_message && (
                  <p>{serviceRequest.response_message}</p>
                )}
                <button
                  className="button"
                  type="button"
                  disabled={requestBusyId === serviceRequest.id}
                  onClick={() => void saveServiceRequest(serviceRequest)}
                >
                  {requestBusyId === serviceRequest.id
                    ? "Guardando..."
                    : terminal
                      ? "Actualizar respuesta"
                      : "Guardar y notificar"}
                </button>
              </article>
            )
          })
        )}
        {requestError && <p className="form-status error">{requestError}</p>}
        {requestNotice && <p className="form-status success">{requestNotice}</p>}
      </section>

      {error && <p className="form-status error">{error}</p>}
      {notice && <p className="form-status success">{notice}</p>}
    </section>
  )
}
