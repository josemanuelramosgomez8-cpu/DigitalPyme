import { featuredClientReview, serviceSlug } from "../../constants/siteData"
import type { ApiService, ServiceReview } from "../../lib/api"
import Icon from "../common/Icon"

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "DP"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function normalizeFallbackCopy(text: string): string {
  return text.replace(/\bun identidad\b/gi, "una identidad")
}

interface ReviewCardItem {
  key: string
  badgeLabel: string
  badgeClass: string
  rating: number
  title: string
  comment: string
  author: string
  serviceName: string
  isPending?: boolean
}

export default function ReviewWall({
  reviews,
  pendingReviewPreviews,
  visibleReviewCount,
  hasMoreReviews,
  loadingMoreReviews,
  refreshingReviews,
  reviewRefreshStatus,
  reviewLoadError,
  onRefresh,
  onLoadMore,
  onOpenDialog,
  services = [],
  onNavigate,
  onQuote,
}: {
  reviews: ServiceReview[]
  pendingReviewPreviews: ServiceReview[]
  visibleReviewCount: number
  hasMoreReviews: boolean
  loadingMoreReviews: boolean
  refreshingReviews: boolean
  reviewRefreshStatus: string
  reviewLoadError: string
  onRefresh: () => void
  onLoadMore: () => void
  onOpenDialog: () => void
  services?: ApiService[]
  onNavigate?: (path: string) => void
  onQuote?: (service?: string, message?: string) => void
}) {
  const visibleFeaturedReviews = featuredClientReview
    .filter(
      (featuredReview) =>
        ![...pendingReviewPreviews, ...reviews].some(
          (review) =>
            review.nombre === featuredReview.nombre &&
            normalizeFallbackCopy(review.comentario.trim()) ===
              normalizeFallbackCopy(featuredReview.comentario.trim()),
        ),
    )
    .map((featuredReview) => ({
      ...featuredReview,
      comentario: normalizeFallbackCopy(featuredReview.comentario),
    }))

  const publishedRatings = [
    ...reviews.map((review) => review.calificacion),
    ...visibleFeaturedReviews.map((review) => review.calificacion),
  ]

  const averageScore =
    publishedRatings.length > 0
      ? (
          publishedRatings.reduce((total, score) => total + score, 0) /
          publishedRatings.length
        ).toFixed(1)
      : "5.0"

  const totalDisplayedCount = publishedRatings.length

  const resolveServiceTarget = (serviceName: string) => {
    const normalized = serviceName.trim().toLocaleLowerCase("es")
    const matched = services.find((service) => {
      const candidate = service.nombre.trim().toLocaleLowerCase("es")
      return (
        candidate === normalized ||
        (normalized.includes("tienda") && candidate.includes("tienda")) ||
        (normalized.includes("web") && candidate.includes("web")) ||
        (normalized.includes("brand") && candidate.includes("brand"))
      )
    })
    return matched
  }

  const handleCardServiceAction = (serviceName: string) => {
    const matched = resolveServiceTarget(serviceName)
    if (matched && onNavigate) {
      onNavigate(`/servicios/${serviceSlug(matched)}`)
      return
    }
    if (onQuote) {
      onQuote(matched?.nombre ?? (serviceName || undefined))
    }
  }

  const cards: ReviewCardItem[] = [
    ...pendingReviewPreviews.map((review) => ({
      key: `pending-${review.id}`,
      badgeLabel: "Pendiente de revisión",
      badgeClass:
        "bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E]",
      rating: review.calificacion,
      title: review.titulo || review.service?.nombre || "Tu reseña",
      comment: review.comentario,
      author: review.nombre,
      serviceName: review.service?.nombre || "",
      isPending: true,
    })),
    ...reviews.slice(0, visibleReviewCount).map((review) => ({
      key: `review-${review.id}`,
      badgeLabel: "Reseña verificada",
      badgeClass: "bg-[#E6F7F5] border border-[#99E2D8] text-[#0B6E63]",
      rating: review.calificacion,
      title: review.titulo || review.service?.nombre || "Experiencia de cliente",
      comment: review.comentario,
      author: review.nombre,
      serviceName: review.service?.nombre || "",
    })),
    ...visibleFeaturedReviews.slice(0, visibleReviewCount).map((review) => ({
      key: `featured-${review.nombre}-${review.titulo}`,
      badgeLabel: "Experiencia destacada",
      badgeClass: "bg-[#E6F7F5] border border-[#99E2D8] text-[#0B6E63]",
      rating: review.calificacion,
      title: review.titulo,
      comment: review.comentario,
      author: review.nombre,
      serviceName: review.servicio,
    })),
  ]

  return (
    <section
      className="py-16 sm:py-20 bg-[#F3F6FA] border-t border-[#DCE4EE]"
      id="resenas"
      aria-label="Testimonios y reseñas de clientes"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabecera integrada */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-7 border-b border-[#DCE4EE] mb-6">
          <div className="lg:col-span-7 space-y-2.5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#DCE4EE] text-xs font-bold uppercase tracking-wider text-[#0B6E63]">
              <span
                className="w-2 h-2 rounded-full bg-[#0F9D8E]"
                aria-hidden="true"
              />
              Experiencias de clientes
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#142B4A] tracking-tight leading-[1.12] m-0">
              Testimonios y reseñas verificadas.
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#253247] leading-relaxed border-l-3 border-[#0F9D8E] pl-4 mb-0">
              Opiniones reales de negocios que impulsaron su presencia digital
              con DigitalPyme. Cada reseña pasa por moderación antes de
              publicarse.
            </p>
          </div>
        </div>

        {/* Barra compacta de calificación, estado y acciones */}
        <div className="mb-7 px-4 py-3.5 sm:px-5 rounded-2xl bg-white border border-[#DCE4EE] shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-3.5">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl bg-[#142B4A] text-[#F59E0B] flex items-center justify-center text-lg font-bold shrink-0"
                aria-hidden="true"
              >
                ★
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-lg sm:text-xl font-extrabold text-[#142B4A] tabular-nums leading-none">
                    {averageScore} / 5
                  </strong>
                  <span
                    className="text-xs font-bold text-amber-700 tracking-wider"
                    aria-hidden="true"
                  >
                    ★★★★★
                  </span>
                </div>
                <p className="text-xs text-[#253247] mt-0.5 mb-0">
                  {totalDisplayedCount}{" "}
                  {totalDisplayedCount === 1
                    ? "opinión publicada"
                    : "opiniones publicadas"}
                  {reviews.length > 0 ? " · Calificación verificada" : ""}
                </p>
              </div>
            </div>

            {reviewRefreshStatus && (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E6F7F5] border border-[#99E2D8] text-[#0B6E63] text-xs font-semibold"
                role="status"
              >
                <Icon name="check" size={13} />
                <span>{reviewRefreshStatus}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshingReviews}
              className="min-h-[40px] px-4 rounded-xl bg-[#F3F6FA] hover:bg-white border border-[#DCE4EE] hover:border-[#0F9D8E] text-[#142B4A] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center gap-2"
            >
              <Icon name="refresh" size={14} />
              <span>
                {refreshingReviews
                  ? "Actualizando..."
                  : pendingReviewPreviews.length > 0
                    ? "Comprobar aprobación"
                    : "Actualizar"}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenDialog}
              className="dp-cta-btn text-xs"
            >
              <Icon name="message" size={15} />
              <span>Escribir una reseña</span>
            </button>
          </div>
        </div>

        {/* Grid unificado con altura equilibrada y alto contraste */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {cards.map((card) => {
            const matchedService = card.serviceName
              ? resolveServiceTarget(card.serviceName)
              : undefined
            const canOpenAction = Boolean(
              card.serviceName && (onNavigate || onQuote),
            )

            return (
              <article
                key={card.key}
                className={`h-full p-6 rounded-2xl bg-white shadow-2xs transition-colors flex flex-col justify-between gap-5 ${
                  card.isPending
                    ? "border border-[#F59E0B]/60"
                    : "border border-[#DCE4EE] hover:border-[#0F9D8E]/70"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${card.badgeClass}`}
                    >
                      {card.badgeLabel}
                    </span>
                    <span
                      className="text-sm text-amber-700 tracking-widest leading-none shrink-0"
                      aria-label={`${card.rating} de 5 estrellas`}
                    >
                      {"★".repeat(card.rating)}
                      {"☆".repeat(5 - card.rating)}
                    </span>
                  </div>

                  <h3 className="dp-review-card-title m-0">{card.title}</h3>

                  <p className="text-[13px] sm:text-sm text-[#253247] leading-relaxed m-0">
                    “{card.comment}”
                  </p>
                </div>

                <div className="dp-review-card-footer pt-4 border-t border-[#DCE4EE] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-full bg-[#E6F7F5] border border-[#99E2D8] text-[#142B4A] text-xs font-extrabold flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      {getInitials(card.author)}
                    </span>
                    <div className="min-w-0">
                      <strong className="block text-[13px] font-extrabold text-[#142B4A] truncate">
                        {card.author}
                      </strong>
                      {card.serviceName && (
                        <span className="block text-xs font-medium text-[#253247] truncate">
                          {card.serviceName}
                        </span>
                      )}
                    </div>
                  </div>

                  {canOpenAction && (
                    <button
                      type="button"
                      onClick={() => handleCardServiceAction(card.serviceName)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F3F6FA] hover:bg-[#E6F7F5] border border-[#DCE4EE] hover:border-[#0F9D8E] text-[#142B4A] text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      <span>{matchedService && onNavigate ? "Ver servicio" : "Cotizar"}</span>
                      <Icon name="arrow" size={12} />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>

        {reviewLoadError && (
          <p className="mt-4 text-xs font-semibold text-rose-700" role="alert">
            {reviewLoadError}
          </p>
        )}

        {(reviews.length > visibleReviewCount ||
          hasMoreReviews ||
          (reviews.length === 0 &&
            featuredClientReview.length > visibleReviewCount)) && (
          <div className="mt-8 flex justify-center">
            <button
              className="px-5 py-2.5 rounded-xl bg-white border border-[#DCE4EE] hover:border-[#0F9D8E] text-[#142B4A] text-xs font-bold cursor-pointer disabled:opacity-60"
              type="button"
              disabled={loadingMoreReviews}
              onClick={onLoadMore}
            >
              {loadingMoreReviews ? "Cargando..." : "Cargar más reseñas"}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
