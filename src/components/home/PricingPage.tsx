import { useEffect, useMemo, useState } from "react"
import { applyPageMetadata } from "../../utils/siteSettings"
import {
  additionalDigitalServices,
  fallbackServices,
  pricingCategories,
  serviceSlug,
  type PricingPlan,
} from "../../constants/siteData"
import type { ApiService } from "../../lib/api"
import { useCart } from "../../context/CartContext"
import { serviceImage } from "../../utils/serviceCartStorage"
import Icon from "../common/Icon"

const ORIENTATION_GOALS = [
  {
    id: "store",
    label: "Vender productos en línea",
    service: "Tiendas en línea",
    hint: "Catálogo, carrito y cobros con Yape, Plin o tarjetas.",
  },
  {
    id: "website",
    label: "Presentar mi empresa",
    service: "Páginas web",
    hint: "Sitio corporativo profesional con WhatsApp y SEO.",
  },
  {
    id: "landing",
    label: "Captar clientes con campaña",
    service: "Páginas web",
    hint: "Landing page rápida enfocada en Google o Meta Ads.",
  },
  {
    id: "branding",
    label: "Definir o renovar mi marca",
    service: "Branding",
    hint: "Logotipo vectorial, paleta e identidad visual.",
  },
] as const

function planCartSlug(
  baseService: ApiService | undefined,
  categoryTitle: string,
  planName: string,
): string {
  const baseSlug = baseService
    ? serviceSlug(baseService)
    : categoryTitle
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
  const catTag = categoryTitle.toLowerCase().includes("landing")
    ? "landing"
    : categoryTitle.toLowerCase().includes("tienda")
      ? "tienda"
      : "web"
  return `${baseSlug}--${catTag}-${planName.toLowerCase()}`
}

export default function PricingPage({
  onQuote,
  services = fallbackServices,
}: {
  onQuote: (service?: string, message?: string) => void
  services?: ApiService[]
}) {
  const { formatAmount, currency, addToCart, isInCart } = useCart()
  const [selectedPlanKey, setSelectedPlanKey] = useState<string | null>(null)
  const [selectedAddons, setSelectedAddons] = useState<string[]>([])
  const [orientationGoalId, setOrientationGoalId] = useState<
    (typeof ORIENTATION_GOALS)[number]["id"]
  >("website")

  useEffect(() => {
    applyPageMetadata({
      title: "Precios y planes | DigitalPyme",
      description:
        "Conoce los planes de páginas web, landing pages, tiendas virtuales y servicios digitales de DigitalPyme.",
      canonicalPath: "/precios",
    })
  }, [])

  const selectedPlanInfo = useMemo(() => {
    if (!selectedPlanKey) return null
    for (const category of pricingCategories) {
      for (const plan of category.plans) {
        const key = `${category.title}::${plan.name}`
        if (key === selectedPlanKey) {
          return { category, plan }
        }
      }
    }
    return null
  }, [selectedPlanKey])

  const selectedAddonObjects = useMemo(
    () =>
      additionalDigitalServices.filter((item) =>
        selectedAddons.includes(item.title),
      ),
    [selectedAddons],
  )

  const addonsTotalPen = useMemo(
    () =>
      selectedAddonObjects.reduce((sum, item) => {
        return sum + (item.pricePen && item.pricePen > 0 ? item.pricePen : 0)
      }, 0),
    [selectedAddonObjects],
  )

  const hasCustomPricedAddons = useMemo(
    () => selectedAddonObjects.some((item) => item.pricePen === null),
    [selectedAddonObjects],
  )

  const estimatedTotalPen =
    (selectedPlanInfo?.plan.price ?? 0) + addonsTotalPen

  const toggleAddon = (title: string) => {
    setSelectedAddons((current) =>
      current.includes(title)
        ? current.filter((item) => item !== title)
        : [...current, title],
    )
  }

  const buildAddonSummaryText = () => {
    if (selectedAddonObjects.length === 0) return ""
    return `Módulos complementarios seleccionados: ${selectedAddonObjects
      .map((item) => `${item.title} (${item.price})`)
      .join(", ")}.`
  }

  const findCanonicalService = (serviceName: string): ApiService => {
    return (
      services.find((s) => s.nombre === serviceName) ??
      fallbackServices.find((s) => s.nombre === serviceName) ??
      fallbackServices[0]
    )
  }

  const handleAddPlanToCart = (
    categoryTitle: string,
    serviceName: string,
    plan: PricingPlan,
  ) => {
    const matched = findCanonicalService(serviceName)
    const slug = planCartSlug(matched, categoryTitle, plan.name)
    addToCart(
      {
        id: slug,
        slug,
        nombre: matched.nombre,
        descripcion: `${categoryTitle} · ${plan.pages}, ${plan.sections}.`,
        categoria: `${categoryTitle} · Plan ${plan.name}`,
        precio_desde: plan.price,
        duracion: plan.delivery,
        imagen: serviceImage(matched),
        planName: plan.name,
        quantity: 1,
      },
      1,
    )
  }

  const handleQuotePlan = (
    categoryTitle: string,
    serviceName: string,
    plan: PricingPlan,
  ) => {
    const addonNote = buildAddonSummaryText()
    const totalNote =
      selectedAddonObjects.length > 0
        ? ` Total referencial estimado (${currency}): ${formatAmount(
            plan.price + addonsTotalPen,
          )}${hasCustomPricedAddons ? " + módulos a cotizar" : ""}.`
        : ""
    onQuote(
      serviceName,
      `Quiero cotizar el plan ${plan.name} de ${categoryTitle} (${formatAmount(plan.price)}).${addonNote ? ` ${addonNote}` : ""}${totalNote}`,
    )
  }

  const handleQuoteSelection = () => {
    if (selectedPlanInfo) {
      handleQuotePlan(
        selectedPlanInfo.category.title,
        selectedPlanInfo.category.service,
        selectedPlanInfo.plan,
      )
      return
    }
    const primaryValidService =
      selectedAddonObjects[0]?.service ?? "Páginas web"
    const addonNote = buildAddonSummaryText()
    onQuote(
      primaryValidService,
      `${addonNote || "Quiero cotizar una solución digital."}${
        addonsTotalPen > 0
          ? ` Estimado referencial en módulos (${currency}): ${formatAmount(addonsTotalPen)}${
              hasCustomPricedAddons ? " + módulos a medida" : ""
            }.`
          : ""
      }`,
    )
  }

  const handleContextualOrientation = () => {
    const addonNote = buildAddonSummaryText()
    if (selectedPlanInfo) {
      onQuote(
        selectedPlanInfo.category.service,
        `Orientación sobre plan ${selectedPlanInfo.plan.name} (${selectedPlanInfo.category.title}, ${formatAmount(selectedPlanInfo.plan.price)}).${addonNote ? ` ${addonNote}` : ""} Quisiera confirmar si este alcance es el adecuado para mi negocio.`,
      )
      return
    }

    const goal =
      ORIENTATION_GOALS.find((g) => g.id === orientationGoalId) ??
      ORIENTATION_GOALS[0]
    onQuote(
      goal.service,
      `Orientación personalizada — Objetivo: ${goal.label} (${goal.id === "landing" ? "Landing page" : goal.service}).${addonNote ? ` ${addonNote}` : ""} Busco recomendación de plan y alcance ideal.`,
    )
  }

  return (
    <main className="pricing-page bg-[#F3F6FA]">
      <section className="pricing-hero">
        <div className="container">
          <span className="kicker kicker-light">
            Precios claros · Moneda {currency}
          </span>
          <h1>Planes y precios para hacer crecer tu negocio.</h1>
          <p>
            Añade un plan directamente al carrito o combínalo con módulos
            complementarios en dos pasos. El alcance final se confirma en una
            propuesta antes de iniciar.
          </p>
        </div>
      </section>

      <div className="container pricing-content">
        {/* Guía visual rápida de combinación */}
        <div className="mb-10 p-4 sm:p-5 rounded-2xl bg-white border border-[#DCE4EE] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#253247]">
            <span className="px-2.5 py-1 rounded-full bg-[#142B4A] text-white font-bold text-[11px]">
              1. Elige un plan
            </span>
            <span>+</span>
            <span className="px-2.5 py-1 rounded-full bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E] font-bold text-[11px]">
              2. Suma módulos opcionales
            </span>
            <span>=</span>
            <span className="font-bold text-[#142B4A]">
              3. Cierre: cotización formal / hitos en {currency}
            </span>
          </div>

          <button
            type="button"
            onClick={handleContextualOrientation}
            className="text-xs font-extrabold text-[#0F9D8E] hover:underline cursor-pointer text-left md:text-right"
          >
            ¿Dudas? Solicitar orientación contextual →
          </button>
        </div>

        {pricingCategories.map((category, categoryIndex) => {
          const matchedService = findCanonicalService(category.service)
          return (
            <section className="pricing-category" key={category.title}>
              <div className="pricing-category-heading">
                <span className="kicker">
                  0{categoryIndex + 1} · Precios referenciales en {currency}
                </span>
                <h2>{category.title}</h2>
                <p>{category.description}</p>
              </div>
              <div className="pricing-plans">
                {category.plans.map((plan) => {
                  const planKey = `${category.title}::${plan.name}`
                  const isSelected = selectedPlanKey === planKey
                  const cartSlug = planCartSlug(
                    matchedService,
                    category.title,
                    plan.name,
                  )
                  const inCart = isInCart(cartSlug)

                  return (
                    <article
                      className={`pricing-card transition-all ${
                        isSelected ? "ring-2 ring-[#0F9D8E] border-[#0F9D8E]" : ""
                      }`}
                      key={plan.name}
                    >
                      <h3>{plan.name}</h3>
                      <div className="pricing-card-price">
                        <strong>{formatAmount(plan.price)}</strong>
                        <del>
                          Precio regular: {formatAmount(plan.regularPrice)}
                        </del>
                        <span>{plan.audience}</span>
                      </div>
                      <ul className="pricing-plan-features">
                        <li>
                          <b>{plan.pages}</b>
                        </li>
                        <li>
                          <b>{plan.sections}</b>
                        </li>
                        {plan.extras.map((extra) => (
                          <li key={extra}>{extra}</li>
                        ))}
                        <li className="pricing-delivery">
                          Tiempo estimado: {plan.delivery}
                        </li>
                      </ul>
                      <div className="pricing-renewal">
                        Renovación anual: {formatAmount(plan.renewal)}
                      </div>
                      <div className="px-4 pb-4 flex flex-col gap-2">
                        <button
                          className="dp-cta-btn w-full text-xs"
                          type="button"
                          onClick={() =>
                            handleQuotePlan(
                              category.title,
                              category.service,
                              plan,
                            )
                          }
                        >
                          Generar cotización
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleAddPlanToCart(
                              category.title,
                              category.service,
                              plan,
                            )
                          }
                          className={`w-full py-2 px-3 rounded-lg text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                            inCart
                              ? "bg-[#0F9D8E] border-[#0F9D8E] text-white"
                              : "bg-[#F3F6FA] border-[#DCE4EE] text-[#142B4A] hover:border-[#0F9D8E]"
                          }`}
                        >
                          <Icon name={inCart ? "check" : "cart"} size={14} />
                          <span>
                            {inCart ? "Plan en tu carrito" : "Añadir al carrito"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPlanKey(isSelected ? null : planKey)
                          }
                          aria-pressed={isSelected}
                          className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[#E6F7F5] text-[#0F9D8E]"
                              : "bg-transparent text-[#526175] hover:text-[#142B4A]"
                          }`}
                        >
                          {isSelected
                            ? "✓ Seleccionado para combinar módulos"
                            : "Combinar con módulos →"}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}

        <section className="pricing-addons" id="modulos-complementarios">
          <div className="pricing-category-heading">
            <span className="kicker">Módulos complementarios</span>
            <h2>Completa tu solución digital.</h2>
            <p>
              Activa los módulos que deseas sumar a tu plan. Se incluirán en el
              estimado y como ítems seleccionados en el cotizador.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {additionalDigitalServices.map((service) => {
              const isSelected = selectedAddons.includes(service.title)
              const displayPrice =
                service.pricePen != null && service.pricePen > 0
                  ? formatAmount(service.pricePen)
                  : service.price

              return (
                <article
                  key={service.id}
                  className={`p-6 rounded-2xl border bg-white flex flex-col transition-all ${
                    isSelected
                      ? "border-[#0F9D8E] ring-2 ring-[#0F9D8E]/20 bg-[#E6F7F5]/30"
                      : "border-[#DCE4EE]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F9D8E]">
                          {service.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F3F6FA] border border-[#DCE4EE] text-[10px] font-bold text-[#526175]">
                          {service.badge}
                        </span>
                      </div>
                      <h3 className="text-xl font-serif text-[#142B4A] mt-1.5 mb-1">
                        {service.title}
                      </h3>
                      <strong className="text-sm font-extrabold text-[#142B4A]">
                        {displayPrice}
                      </strong>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleAddon(service.title)}
                      aria-pressed={isSelected}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-[#0F9D8E] border-[#0F9D8E] text-white"
                          : "bg-[#F3F6FA] border-[#DCE4EE] text-[#142B4A] hover:border-[#0F9D8E]"
                      }`}
                    >
                      {isSelected ? "✓ Agregado" : "+ Agregar"}
                    </button>
                  </div>

                  <p className="text-xs text-[#253247] leading-relaxed my-3">
                    {service.description}
                  </p>

                  <ul className="space-y-1.5 text-xs text-[#253247] mb-0 flex-1">
                    {service.details.map((detail) => (
                      <li key={detail} className="flex items-start gap-2">
                        <span className="text-[#0F9D8E] font-bold">•</span>
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              )
            })}
          </div>

          {/* Panel combinado de estimado */}
          {(selectedPlanInfo !== null || selectedAddonObjects.length > 0) && (
            <div
              className="mt-6 p-5 sm:p-6 rounded-2xl bg-[#142B4A] text-white border border-[#1c3a63] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg"
              role="region"
              aria-label="Resumen estimado de solución"
            >
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5EEAD4]">
                  Arquitectura de propuesta ({currency}) · Base + Módulos + Cierre
                </span>
                <p className="text-sm text-[#DCE4EE] m-0">
                  {selectedPlanInfo
                    ? `Base: Plan ${selectedPlanInfo.plan.name} (${selectedPlanInfo.category.title})`
                    : "Base: Plan Profesional sugerido"}
                  {selectedAddonObjects.length > 0
                    ? ` + ${selectedAddonObjects.length} ${
                        selectedAddonObjects.length === 1
                          ? "módulo seleccionado"
                          : "módulos seleccionados"
                      }`
                    : ""}
                  {" · Cierre: cotización formal e hitos"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-left md:text-right mr-2">
                  <strong className="block text-2xl font-extrabold text-[#5EEAD4] tabular-nums">
                    {estimatedTotalPen > 0
                      ? formatAmount(estimatedTotalPen)
                      : "A cotizar"}
                  </strong>
                  {hasCustomPricedAddons && (
                    <span className="text-[11px] text-[#DCE4EE]">
                      + módulos a cotizar según alcance
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleContextualOrientation}
                  className="px-4 py-2.5 rounded-xl border border-white/25 text-white hover:bg-white/10 text-xs font-bold cursor-pointer"
                >
                  Solicitar orientación
                </button>
                <button
                  type="button"
                  onClick={handleQuoteSelection}
                  className="dp-cta-btn text-xs"
                >
                  Cotizar selección
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Bloque de Orientación Contextualizada */}
        <aside className="mt-12 p-6 sm:p-8 rounded-2xl bg-white border border-[#DCE4EE] space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-3">
              <span className="kicker">Orientación personalizada</span>
              <h2 className="font-serif text-3xl text-[#142B4A] m-0">
                ¿No sabes qué plan elegir?
              </h2>
              <p className="text-xs sm:text-sm text-[#253247] leading-relaxed m-0">
                Selecciona tu objetivo principal y abriremos el cotizador con la
                recomendación adecuada para ti, sin formularios genéricos.
              </p>

              <ul className="space-y-1.5 text-xs text-[#526175] pl-4 m-0 pt-2">
                <li>Precios expresados en {currency} y no incluyen IGV.</li>
                <li>
                  Hosting, dominio .COM, correos y SSL incluidos según plan.
                </li>
                <li>
                  Los plazos inician al recibir los materiales del proyecto.
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                role="radiogroup"
                aria-label="Objetivo principal de tu proyecto"
              >
                {ORIENTATION_GOALS.map((goal) => {
                  const active = orientationGoalId === goal.id
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setOrientationGoalId(goal.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? "bg-[#E6F7F5]/60 border-[#0F9D8E] ring-1 ring-[#0F9D8E]"
                          : "bg-[#F3F6FA]/70 border-[#DCE4EE] hover:border-[#0F9D8E]/60"
                      }`}
                    >
                      <strong className="block text-xs font-bold text-[#142B4A]">
                        {goal.label}
                      </strong>
                      <span className="block text-[11px] text-[#526175] mt-0.5">
                        {goal.hint}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#526175]">
                  {selectedPlanInfo
                    ? `Contexto actual: Plan ${selectedPlanInfo.plan.name} (${selectedPlanInfo.category.title})`
                    : `Objetivo elegido: ${
                        ORIENTATION_GOALS.find((g) => g.id === orientationGoalId)
                          ?.label
                      }`}
                </span>
                <button
                  className="dp-cta-btn text-xs"
                  type="button"
                  onClick={handleContextualOrientation}
                >
                  <Icon name="spark" size={15} />
                  <span>Solicitar orientación</span>
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  )
}
