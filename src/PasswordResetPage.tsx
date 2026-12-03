import { useEffect, useState, type FormEvent } from "react"

import { resetClientPassword } from "./lib/api"
import { applyPageMetadata } from "./utils/siteSettings"

export default function PasswordResetPage() {
  const query = new URLSearchParams(window.location.search)

  const email = query.get("email") ?? ""

  const token = query.get("token") ?? ""

  useEffect(() => {
    applyPageMetadata({
      title: "Restablecer contraseña | DigitalPyme",
      description: "Restablece de forma segura la contraseña de tu cuenta.",
      canonicalPath: "/restablecer-contrasena",
      robots: "noindex, nofollow",
    })
  }, [])

  const [password, setPassword] = useState("")

  const [confirmation, setConfirmation] = useState("")

  const [error, setError] = useState("")

  const [notice, setNotice] = useState("")

  const [saving, setSaving] = useState(false)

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
  const passwordsMatch =
    confirmation.length > 0 && password === confirmation

  const submit = async (event: FormEvent) => {
    event.preventDefault()

    setError("")

    setNotice("")

    if (!email || !token) {
      setError(
        "El enlace de restablecimiento está incompleto. Solicita uno nuevo al administrador.",
      )

      return
    }

    setSaving(true)

    try {
      const result = await resetClientPassword({
        email,

        token,

        password,

        password_confirmation: confirmation,
      })

      setNotice(result.mensaje)

      setPassword("")

      setConfirmation("")
    } catch (resetError) {
      setError(
        resetError instanceof Error
          ? resetError.message
          : "No se pudo restablecer la contraseña.",
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-story">
        <div className="auth-story-copy">
          <span className="kicker kicker-light">DigitalPyme</span>
          <h1>Recupera el acceso a tu cuenta.</h1>
          <p>
            Elige una nueva contraseña personal y segura para continuar usando
            tu portal de cliente.
          </p>
        </div>
      </section>
      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <span className="kicker">Seguridad de la cuenta</span>
          <h2>Nueva contraseña</h2>
          <p>Cuenta: {email || "enlace incompleto"}</p>
          <label>
            Nueva contraseña
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {password.length > 0 && (
            <div
              className="password-strength"
              aria-live="polite"
              data-strength={passwordStrength}
            >
              <span>
                {passwordStrength < 4
                  ? "Usa mayúsculas, números y al menos 12 caracteres"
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
          <label>
            Confirmar contraseña
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
            {confirmation.length > 0 && (
              <small
                className={
                  passwordsMatch
                    ? "password-match is-valid"
                    : "password-match is-invalid"
                }
              >
                {passwordsMatch
                  ? "Las contraseñas coinciden"
                  : "Las contraseñas no coinciden"}
              </small>
            )}
          </label>
          {error && (
            <p className="form-status error" role="alert" aria-live="polite">
              {error}
            </p>
          )}
          {notice && (
            <p className="form-status success" role="status" aria-live="polite">
              {notice}
            </p>
          )}
          <button
            className="button"
            type="submit"
            disabled={saving || passwordStrength < 4 || !passwordsMatch}
          >
            {saving ? "Actualizando..." : "Restablecer contraseña"}
          </button>
          {notice && (
            <a className="button button-secondary" href="/">
              Volver al inicio
            </a>
          )}
        </form>
      </section>
    </main>
  )
}
