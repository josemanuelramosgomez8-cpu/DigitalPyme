import { useEffect, useState, type FormEvent } from "react"

import {
  getAdminClients,
  getAdminProjects,
  getAdminServiceInventory,
  recordAdminServiceInventoryMovement,
  updateAdminServiceInventoryMinimum,
  type AdminManagedClient,
  type AdminProject,
  type AdminServiceInventory,
} from "./lib/api"

type Props = {
  token: string
}

type MovementDraft = {
  tipo: "entrada" | "salida"
  cantidad: string
  motivo: string
  client_id: string
  project_id: string
}

const emptyMovement = (): MovementDraft => ({
  tipo: "entrada",
  cantidad: "1",
  motivo: "",
  client_id: "",
  project_id: "",
})

const inventoryKey = (service: AdminServiceInventory) =>
  `${service.resource_type}:${service.resource_id}`

const statusLabels: Record<AdminServiceInventory["status"], string> = {
  sin_configurar: "Sin configurar",
  disponible: "Disponible",
  cupo_bajo: "Cupo bajo",
  agotado: "Sin cupo",
}

const statusClasses: Record<AdminServiceInventory["status"], string> = {
  sin_configurar: "pendiente",
  disponible: "pagado",
  cupo_bajo: "próximo",
  agotado: "pendiente",
}

function displayDate(value: string | null): string {
  if (!value) return "Fecha no disponible"
  return new Date(value).toLocaleString("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export default function AdminServiceStock({ token }: Props) {
  const [inventory, setInventory] = useState<AdminServiceInventory[]>([])
  const [clients, setClients] = useState<AdminManagedClient[]>([])
  const [projects, setProjects] = useState<AdminProject[]>([])
  const [minimumDrafts, setMinimumDrafts] = useState<Record<string, string>>({})
  const [movementDrafts, setMovementDrafts] = useState<
    Record<string, MovementDraft>
  >({})
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const refresh = async () => {
    const [loadedInventory, loadedClients, loadedProjects] = await Promise.all([
      getAdminServiceInventory(token),
      getAdminClients(token),
      getAdminProjects(token),
    ])
    setInventory(loadedInventory)
    setClients(loadedClients)
    setProjects(loadedProjects)
    setMinimumDrafts((drafts) => {
      const next = { ...drafts }
      for (const service of loadedInventory) {
        const key = inventoryKey(service)
        if (!(key in next)) {
          next[key] = String(service.minimum)
        }
      }
      return next
    })
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    Promise.all([
      getAdminServiceInventory(token),
      getAdminClients(token),
      getAdminProjects(token),
    ])
      .then(([loadedInventory, loadedClients, loadedProjects]) => {
        if (!active) return
        setInventory(loadedInventory)
        setClients(loadedClients)
        setProjects(loadedProjects)
        setMinimumDrafts((drafts) => {
          const next = { ...drafts }
          for (const service of loadedInventory) {
            const key = inventoryKey(service)
            if (!(key in next)) {
              next[key] = String(service.minimum)
            }
          }
          return next
        })
      })
      .catch((loadError: unknown) => {
        if (!active) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : "No se pudo cargar el control de cupos de servicios.",
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token])

  const runAction = async (
    action: () => Promise<unknown>,
    successMessage: string,
    afterSuccess?: () => void,
  ) => {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      await action()
      afterSuccess?.()
      setNotice(successMessage)
      await refresh()
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "No se pudo guardar el movimiento de cupos.",
      )
    } finally {
      setBusy(false)
    }
  }

  const saveMinimum = (event: FormEvent, service: AdminServiceInventory) => {
    event.preventDefault()
    const key = inventoryKey(service)
    const minimum = Number(minimumDrafts[key] ?? service.minimum)
    void runAction(
      () =>
        updateAdminServiceInventoryMinimum(
          token,
          service.resource_type,
          service.resource_id,
          minimum,
        ),
      "Umbral mínimo actualizado.",
    )
  }

  const saveMovement = (
    event: FormEvent,
    service: AdminServiceInventory,
    draft: MovementDraft,
  ) => {
    event.preventDefault()
    const key = inventoryKey(service)
    const payload = {
      tipo: draft.tipo,
      cantidad: Number(draft.cantidad),
      motivo: draft.motivo.trim(),
      ...(draft.project_id
        ? { project_id: Number(draft.project_id) }
        : draft.client_id
          ? { client_id: Number(draft.client_id) }
          : {}),
    }
    void runAction(
      () =>
        recordAdminServiceInventoryMovement(
          token,
          service.resource_type,
          service.resource_id,
          payload,
        ),
      "Movimiento de cupos registrado.",
      () =>
        setMovementDrafts((drafts) => ({
          ...drafts,
          [key]: emptyMovement(),
        })),
    )
  }

  const categories = [...new Set(inventory.map((service) => service.category))]
    .filter((category): category is string => Boolean(category))
    .sort((first, second) => first.localeCompare(second, "es"))
  const lowCount = inventory.filter(
    (service) => service.status === "cupo_bajo",
  ).length
  const exhaustedCount = inventory.filter(
    (service) => service.status === "agotado",
  ).length
  const configuredCount = inventory.filter((service) => service.configured).length
  const filteredInventory = inventory.filter((service) => {
    const matchesQuery = service.name
      .toLocaleLowerCase("es")
      .includes(query.trim().toLocaleLowerCase("es"))
    return (
      matchesQuery &&
      (!statusFilter || service.status === statusFilter) &&
      (!categoryFilter || service.category === categoryFilter)
    )
  })

  if (loading) return <p>Cargando disponibilidad de servicios...</p>

  return (
    <div className="service-stock-admin">
      <section className="portal-panel">
        <div className="panel-head">
          <div>
            <h2>Control de cupos y recursos de servicios</h2>
            <p>
              Registra bloques de atención, licencias o entregables disponibles.
              No representa stock de mercancía ni cambia los precios del catálogo.
            </p>
          </div>
        </div>
        {error && (
          <p className="form-status error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="form-status" role="status">
            {notice}
          </p>
        )}
        <div className="summary-grid">
          <article className="summary-card">
            <span className="card-label">Servicios configurados</span>
            <strong>{configuredCount}</strong>
            <p>Con umbral o movimientos registrados</p>
          </article>
          <article className="summary-card">
            <span className="card-label">Cupo bajo</span>
            <strong>{lowCount}</strong>
            <p>En el umbral mínimo o por debajo</p>
          </article>
          <article className="summary-card">
            <span className="card-label">Sin cupo</span>
            <strong>{exhaustedCount}</strong>
            <p>Sin unidades disponibles para asignar</p>
          </article>
        </div>
        <div className="quote-fields">
          <label>
            Buscar servicio
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ej. Tiendas en línea"
            />
          </label>
          <label>
            Categoría
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">Todas las categorías</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <label>
            Disponibilidad
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos los estados</option>
              <option value="sin_configurar">Sin configurar</option>
              <option value="disponible">Disponible</option>
              <option value="cupo_bajo">Cupo bajo</option>
              <option value="agotado">Sin cupo</option>
            </select>
          </label>
        </div>
      </section>

      {filteredInventory.map((service) => {
        const key = inventoryKey(service)
        const draft = movementDrafts[key] ?? emptyMovement()
        return (
          <section className="portal-panel" key={key}>
            <div className="panel-head">
              <div>
                <h2>{service.name}</h2>
                <p>
                  {service.category ?? "Sin categoría"}
                  {!service.active && " · Inactivo"}
                </p>
              </div>
              <i className={statusClasses[service.status]}>
                {statusLabels[service.status]}
              </i>
            </div>
            <div className="service-stock-summary">
              <div>
                <span>Cupos/unidades disponibles</span>
                <strong>{service.available}</strong>
              </div>
              <div>
                <span>Umbral mínimo</span>
                <strong>{service.minimum}</strong>
              </div>
              {service.alert && (
                <p className="form-status error" role="status">
                  {service.available === 0
                    ? "Alerta: no hay cupos disponibles."
                    : "Alerta: disponibilidad en el umbral mínimo o por debajo."}
                </p>
              )}
              {!service.configured && (
                <p className="form-status">
                  Configura el umbral y registra una entrada inicial para
                  activar el seguimiento.
                </p>
              )}
            </div>

            <form
              className="quote-fields service-stock-minimum"
              onSubmit={(event) => saveMinimum(event, service)}
            >
              <label>
                Umbral mínimo de alerta
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  required
                  value={minimumDrafts[key] ?? service.minimum}
                  onChange={(event) =>
                    setMinimumDrafts({
                      ...minimumDrafts,
                      [key]: event.target.value,
                    })
                  }
                />
              </label>
              <button className="button button-secondary" type="submit" disabled={busy}>
                Guardar umbral
              </button>
            </form>

            <form
              className="quote-fields"
              onSubmit={(event) => saveMovement(event, service, draft)}
            >
              <label>
                Tipo de movimiento
                <select
                  value={draft.tipo}
                  onChange={(event) =>
                    setMovementDrafts({
                      ...movementDrafts,
                      [key]: {
                        ...draft,
                        tipo: event.target.value as MovementDraft["tipo"],
                      },
                    })
                  }
                >
                  <option value="entrada">Entrada: reposición o liberación</option>
                  <option value="salida">Salida: asignación o reserva</option>
                </select>
              </label>
              <label>
                Cantidad de cupos/unidades
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  required
                  value={draft.cantidad}
                  onChange={(event) =>
                    setMovementDrafts({
                      ...movementDrafts,
                      [key]: {
                        ...draft,
                        cantidad: event.target.value,
                      },
                    })
                  }
                />
              </label>
              <label>
                Proyecto (opcional)
                <select
                  value={draft.project_id}
                  onChange={(event) =>
                    setMovementDrafts({
                      ...movementDrafts,
                      [key]: {
                        ...draft,
                        project_id: event.target.value,
                        client_id: "",
                      },
                    })
                  }
                >
                  <option value="">Sin proyecto vinculado</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.nombre} · {project.client.nombre}
                    </option>
                  ))}
                </select>
              </label>
              {!draft.project_id && (
                <label>
                  Cliente (opcional)
                  <select
                    value={draft.client_id}
                    onChange={(event) =>
                      setMovementDrafts({
                        ...movementDrafts,
                        [key]: {
                          ...draft,
                          client_id: event.target.value,
                        },
                      })
                    }
                  >
                    <option value="">Sin cliente vinculado</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.nombre}
                        {client.empresa ? ` · ${client.empresa}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Motivo
                <input
                  maxLength={255}
                  required
                  value={draft.motivo}
                  onChange={(event) =>
                    setMovementDrafts({
                      ...movementDrafts,
                      [key]: {
                        ...draft,
                        motivo: event.target.value,
                      },
                    })
                  }
                  placeholder="Ej. Asignación de bloque de implementación"
                />
              </label>
              <button className="button" type="submit" disabled={busy}>
                {busy ? "Guardando..." : "Registrar movimiento"}
              </button>
            </form>

            <div className="service-stock-movements">
              <h3>Movimientos recientes</h3>
              {service.movements.map((movement) => (
                <div className="payment-row" key={movement.id}>
                  <span>{movement.tipo === "entrada" ? "+" : "−"}</span>
                  <p>
                    <b>{movement.motivo}</b>
                    {movement.project?.nombre ??
                      movement.client?.nombre ??
                      "Sin asignación a cliente/proyecto"}
                    {" · "}
                    {displayDate(movement.created_at)}
                    {movement.created_by && ` · ${movement.created_by}`}
                  </p>
                  <strong>
                    {movement.tipo === "entrada" ? "+" : "−"}
                    {movement.cantidad}
                  </strong>
                </div>
              ))}
              {service.movements.length === 0 && (
                <p>Aún no hay movimientos de disponibilidad.</p>
              )}
            </div>
          </section>
        )
      })}
      {filteredInventory.length === 0 && (
        <section className="portal-panel">
          <p>No hay servicios que coincidan con los filtros seleccionados.</p>
        </section>
      )}
    </div>
  )
}
