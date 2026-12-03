import { useEffect, useMemo, useState } from "react"
import {
  getCoverage,
  getServiceBySlug,
  type ApiPortfolioProject,
  type ApiService,
  type CoverageResult,
} from "../../lib/api"
import {
  additionalDigitalServices,
  defaultServiceProposalGuidance,
  formatCurrency,
  resolveServicePresentation,
  serviceProposalGuidance,
} from "../../constants/siteData"
import { applyPageMetadata } from "../../utils/siteSettings"
import { useCart } from "../../context/CartContext"
import Icon from "../common/Icon"

export function StoreCoverage() {
  const [location, setLocation] = useState("")
  const [coverage, setCoverage] = useState<CoverageResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const checkCoverage = async () => {
    setLoading(true)
    setError("")
    try {
      setCoverage(await getCoverage(location, "Tiendas en línea"))
    } catch (coverageError) {
      setError(
        coverageError instanceof Error
          ? coverageError.message
          : "No se pudo consultar la cobertura.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="store-coverage">
      <label>
        <span>Ubicación de referencia para la tienda en línea</span>
        <input
          maxLength={120}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="Distrito o ciudad"
        />
      </label>
      <button
        className="button button-secondary"
        type="button"
        disabled={loading}
        onClick={() => void checkCoverage()}
      >
        {loading ? "Consultando..." : "Consultar cobertura"}
      </button>
      <small>
        La cobertura y tarifa corresponden a las opciones de envío que se
        configurarían en tu tienda; no son un cobro de este servicio digital.
      </small>
      {coverage?.envio &&
        (coverage.envio.ubicacion_requerida ? (
          <p>
            {coverage.envio.zonas?.length
              ? `Zonas configuradas: ${coverage.envio.zonas.map((zone) => zone.location).join(", ")}`
              : "Aún no hay zonas de envío configuradas."}
          </p>
        ) : coverage.envio.cubierto ? (
          <p>
            {coverage.envio.ubicacion}: S/{" "}
            {formatCurrency(coverage.envio.costo ?? 0)}
            {coverage.envio.plazo_dias
              ? ` · ${coverage.envio.plazo_dias} días`
              : ""}
          </p>
        ) : (
          <p>{coverage.envio.mensaje}</p>
        ))}
      {error && <p className="form-status error">{error}</p>}
    </div>
  )
}

export default function ServiceDetail({
  slug,
  service,
  projects,
  onQuote,
  onNavigate,
}: {
  slug: string
  service: ApiService | undefined
  projects: ApiPortfolioProject[]
  onQuote: (name: string, message?: string) => void
  onNavigate: (path: string) => void
}) {
  const { addToCart, isInCart, formatPrice, formatAmount, currency } = useCart()
  const [detail, setDetail] = useState<
    | (ApiService & {
        proyectos_relacionados?: ApiPortfolioProject[]
      })
    | null
  >(service ?? null)
  const [selectedModules, setSelectedModules] = useState<string[]>([])

  useEffect(() => {
    let active = true
    setDetail(service ?? null)
    void getServiceBySlug(slug).then((result) => {
      if (!active || !result) return
      setDetail(result)
    })
    return () => {
      active = false
    }
  }, [slug, service])

  useEffect(() => {
    if (!detail) {
      applyPageMetadata({
        title: "Servicio no encontrado | DigitalPyme",
        description: "El servicio solicitado no está disponible.",
        canonicalPath: `/servicios/${slug}`,
        robots: "noindex, follow",
      })
      return
    }

    const title = `${detail.nombre} | DigitalPyme`
    const description =
      detail.descripcion_larga ||
      detail.descripcion ||
      `Conoce el servicio de ${detail.nombre} de DigitalPyme.`

    applyPageMetadata({
      title,
      description,
      canonicalPath: `/servicios/${slug}`,
      structuredData: {
        "@context": "https://schema.org",
        "@type": "Service",
        name: detail.nombre,
        description,
        provider: {
          "@type": "Organization",
          "@id": "https://digitalpyme.pe/#organization",
          name: "DigitalPyme",
          url: "https://digitalpyme.pe/",
        },
        areaServed: { "@type": "Country", name: "Peru" },
        url: `${window.location.origin}/servicios/${slug}`,
        ...(detail.category?.nombre || detail.categoria
          ? { serviceType: detail.category?.nombre || detail.categoria }
          : {}),
      },
    })
  }, [detail, slug])

  const selectedModuleObjects = useMemo(
    () =>
      additionalDigitalServices.filter((item) =>
        selectedModules.includes(item.title),
      ),
    [selectedModules],
  )

  const modulesTotalPen = useMemo(
    () =>
      selectedModuleObjects.reduce((sum, item) => {
        return sum + (item.pricePen && item.pricePen > 0 ? item.pricePen : 0)
      }, 0),
    [selectedModuleObjects],
  )

  const hasCustomModule = useMemo(
    () => selectedModuleObjects.some((item) => item.pricePen === null),
    [selectedModuleObjects],
  )

  if (!detail) {
    return (
      <main className="service-detail container">
        <p>Servicio no encontrado.</p>
        <a
          className="dp-cta-btn"
          href="/"
          onClick={(e) => {
            e.preventDefault()
            onNavigate("/")
          }}
        >
          Volver al inicio
        </a>
      </main>
    )
  }

  const resolved = resolveServicePresentation(detail)
  const resolvedSlug = resolved.slug
  const inCart = isInCart(resolvedSlug)
  const basePricePen = resolved.effectivePricePen
  const totalEstimatedPen = (basePricePen ?? 0) + modulesTotalPen

  const relatedProjects = detail.proyectos_relacionados?.length
    ? detail.proyectos_relacionados
    : projects.filter((project) => project.related_service_id === detail.id)
  const proposalGuidance =
    serviceProposalGuidance[resolvedSlug] ?? defaultServiceProposalGuidance

  const toggleModule = (title: string) => {
    setSelectedModules((current) =>
      current.includes(title)
        ? current.filter((item) => item !== title)
        : [...current, title],
    )
  }

  const handleQuoteWithModules = () => {
    if (selectedModuleObjects.length === 0) {
      onQuote(detail.nombre)
      return
    }
    const modulesList = selectedModuleObjects
      .map((item) => `${item.title} (${item.price})`)
      .join(", ")
    const totalSummary =
      totalEstimatedPen > 0
        ? ` Estimado referencial (${currency}): ${formatAmount(totalEstimatedPen)}${
            hasCustomModule ? " + módulos a medida" : ""
          }.`
        : ""
    onQuote(
      detail.nombre,
      `Servicio base: ${detail.nombre}. Módulos complementarios seleccionados: ${modulesList}.${totalSummary}`,
    )
  }

  const handleOrientationForService = () => {
    const modulesList = selectedModuleObjects
      .map((item) => `${item.title} (${item.price})`)
      .join(", ")
    onQuote(
      detail.nombre,
      `Orientación sobre ${detail.nombre}: quiero validar si este servicio${
        modulesList ? ` junto con ${modulesList}` : ""
      } se adapta a las necesidades de mi negocio.`,
    )
  }

  return (
    <main className="service-detail container">
      <nav className="breadcrumbs" aria-label="Migas de pan">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault()
            onNavigate("/")
          }}
        >
          Inicio
        </a>
        <span>›</span>
        <a
          href="/#servicios"
          onClick={(event) => {
            event.preventDefault()
            onNavigate("/#servicios")
          }}
        >
          Servicios
        </a>
        <span>›</span>
        <span aria-current="page">{detail.nombre}</span>
      </nav>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="kicker">
          {resolved.categoryLabel}
          {detail.subcategory ? ` · ${detail.subcategory.nombre}` : ""}
        </span>
        {detail.etiqueta && (
          <span className="px-2.5 py-0.5 rounded-full bg-[#0F9D8E] text-white text-[11px] font-bold">
            {detail.etiqueta}
          </span>
        )}
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
            resolved.preparationStatus === "pausado"
              ? "bg-rose-50 text-rose-700 border-rose-200"
              : resolved.preparationStatus === "en_preparacion"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : "bg-[#E6F7F5] text-[#0F9D8E] border-[#99E2D8]"
          }`}
        >
          {resolved.availabilityLabel}
        </span>
      </div>

      <h1>{detail.nombre}</h1>
      <p className="service-detail-lead">
        {detail.descripcion_larga || detail.descripcion}
      </p>

      {/* Ficha productizada: Entregable principal + Plazo + Modalidad */}
      <div className="my-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-xl bg-white border border-[#DCE4EE]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F9D8E] block mb-1">
            Entregable principal
          </span>
          <strong className="text-[#142B4A] font-bold leading-snug block">
            {resolved.primaryDeliverable}
          </strong>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-[#DCE4EE]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F9D8E] block mb-1">
            Plazo estimado
          </span>
          <strong className="text-[#142B4A] font-bold block">
            {resolved.deliveryLabel}
          </strong>
          <small className="text-[#526175] block mt-0.5">
            {resolved.availabilityDetail}
          </small>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-[#DCE4EE]">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F9D8E] block mb-1">
            Modalidad de entrega
          </span>
          <strong className="text-[#142B4A] font-bold block">
            {resolved.deliveryMode}
          </strong>
          <small className="text-[#526175] block mt-0.5">
            Cierre: cotización formal e hitos en Portal cliente
          </small>
        </div>
      </div>

      {/* Panel resumen e-commerce con arquitectura Base + Módulos + Cierre */}
      <div className="my-6 p-5 rounded-2xl bg-white border border-[#DCE4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0F9D8E]">
            {resolved.isApiPrice
              ? `Inversión base (${currency})`
              : `Inversión base referencial (${currency})`}
          </span>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <strong className="text-2xl font-extrabold text-[#142B4A] tabular-nums">
              {totalEstimatedPen > 0
                ? `${formatAmount(totalEstimatedPen)}${
                    resolved.isMonthly ? " / mes" : ""
                  }`
                : formatPrice(basePricePen)}
            </strong>
            <span className="text-xs font-semibold text-[#526175]">
              · {resolved.deliveryLabel}
            </span>
            {selectedModuleObjects.length > 0 && (
              <span className="text-xs font-semibold text-[#0F9D8E]">
                (Base + {selectedModuleObjects.length}{" "}
                {selectedModuleObjects.length === 1 ? "módulo" : "módulos"})
              </span>
            )}
          </div>
          {!resolved.canContract ? (
            <p className="text-[11px] font-semibold text-rose-700 mb-0">
              Este servicio se encuentra temporalmente pausado y no admite contratación por ahora.
            </p>
          ) : hasCustomModule ? (
            <p className="text-[11px] text-[#526175] mb-0">
              Incluye módulos complementarios con cotización a medida según alcance.
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!resolved.canContract && !inCart}
            onClick={() =>
              addToCart(
                {
                  ...detail,
                  precio_desde: basePricePen,
                  duracion: resolved.deliveryLabel,
                },
                1,
              )
            }
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
              !resolved.canContract && !inCart
                ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                : inCart
                  ? "bg-[#E6F7F5] border-[#0F9D8E] text-[#0F9D8E] cursor-pointer"
                  : "bg-white border-[#DCE4EE] text-[#142B4A] hover:border-[#0F9D8E] cursor-pointer"
            }`}
          >
            <Icon name={inCart ? "check" : "cart"} size={16} />
            <span>
              {!resolved.canContract && !inCart
                ? "Pausado"
                : inCart
                  ? "En tu carrito"
                  : "Añadir al carrito"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleOrientationForService}
            className="px-4 py-2.5 rounded-xl border border-[#DCE4EE] hover:border-[#0F9D8E] bg-[#F3F6FA] text-[#142B4A] text-xs font-bold transition-colors cursor-pointer"
          >
            Solicitar orientación
          </button>

          <button
            className="dp-cta-btn disabled:opacity-50 disabled:cursor-not-allowed"
            type="button"
            disabled={!resolved.canContract}
            onClick={handleQuoteWithModules}
          >
            {resolved.canContract
              ? selectedModuleObjects.length > 0
                ? "Cotizar con módulos"
                : "Cotizar servicio"
              : "Servicio pausado"}
          </button>
        </div>
      </div>

      {resolved.deliverables.length > 0 && (
        <section>
          <h2>Qué incluye</h2>
          <ul className="service-includes">
            {resolved.deliverables.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Módulos complementarios seleccionables */}
      <section className="my-8 p-6 rounded-2xl bg-white border border-[#DCE4EE]">
        <div className="mb-4">
          <span className="kicker">Personaliza tu alcance</span>
          <h2 className="mt-1 mb-1">Módulos complementarios opcionales</h2>
          <p className="text-xs sm:text-sm text-[#253247] mb-0">
            Marca los módulos que deseas incluir en tu solicitud. Se reflejan en
            tu estimado referencial y en el resumen del cotizador.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {additionalDigitalServices.map((mod) => {
            const checked = selectedModules.includes(mod.title)
            const displayModPrice =
              mod.pricePen != null && mod.pricePen > 0
                ? formatAmount(mod.pricePen)
                : mod.price

            return (
              <label
                key={mod.id}
                className={`p-4 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                  checked
                    ? "bg-[#E6F7F5]/60 border-[#0F9D8E] ring-1 ring-[#0F9D8E]/30"
                    : "bg-[#F3F6FA]/50 border-[#DCE4EE] hover:border-[#0F9D8E]/60"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleModule(mod.title)}
                  className="mt-1 w-4 h-4 accent-[#0F9D8E]"
                />
                <span className="flex-1 min-w-0">
                  <strong className="block text-sm font-bold text-[#142B4A]">
                    {mod.title}
                  </strong>
                  <small className="block text-xs text-[#253247] mt-0.5 leading-relaxed">
                    {mod.description}
                  </small>
                </span>
                <span className="text-xs font-extrabold text-[#0F9D8E] shrink-0">
                  {displayModPrice}
                </span>
              </label>
            )
          })}
        </div>
      </section>

      <section className="service-detail-guidance">
        <h2>Más información del servicio</h2>
        <p>{proposalGuidance.description}</p>
        <div className="service-guidance-grid">
          <article>
            <h3>Para preparar tu propuesta</h3>
            <ul>
              {proposalGuidance.details.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
          <article>
            <h3>Cómo avanzamos</h3>
            <ol>
              <li>Conversamos sobre tu negocio y lo que necesitas.</li>
              <li>
                Definimos el alcance, los entregables y el precio en una
                propuesta.
              </li>
              <li>
                Con tu aprobación, coordinamos el inicio y las revisiones del
                proyecto.
              </li>
            </ol>
          </article>
        </div>
      </section>

      {/tienda|e-commerce|ecommerce/i.test(detail.nombre) && (
        <section className="store-detail-coverage">
          <h2>Envío y cobertura</h2>
          <StoreCoverage />
        </section>
      )}

      {relatedProjects.length > 0 && (
        <section>
          <h2>Proyectos relacionados</h2>
          <div className="related-projects">
            {relatedProjects.map((project) => (
              <a
                href="/#proyectos"
                key={project.id ?? project.nombre}
                onClick={(event) => {
                  event.preventDefault()
                  onNavigate("/#proyectos")
                }}
              >
                <img
                  src={project.imagen}
                  alt={
                    project.imagen_alt ||
                    `Proyecto digital para ${project.nombre}`
                  }
                  loading="lazy"
                  decoding="async"
                />
                <span>
                  <b>{project.nombre}</b>
                  {project.resultado}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
