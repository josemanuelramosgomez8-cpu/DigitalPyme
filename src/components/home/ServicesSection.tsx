import { useMemo, useState } from "react"
import type { ApiService } from "../../lib/api"
import { useCart } from "../../context/CartContext"
import {
  fallbackServices,
  resolveServicePresentation,
  serviceSlug,
} from "../../constants/siteData"
import { serviceImage } from "../../utils/serviceCartStorage"
import Icon from "../common/Icon"

export interface ServicesSectionProps {
  onQuote: (service?: string, message?: string) => void
  onNavigate: (path: string) => void
  initialServices?: ApiService[]
}

export default function ServicesSection({
  onQuote,
  onNavigate,
  initialServices = fallbackServices,
}: ServicesSectionProps) {
  const { addToCart, isInCart, formatPrice } = useCart()

  const [search, setSearch] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("Todos")
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)

  const servicesList = useMemo(() => {
    const source = initialServices.length > 0 ? initialServices : fallbackServices
    return source.filter(
      (s) =>
        s.activo &&
        !s.nombre.toLowerCase().includes("prueba") &&
        !(s.slug ?? "").toLowerCase().includes("prueba"),
    )
  }, [initialServices])

  const categories = useMemo(() => {
    const set = new Set<string>(["Todos"])
    for (const service of servicesList) {
      const cat = service.category?.nombre ?? service.categoria
      if (cat) set.add(cat)
    }
    return Array.from(set)
  }, [servicesList])

  const filteredServices = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("es")
    return servicesList.filter((service) => {
      const cat = service.category?.nombre ?? service.categoria ?? ""
      const matchesCategory =
        selectedCategory === "Todos" ||
        cat.toLocaleLowerCase("es") === selectedCategory.toLocaleLowerCase("es")

      const matchesSearch =
        !q ||
        `${service.nombre} ${service.descripcion ?? ""} ${cat} ${(service.incluye ?? []).join(" ")}`
          .toLocaleLowerCase("es")
          .includes(q)

      return matchesCategory && matchesSearch
    })
  }, [servicesList, selectedCategory, search])

  const handleShare = async (service: ApiService) => {
    const slug = serviceSlug(service)
    const url = `${window.location.origin}/servicios/${slug}`
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url)
        setCopiedSlug(slug)
        window.setTimeout(() => setCopiedSlug(null), 2000)
      }
    } catch {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(
          `Hola, te comparto el servicio ${service.nombre} de DigitalPyme: ${url}`,
        )}`,
        "_blank",
      )
    }
  }

  const handleAddToCart = (service: ApiService) => {
    const resolved = resolveServicePresentation(service)
    if (!resolved.canContract) return
    addToCart(
      {
        id: service.id ?? resolved.slug,
        slug: resolved.slug,
        nombre: service.nombre,
        descripcion: resolved.primaryDeliverable,
        categoria: resolved.categoryLabel,
        precio_desde: resolved.effectivePricePen,
        duracion: resolved.deliveryLabel,
        imagen: serviceImage(service),
        quantity: 1,
      },
      1,
    )
  }

  const resolveOrientationService = (): string => {
    const match = servicesList.find(
      (s) =>
        (s.category?.nombre ?? s.categoria ?? "").toLocaleLowerCase("es") ===
        selectedCategory.toLocaleLowerCase("es"),
    )
    return match?.nombre ?? servicesList[0]?.nombre ?? "Páginas web"
  }

  return (
    <section
      className="pb-16 sm:pb-20 bg-[#F3F6FA]"
      id="servicios"
      aria-label="Catálogo de servicios y soluciones digitales"
    >
      {/* Puente e-commerce entre el Hero (#142B4A) y el Catálogo (#F3F6FA) */}
      <div className="bg-white border-b border-[#DCE4EE] mb-12 sm:mb-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {[
              {
                icon: "money" as const,
                title: "Precios transparentes",
                detail: "Cotización en Soles (PEN) y Dólares (USD)",
              },
              {
                icon: "check" as const,
                title: "Alcance productizado",
                detail: "Entregables y revisiones definidas desde el inicio",
              },
              {
                icon: "clock" as const,
                title: "Plazos claros",
                detail: "Implementación ágil entre 4 y 18 días hábiles",
              },
              {
                icon: "headset" as const,
                title: "Seguimiento en línea",
                detail: "Avances, archivos y comprobantes en tu portal",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 py-1"
              >
                <span className="w-8 h-8 rounded-lg bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E] flex items-center justify-center shrink-0 mt-0.5">
                  <Icon name={item.icon} size={16} />
                </span>
                <div className="min-w-0">
                  <strong className="block text-xs font-extrabold text-[#142B4A]">
                    {item.title}
                  </strong>
                  <span className="block text-[11px] text-[#526175] leading-snug">
                    {item.detail}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabecera de sección */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end pb-8 border-b border-[#DCE4EE] mb-8">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white rounded-full border border-[#DCE4EE]">
              <span
                className="w-2 h-2 rounded-full bg-[#0F9D8E]"
                aria-hidden="true"
              />
              <span className="text-xs font-bold tracking-wider uppercase text-[#0F9D8E]">
                Catálogo de Servicios
              </span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#142B4A] tracking-tight leading-[1.12]">
              Soluciones digitales para tu negocio.
            </h2>
          </div>

          <div className="lg:col-span-5 pb-1">
            <p className="text-sm sm:text-base text-[#253247] leading-relaxed border-l-3 border-[#0F9D8E] pl-4">
              Explora cada servicio, revisa sus entregables y añade las
              soluciones que necesitas al carrito para recibir una cotización
              formal personalizada.
            </p>
          </div>
        </div>

        {/* Barra única de búsqueda y filtros */}
        <div className="mb-10 bg-white border border-[#DCE4EE] rounded-2xl p-2.5 shadow-2xs flex flex-col md:flex-row items-center gap-3">
          <div className="flex items-center gap-2.5 flex-1 w-full px-3 py-1.5">
            <svg
              className="w-5 h-5 text-[#526175] shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" strokeWidth="2" />
              <path strokeWidth="2" d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="search"
              id="service-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar servicios (ej: tienda en línea, web, branding)..."
              className="w-full bg-transparent border-none p-0 text-[#142B4A] placeholder:text-[#526175]/75 focus:outline-none text-xs sm:text-sm"
              aria-label="Buscar servicios"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-[#526175] hover:text-[#142B4A] text-xs font-bold px-1.5 py-0.5 rounded cursor-pointer"
                title="Limpiar búsqueda"
              >
                ✕
              </button>
            )}
          </div>

          <div
            className="hidden md:block w-px h-8 bg-[#DCE4EE]"
            aria-hidden="true"
          />

          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto py-1 px-1">
            {categories.map((pill) => {
              const isActive = selectedCategory === pill
              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => setSelectedCategory(pill)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#142B4A] text-white"
                      : "bg-[#F3F6FA] border border-[#DCE4EE] text-[#253247] hover:border-[#0F9D8E] hover:text-[#142B4A]"
                  }`}
                  aria-pressed={isActive}
                >
                  {pill}
                </button>
              )
            })}
          </div>
        </div>

        {/* Grid estilo e-commerce */}
        {filteredServices.length === 0 ? (
          <div className="text-center py-14 bg-white rounded-2xl border border-[#DCE4EE] p-8">
            <h3 className="text-base font-bold text-[#142B4A] mb-1">
              No encontramos servicios con esos criterios
            </h3>
            <p className="text-xs text-[#253247] max-w-sm mx-auto mb-5">
              Prueba con otro término de búsqueda o selecciona otra categoría.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("")
                setSelectedCategory("Todos")
              }}
              className="px-4 py-2 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] hover:border-[#0F9D8E] text-[#142B4A] text-xs font-bold cursor-pointer"
            >
              Restablecer filtros
            </button>
          </div>
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            id="services-grid"
          >
            {filteredServices.map((service, index) => {
              const resolved = resolveServicePresentation(service)
              const inCart = isInCart(resolved.slug)
              const isCopied = copiedSlug === resolved.slug

              return (
                <article
                  key={resolved.slug}
                  className={`group relative flex flex-col justify-between bg-white rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
                    resolved.isFeatured
                      ? "border-[#0F9D8E] ring-1 ring-[#0F9D8E]/25"
                      : "border-[#DCE4EE]"
                  }`}
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden rounded-t-2xl bg-[#142B4A]">
                      <img
                        src={serviceImage(service)}
                        alt={service.nombre}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => {
                          ;(e.target as HTMLImageElement).src =
                            "/images/services/servicio-digital.jpg"
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#142B4A]/60 via-transparent to-black/10" />
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#142B4A]/90 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                          {resolved.categoryLabel}
                        </span>
                        {(service.etiqueta || resolved.isFeatured) && (
                          <span className="rounded-full bg-[#0F9D8E] px-2.5 py-1 text-[10px] font-extrabold text-white">
                            {service.etiqueta || "Destacado"}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F9D8E] bg-[#E6F7F5] border border-[#99E2D8] px-2.5 py-1 rounded-lg">
                            <Icon name="clock" size={13} />
                            <span>{resolved.deliveryLabel}</span>
                          </span>
                          <span
                            className={`inline-flex items-center text-[10px] font-extrabold px-2 py-1 rounded-lg border ${
                              resolved.preparationStatus === "pausado"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : resolved.preparationStatus === "en_preparacion"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-[#F3F6FA] text-[#142B4A] border-[#DCE4EE]"
                            }`}
                          >
                            {resolved.availabilityLabel}
                          </span>
                        </div>

                        <div className="relative flex items-center gap-1.5">
                          <span className="text-[11px] font-mono font-bold text-[#526175]">
                            #{String(index + 1).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleShare(service)}
                            aria-label={`Copiar enlace de ${service.nombre}`}
                            title="Copiar enlace"
                            className="text-[#526175] hover:text-[#142B4A] p-1 rounded-lg hover:bg-[#F3F6FA] cursor-pointer"
                          >
                            <Icon name="send" size={14} />
                          </button>
                          {isCopied && (
                            <span
                              className="absolute right-0 -top-7 bg-[#142B4A] text-white text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap"
                              role="status"
                            >
                              ¡Enlace copiado!
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="font-serif text-2xl font-normal text-[#142B4A] leading-snug mb-2">
                        <a
                          href={`/servicios/${resolved.slug}`}
                          onClick={(e) => {
                            e.preventDefault()
                            onNavigate(`/servicios/${resolved.slug}`)
                          }}
                          className="hover:text-[#0F9D8E] transition-colors"
                        >
                          {service.nombre}
                        </a>
                      </h3>

                      <p className="text-xs sm:text-sm text-[#253247] mb-3 leading-relaxed">
                        {service.descripcion}
                      </p>

                      <div className="mb-4 p-2.5 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] text-[11px] text-[#253247] space-y-1">
                        <p className="m-0">
                          <strong className="text-[#142B4A]">Entregable:</strong>{" "}
                          {resolved.primaryDeliverable}
                        </p>
                        <p className="m-0 text-[#526175]">
                          <strong className="text-[#142B4A]">Modalidad:</strong>{" "}
                          {resolved.deliveryMode}
                        </p>
                      </div>

                      {resolved.deliverables.length > 0 && (
                        <ul
                          className="space-y-2 border-t border-[#DCE4EE] pt-3.5"
                          aria-label="Entregables incluidos"
                        >
                          {resolved.deliverables.slice(0, 3).map((punto) => (
                            <li
                              key={punto}
                              className="flex items-start gap-2 text-xs text-[#253247]"
                            >
                              <span className="text-[#0F9D8E] font-black mt-0.5 shrink-0">
                                ✓
                              </span>
                              <span>{punto}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Pie de tarjeta e-commerce: Precio sincronizado + Ver detalles + Añadir / Cotizar */}
                  <div className="px-6 pt-4 pb-6 border-t border-[#DCE4EE] bg-[#F3F6FA]/50 rounded-b-2xl space-y-3.5 mt-auto">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#526175] uppercase tracking-wide">
                        {resolved.isApiPrice ? "Inversión:" : "Referencial:"}
                      </span>
                      <strong className="text-base font-extrabold text-[#142B4A] tabular-nums">
                        {formatPrice(resolved.effectivePricePen)}
                        {resolved.isMonthly && resolved.effectivePricePen
                          ? " / mes"
                          : ""}
                      </strong>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/servicios/${resolved.slug}`)}
                        className="py-2.5 px-3 rounded-xl border border-[#DCE4EE] bg-white hover:border-[#0F9D8E] text-[#142B4A] font-bold text-xs transition-colors cursor-pointer text-center"
                      >
                        Ver detalles
                      </button>

                      <button
                        type="button"
                        disabled={!resolved.canContract}
                        onClick={() => handleAddToCart(service)}
                        className={`py-2.5 px-3 rounded-xl font-extrabold text-xs transition-all flex items-center justify-center gap-1.5 ${
                          !resolved.canContract
                            ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                            : inCart
                              ? "bg-[#0F9D8E] text-white hover:bg-[#0c8578] cursor-pointer"
                              : "bg-[#F59E0B] text-[#142B4A] hover:bg-[#FBBF24] cursor-pointer"
                        }`}
                      >
                        <Icon name={inCart ? "check" : "cart"} size={15} />
                        <span>
                          {!resolved.canContract
                            ? "Pausado"
                            : inCart
                              ? "En carrito"
                              : "Añadir"}
                        </span>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!resolved.canContract}
                      onClick={() => onQuote(service.nombre)}
                      className="w-full py-1.5 text-center text-xs font-bold text-[#142B4A] hover:text-[#0F9D8E] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {resolved.canContract
                        ? "Cotizar directamente →"
                        : "Cupos temporalmente pausados"}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {/* Orientación contextual para clientes indecisos */}
        <div className="mt-10 p-5 sm:p-6 rounded-2xl bg-white border border-[#DCE4EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div className="space-y-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F9D8E]">
              ¿Necesitas ayuda para elegir?
            </span>
            <h3 className="text-lg font-bold text-[#142B4A] m-0">
              Te orientamos según el momento actual de tu negocio
            </h3>
            <p className="text-xs sm:text-sm text-[#253247] m-0">
              {selectedCategory !== "Todos"
                ? `Cuéntanos qué buscas en ${selectedCategory} y te recomendamos la combinación ideal.`
                : "Cuéntanos tu objetivo comercial y te ayudamos a definir qué solución necesitas."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("/precios")}
              className="px-4 py-2.5 rounded-xl border border-[#DCE4EE] hover:border-[#0F9D8E] bg-[#F3F6FA] text-[#142B4A] text-xs font-bold cursor-pointer"
            >
              Comparar planes y precios
            </button>
            <button
              type="button"
              onClick={() => {
                const target = resolveOrientationService()
                onQuote(
                  target,
                  selectedCategory !== "Todos"
                    ? `Orientación sobre ${selectedCategory}: quiero asesoría para elegir el alcance ideal para mi negocio.`
                    : "Orientación personalizada: necesito ayuda para elegir la solución digital ideal para mi negocio.",
                )
              }}
              className="dp-cta-btn text-xs"
            >
              Solicitar orientación
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
