import { useEffect, useRef, useState, type FormEvent } from "react"
import Icon from "../common/Icon"
import {
  submitServiceReview,
  type ApiService,
  type ServiceReview,
} from "../../lib/api"

export default function ReviewSubmissionDialog({
  services,
  onClose,
  onSubmitted,
}: {
  services: ApiService[]
  onClose: () => void
  onSubmitted: (review: ServiceReview) => void
}) {
  const [serviceId, setServiceId] = useState(() =>
    String(services.find((service) => service.id)?.id ?? ""),
  )
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState("")
  const [comment, setComment] = useState("")
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const dialogRef = useRef<HTMLElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const availableServices = services.filter(
    (service): service is ApiService & { id: number } =>
      typeof service.id === "number",
  )
  const firstServiceId = availableServices[0]?.id

  useEffect(() => {
    if (!serviceId && firstServiceId !== undefined)
      setServiceId(String(firstServiceId))
  }, [firstServiceId, serviceId])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submittingRef.current) onClose()
      if (event.key !== "Tab") return

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable?.length) {
        event.preventDefault()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialogRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault()
        last.focus()
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialogRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault()
        first.focus()
      }
    }

    document.body.style.overflow = "hidden"
    closeButtonRef.current?.focus()
    window.addEventListener("keydown", closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", closeOnEscape)
      previouslyFocused?.focus()
    }
  }, [onClose])

  const submitReview = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    setStatus("")
    const selectedService = availableServices.find(
      (service) => String(service.id) === serviceId,
    )
    if (!selectedService) {
      setError(
        "Selecciona el servicio sobre el que quieres compartir tu experiencia.",
      )
      return
    }

    setSubmitting(true)
    submittingRef.current = true
    try {
      const result = await submitServiceReview(selectedService.id, {
        nombre: name,
        email,
        calificacion: rating,
        titulo: title,
        comentario: comment,
      })
      setStatus(result.mensaje)
      onSubmitted({
        id: result.id,
        servicio_id: selectedService.id,
        nombre: name.trim(),
        calificacion: rating,
        titulo: title.trim() || null,
        comentario: comment.trim(),
        aprobada: false,
        created_at: new Date().toISOString(),
        service: { id: selectedService.id, nombre: selectedService.nombre },
      })
      setName("")
      setEmail("")
      setTitle("")
      setComment("")
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "No se pudo enviar la reseña. Intenta nuevamente.",
      )
    } finally {
      setSubmitting(false)
      submittingRef.current = false
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose()
      }}
    >
      <section
        ref={dialogRef}
        className="relative w-full max-w-lg max-h-[calc(100vh-40px)] overflow-y-auto p-6 sm:p-8 rounded-2xl bg-white border border-[#DCE4EE] text-[#253247] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-submit-title"
      >
        <button
          ref={closeButtonRef}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F3F6FA] border border-[#DCE4EE] text-[#142B4A] hover:bg-[#142B4A] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          type="button"
          aria-label="Cerrar formulario de reseña"
          onClick={onClose}
          disabled={submitting}
        >
          <Icon name="x" size={18} />
        </button>
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B6E63]">
          Tu experiencia cuenta
        </span>
        <h2
          id="review-submit-title"
          className="font-serif text-3xl text-[#142B4A] mt-1 mb-2"
        >
          Escribe una reseña
        </h2>
        <p className="text-xs sm:text-sm text-[#253247] mb-5 leading-relaxed">
          Cuéntanos sobre el servicio que contrataste. Revisaremos tu comentario
          antes de publicarlo en la web.
        </p>
        {status ? (
          <div
            className="p-5 rounded-xl bg-[#E6F7F5] border border-[#99E2D8] text-[#142B4A] space-y-3"
            role="status"
          >
            <strong className="block text-base font-extrabold text-[#142B4A]">
              ¡Gracias por compartir tu experiencia!
            </strong>
            <p className="text-xs sm:text-sm text-[#253247] m-0 leading-relaxed">
              {status}
            </p>
            <button
              className="dp-cta-btn text-xs"
              type="button"
              onClick={onClose}
            >
              Entendido
            </button>
          </div>
        ) : availableServices.length === 0 ? (
          <div
            className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
            role="alert"
          >
            <p className="m-0">
              No se pudieron cargar los servicios para asociar tu reseña.
              Intenta de nuevo más tarde.
            </p>
          </div>
        ) : (
          <form
            className="review-submit-form space-y-4 text-xs"
            onSubmit={(event) => void submitReview(event)}
          >
            <label className="block space-y-1.5 font-bold text-[#142B4A]">
              <span>Servicio contratado *</span>
              <select
                required
                value={serviceId}
                onChange={(event) => setServiceId(event.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white text-[#142B4A] font-medium"
              >
                <option value="" disabled>
                  Selecciona un servicio
                </option>
                {availableServices.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.nombre}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="review-submit-rating">
              <legend className="text-xs font-bold text-[#142B4A]">
                Calificación *
              </legend>
              <div>
                {[1, 2, 3, 4, 5].map((value) => (
                  <label
                    key={value}
                    title={`${value} ${value === 1 ? "estrella" : "estrellas"}`}
                  >
                    <input
                      type="radio"
                      name="review-rating"
                      value={value}
                      checked={rating === value}
                      onChange={() => setRating(value)}
                    />
                    <span aria-hidden="true">
                      {value <= rating ? "★" : "☆"}
                    </span>
                    <span className="sr-only">
                      {value} {value === 1 ? "estrella" : "estrellas"}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block space-y-1.5 font-bold text-[#142B4A]">
              <span>Nombre completo *</span>
              <input
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ej. María Fernanda López"
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white text-[#142B4A] font-medium"
              />
            </label>
            <label className="block space-y-1.5 font-bold text-[#142B4A]">
              <span>Correo electrónico *</span>
              <input
                required
                type="email"
                maxLength={255}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nombre@tuempresa.com"
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white text-[#142B4A] font-medium"
              />
            </label>
            <label className="block space-y-1.5 font-bold text-[#142B4A]">
              <span>Título de tu reseña (opcional)</span>
              <input
                maxLength={160}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ej. Excelente acompañamiento en el lanzamiento"
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#DCE4EE] bg-white text-[#142B4A] font-medium"
              />
            </label>
            <label className="block space-y-1.5 font-bold text-[#142B4A]">
              <span>Tu experiencia *</span>
              <textarea
                required
                maxLength={2000}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Comparte cómo fue trabajar con nuestro equipo y los resultados obtenidos..."
                className="w-full min-h-[100px] p-3 rounded-lg border border-[#DCE4EE] bg-white text-[#142B4A] font-medium"
              />
            </label>
            {error && (
              <p
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold m-0"
                role="alert"
              >
                {error}
              </p>
            )}
            <button className="dp-cta-btn w-full" type="submit" disabled={submitting}>
              {submitting ? "Enviando..." : "Enviar reseña"}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
