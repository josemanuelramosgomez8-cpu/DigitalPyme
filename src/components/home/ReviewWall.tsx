import { featuredClientReview } from "../../constants/siteData"

import type { ServiceReview } from "../../lib/api"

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
}) {
  const visibleFeaturedReviews = featuredClientReview.filter(
    (featuredReview) =>
      ![...pendingReviewPreviews, ...reviews].some(
        (review) =>
          review.nombre === featuredReview.nombre &&
          review.comentario.trim() === featuredReview.comentario.trim(),
      ),
  )

  return (
    <section className="section review-wall" id="resenas">
      <div className="container">
        <div className="section-heading">
          <div>
            <span className="kicker">Opiniones de clientes</span>
            <h2>Testimonios de nuestros clientes.</h2>
          </div>
          <p>
            Opiniones compartidas por nuestros clientes. Las nuevas reseñas
            enviadas desde esta página se publican después de su revisión.
          </p>
        </div>
        <div className="review-wall-toolbar">
          <div className="review-wall-summary">
            <span className="review-wall-mark" aria-hidden="true">
              ★
            </span>
            <div>
              {reviews.length > 0 ? (
                <>
                  <strong>
                    {(
                      reviews.reduce(
                        (total, review) => total + review.calificacion,

                        0,
                      ) / reviews.length
                    )

                      .toFixed(1)}{" "}
                    / 5
                  </strong>
                  <span>{reviews.length} reseñas aprobadas recientes</span>
                </>
              ) : (
                <>
                  <strong>Opiniones de clientes</strong>
                  <span>
                    {featuredClientReview.length} testimonios destacados
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="review-wall-actions">
            <button
              className="button button-secondary review-wall-refresh"
              type="button"
              onClick={onRefresh}
              disabled={refreshingReviews}
            >
              {refreshingReviews
                ? "Actualizando..."
                : pendingReviewPreviews.length > 0
                  ? "Comprobar aprobación"
                  : "Actualizar reseñas"}
            </button>
            <button
              className="button review-wall-write"
              type="button"
              onClick={onOpenDialog}
            >
              Escribir una reseña
            </button>
          </div>
        </div>
        {reviewRefreshStatus && (
          <p className="review-wall-refresh-status" role="status">
            {reviewRefreshStatus}
          </p>
        )}
        {reviews.length === 0 &&
          pendingReviewPreviews.length === 0 &&
          !reviewLoadError && (
          <p className="review-wall-demo-note" role="note">
            Estos testimonios fueron compartidos por clientes. Las reseñas
            nuevas quedan pendientes hasta completar su revisión.
          </p>
        )}
        <div
          className="review-wall-grid"
          role="region"
          aria-label="Reseñas de clientes; desliza horizontalmente para ver más"
          tabIndex={0}
        >
          {pendingReviewPreviews.map((review) => (
            <article className="review-wall-card" key={`pending-${review.id}`}>
              <span className="review-wall-pending">Pendiente de revisión</span>
              <span
                className="review-wall-stars"
                aria-label={`${review.calificacion} de 5 estrellas`}
              >
                {"★".repeat(review.calificacion)}
                {"☆".repeat(5 - review.calificacion)}
              </span>
              <h3>{review.titulo || review.service?.nombre || "Tu reseña"}</h3>
              <p>{review.comentario}</p>
              <footer>
                <b>{review.nombre}</b>
                {review.service?.nombre && <span>{review.service.nombre}</span>}
              </footer>
            </article>
          ))}
          {reviews.slice(0, visibleReviewCount).map((review) => (
            <article className="review-wall-card" key={review.id}>
              <span className="review-wall-approved">Reseña aprobada</span>
              <span
                className="review-wall-stars"
                aria-label={`${review.calificacion} de 5 estrellas`}
              >
                {"★".repeat(review.calificacion)}
                {"☆".repeat(5 - review.calificacion)}
              </span>
              <h3>
                {review.titulo || review.service?.nombre || "Reseña de cliente"}
              </h3>
              <p>{review.comentario}</p>
              <footer>
                <b>{review.nombre}</b>
                {review.service?.nombre && <span>{review.service.nombre}</span>}
              </footer>
            </article>
          ))}
          {visibleFeaturedReviews.slice(0, visibleReviewCount).map((review) => (
            <article className="review-wall-card" key={review.titulo}>
              <span className="review-wall-approved">Opinión de cliente</span>
              <span
                className="review-wall-stars"
                aria-label={`${review.calificacion} de 5 estrellas`}
              >
                {"★".repeat(review.calificacion)}
                {"☆".repeat(5 - review.calificacion)}
              </span>
              <h3>{review.titulo}</h3>
              <p>{review.comentario}</p>
              <footer>
                <b>{review.nombre}</b>
                <span>{review.servicio}</span>
              </footer>
            </article>
          ))}
        </div>
        {reviewLoadError && (
          <p className="review-submit-error" role="alert">
            {reviewLoadError}
          </p>
        )}
        {(reviews.length > visibleReviewCount ||
          hasMoreReviews ||
          (reviews.length === 0 &&
            featuredClientReview.length > visibleReviewCount)) && (
          <div className="review-wall-load-more">
            <button
              className="button button-secondary"
              type="button"
              disabled={loadingMoreReviews}
              onClick={onLoadMore}
            >
              {loadingMoreReviews ? "Cargando..." : "Cargar más"}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
