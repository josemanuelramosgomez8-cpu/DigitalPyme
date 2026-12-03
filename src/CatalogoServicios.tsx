import { useMemo, useState } from "react"
import type { ApiService } from "./lib/api"
import { useCart } from "./context/CartContext"
import { resolveServicePresentation, serviceSlug } from "./constants/siteData"
import { serviceImage } from "./utils/serviceCartStorage"
import Icon from "./components/common/Icon"

export interface CatalogoServiciosProps {
  services: ApiService[]
  onQuote: (serviceNames: string[]) => void
  onNavigate: (path: string) => void
}

export default function CatalogoServicios({
  services,
  onQuote,
  onNavigate,
}: CatalogoServiciosProps) {
  const {
    addToCart,
    removeFromCart,
    isInCart,
    totalItems,
    openCart,
    formatPrice,
  } = useCart()

  const [search, setSearch] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")

  const activeServices = useMemo(
    () => services.filter((service) => service.activo),
    [services],
  )

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const service of activeServices) {
      const cat = service.category?.nombre ?? service.categoria
      if (cat) set.add(cat)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"))
  }, [activeServices])

  const query = search.trim().toLocaleLowerCase("es")

  const filteredServices = useMemo(() => {
    return activeServices.filter((service) => {
      const cat = service.category?.nombre ?? service.categoria ?? ""
      const matchesCategory = !selectedCategory || cat === selectedCategory
      const matchesSearch =
        !query ||
        `${service.nombre} ${service.descripcion ?? ""} ${cat}`
          .toLocaleLowerCase("es")
          .includes(query)
      return matchesCategory && matchesSearch
    })
  }, [activeServices, selectedCategory, query])

  const handleToggleCart = (service: ApiService) => {
    const resolved = resolveServicePresentation(service)
    if (!resolved.canContract && !isInCart(resolved.slug)) return
    const slug = resolved.slug
    if (isInCart(slug)) {
      removeFromCart(slug)
    } else {
      addToCart(
        {
          id: service.id ?? slug,
          slug,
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
  }

  return (
    <div className="catalogo-page py-8 sm:py-12 px-4 sm:px-6 max-w-7xl mx-auto">
      {/* Top Banner / Breadcrumbs */}
      <div className="mb-8">
        <nav
          className="flex items-center gap-2 text-xs font-semibold text-[#526175] mb-3"
          aria-label="Migas de pan"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault()
              onNavigate("/")
            }}
            className="hover:text-[#142B4A] transition-colors"
          >
            Inicio
          </a>
          <span>/</span>
          <span className="text-[#0F9D8E] font-bold" aria-current="page">
            Catálogo de Servicios
          </span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DCE4EE] pb-6">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E6F7F5] text-[#0F9D8E] text-xs font-extrabold uppercase tracking-wider border border-[#99E2D8]">
              <span className="w-2 h-2 rounded-full bg-[#0F9D8E]" />
              Soluciones Digitales Especializadas
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-normal text-[#142B4A] mt-2 font-serif tracking-tight">
              Catálogo de Servicios Tecnológicos
            </h1>
            <p className="text-sm sm:text-base text-[#253247] max-w-2xl mt-2 leading-relaxed">
              Selecciona las soluciones que tu empresa necesita. Agrega uno o
              más servicios a tu carrito para solicitar una propuesta formal
              consolidada.
            </p>
          </div>

          {/* Quick Cart CTA Status */}
          <div className="shrink-0 flex items-center gap-3 bg-white p-3 rounded-2xl border border-[#DCE4EE] shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-[#142B4A] text-[#2DD4BF] flex items-center justify-center font-bold">
              <Icon name="cart" size={20} />
            </div>
            <div>
              <p className="text-xs text-[#526175] font-medium">
                Servicios seleccionados
              </p>
              <p className="text-sm font-bold text-[#142B4A]">
                {totalItems} {totalItems === 1 ? "servicio" : "servicios"}
              </p>
            </div>
            <button
              type="button"
              onClick={openCart}
              className="dp-cta-btn ml-2 text-xs"
            >
              Ver Carrito
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="mb-8 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between bg-white p-4 rounded-2xl border border-[#DCE4EE] shadow-2xs">
        <div className="relative flex-1 min-w-[240px]">
          <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-[#526175]">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" strokeWidth="2" />
              <path strokeWidth="2" d="m21 21-4.35-4.35" />
            </svg>
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o descripción de servicio..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-[#DCE4EE] text-xs sm:text-sm text-[#142B4A] placeholder-[#526175] focus:outline-none focus:border-[#0F9D8E]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === ""
                ? "bg-[#142B4A] text-white"
                : "bg-[#F3F6FA] text-[#253247] border border-[#DCE4EE] hover:border-[#0F9D8E]"
            }`}
          >
            Todos ({activeServices.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#142B4A] text-white"
                  : "bg-[#F3F6FA] text-[#253247] border border-[#DCE4EE] hover:border-[#0F9D8E]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Services Grid */}
      {filteredServices.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-[#DCE4EE] px-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#F3F6FA] flex items-center justify-center text-[#526175] mb-4">
            <Icon name="file" size={28} />
          </div>
          <h2 className="text-lg font-bold text-[#142B4A] mb-1">
            No se encontraron servicios
          </h2>
          <p className="text-xs text-[#253247] max-w-sm mx-auto mb-6">
            Intenta con otros términos de búsqueda o selecciona otra categoría.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("")
              setSelectedCategory("")
            }}
            className="px-5 py-2 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] hover:border-[#0F9D8E] text-[#142B4A] text-xs font-bold cursor-pointer"
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((service) => {
            const resolved = resolveServicePresentation(service)
            const slug = resolved.slug
            const inCart = isInCart(slug)

            return (
              <article
                key={slug}
                className={`flex flex-col justify-between bg-white rounded-2xl border transition-all duration-200 overflow-hidden shadow-2xs hover:shadow-lg ${
                  inCart
                    ? "border-[#0F9D8E] ring-2 ring-[#0F9D8E]/20"
                    : "border-[#DCE4EE] hover:border-[#0F9D8E]/60"
                }`}
              >
                <div>
                  <div className="relative h-48 w-full overflow-hidden bg-[#142B4A]">
                    <img
                      src={serviceImage(service)}
                      alt={service.nombre}
                      loading="lazy"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        ;(e.target as HTMLImageElement).src =
                          "/images/services/servicio-digital.jpg"
                      }}
                    />
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#142B4A]/90 backdrop-blur-xs text-white text-[11px] font-bold">
                        {resolved.categoryLabel}
                      </span>
                      {(service.etiqueta || resolved.isFeatured) && (
                        <span className="px-2.5 py-1 rounded-full bg-[#0F9D8E] text-white text-[11px] font-extrabold">
                          {service.etiqueta || "Destacado"}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526175] mb-2 font-medium">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${
                          resolved.preparationStatus === "pausado"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : resolved.preparationStatus === "en_preparacion"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-[#F3F6FA] text-[#142B4A] border-[#DCE4EE]"
                        }`}
                      >
                        {resolved.availabilityLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#0F9D8E] font-semibold bg-[#E6F7F5] border border-[#99E2D8] px-2 py-0.5 rounded-md">
                        <Icon name="clock" size={13} />
                        {resolved.deliveryLabel}
                      </span>
                    </div>

                    <h2 className="text-xl font-normal text-[#142B4A] font-serif leading-snug">
                      <a
                        href={`/servicios/${slug}`}
                        onClick={(e) => {
                          e.preventDefault()
                          onNavigate(`/servicios/${slug}`)
                        }}
                        className="hover:text-[#0F9D8E] transition-colors"
                      >
                        {service.nombre}
                      </a>
                    </h2>

                    <p className="text-xs sm:text-sm text-[#253247] mt-2 line-clamp-3 leading-relaxed">
                      {service.descripcion ||
                        "Desarrollo e implementación especializada adaptada a los objetivos comerciales de tu empresa."}
                    </p>

                    <div className="mt-3 p-2.5 rounded-xl bg-[#F3F6FA] border border-[#DCE4EE] text-[11px] text-[#253247] space-y-1">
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
                      <ul className="mt-4 space-y-1.5 border-t border-[#DCE4EE] pt-3">
                        {resolved.deliverables.slice(0, 3).map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-center gap-2 text-xs text-[#253247]"
                          >
                            <span className="text-[#0F9D8E] font-bold shrink-0">✓</span>
                            <span className="truncate">{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Card Bottom / Price & E-commerce Actions */}
                <div className="p-5 sm:p-6 pt-3 border-t border-[#DCE4EE] mt-auto bg-[#F3F6FA]/60 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-[#526175]">
                      {resolved.isApiPrice ? "Inversión:" : "Inversión referencial:"}
                    </span>
                    <strong className="text-base font-extrabold text-[#142B4A] tabular-nums">
                      {formatPrice(resolved.effectivePricePen)}
                      {resolved.isMonthly && resolved.effectivePricePen ? " / mes" : ""}
                    </strong>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/servicios/${slug}`)}
                      className="py-2.5 px-3 rounded-xl border border-[#DCE4EE] hover:border-[#0F9D8E] bg-white text-[#142B4A] font-bold text-xs transition-colors cursor-pointer"
                    >
                      Ver detalles
                    </button>

                    <button
                      type="button"
                      disabled={!resolved.canContract && !inCart}
                      onClick={() => handleToggleCart(service)}
                      className={`py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors ${
                        !resolved.canContract && !inCart
                          ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                          : inCart
                            ? "bg-[#0F9D8E] hover:bg-rose-700 text-white cursor-pointer"
                            : "bg-[#F59E0B] hover:bg-[#FBBF24] text-[#142B4A] cursor-pointer"
                      }`}
                    >
                      <Icon name={inCart ? "check" : "cart"} size={15} />
                      <span>
                        {!resolved.canContract && !inCart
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
                    onClick={() => onQuote([service.nombre])}
                    className="w-full py-1.5 text-center text-xs font-bold text-[#142B4A] hover:text-[#0F9D8E] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {resolved.canContract
                      ? "Cotizar directamente →"
                      : "Sin cupos activos"}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Informative Guidance Banner */}
      <section className="mt-14 p-6 sm:p-8 rounded-2xl bg-[#142B4A] text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
        <div className="space-y-2 max-w-2xl text-center md:text-left">
          <span className="text-xs font-extrabold uppercase tracking-widest text-[#2DD4BF]">
            ¿Tienes dudas o necesitas asesoría técnica?
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-normal">
            Evaluamos tu proyecto sin costo
          </h2>
          <p className="text-xs sm:text-sm text-[#DCE4EE] leading-relaxed">
            Analizamos los requerimientos de tu PYME y te proponemos el plan de
            servicios digitales ideal para maximizar tus ventas.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              onQuote(
                filteredServices
                  .filter((s) => resolveServicePresentation(s).canContract)
                  .map((s) => s.nombre),
              )
            }
            className="dp-cta-btn px-6 py-3 text-xs uppercase tracking-wider"
          >
            Solicitar propuesta integral
          </button>
          <a
            href="/#contacto"
            onClick={(e) => {
              e.preventDefault()
              onNavigate("/#contacto")
            }}
            className="px-6 py-3 rounded-xl border border-white/30 hover:bg-white/10 text-white font-bold text-xs uppercase tracking-wider transition-colors text-center flex items-center justify-center"
          >
            Ir a contacto
          </a>
        </div>
      </section>
    </div>
  )
}
