import React from "react"
import Brand from "../common/Brand"
import type { LegalKind, SiteSettings } from "../../lib/api"

export default function SiteFooter({
  settings,
  onNavigate,
  onOpenLegal,
}: {
  settings: SiteSettings
  onNavigate: (path: string) => void
  onOpenLegal?: (kind: LegalKind) => void
}) {
  const whatsapp = settings.contact.whatsapp_phone?.replace(/\D/g, "")
  const coverage =
    settings.coverage.digital_mode === "virtual"
      ? "Atención virtual en todo el Perú"
      : "Lima, Perú · Atención en todo el país"

  const navigate = (
    event: React.MouseEvent<HTMLAnchorElement>,
    path: string,
    legalKind?: LegalKind,
  ) => {
    event.preventDefault()
    if (legalKind && onOpenLegal) {
      onOpenLegal(legalKind)
      return
    }
    onNavigate(path)
  }

  return (
    <footer className="dp-footer">
      <div className="dp-footer-grid">
        <div className="dp-footer-brand">
          <a
            href="/#inicio"
            aria-label="DigitalPyme, ir al inicio"
            onClick={(event) => navigate(event, "/#inicio")}
          >
            <Brand light logoUrl={settings.brand.logo_url || undefined} />
          </a>
          <p>Soluciones digitales simples para negocios que quieren crecer.</p>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/6 px-3 py-1.5 text-[11px] font-semibold text-[#DCE4EE]">
            <span
              className="h-2 w-2 rounded-full bg-[#0F9D8E]"
              aria-hidden="true"
            />
            <span>Servicios Web &amp; TI productizados</span>
          </div>
        </div>

        <nav
          className="dp-footer-col"
          aria-label="Navegación del pie de página"
        >
          <h2>Explora</h2>
          <a
            href="/#servicios"
            onClick={(event) => navigate(event, "/#servicios")}
          >
            Servicios
          </a>
          <a href="/precios" onClick={(event) => navigate(event, "/precios")}>
            Precios
          </a>
          <a
            href="/catalogo-servicios"
            onClick={(event) => navigate(event, "/catalogo-servicios")}
          >
            Catálogo de servicios
          </a>
          <a
            href="/tienda"
            onClick={(event) => navigate(event, "/tienda")}
          >
            Tienda en línea
          </a>
          <a
            href="/#proyectos"
            onClick={(event) => navigate(event, "/#proyectos")}
          >
            Proyectos
          </a>
          <a href="/#proceso" onClick={(event) => navigate(event, "/#proceso")}>
            Cómo trabajamos
          </a>
          <a href="/#agenda" onClick={(event) => navigate(event, "/#agenda")}>
            Agenda
          </a>
          <a
            href="/#contacto"
            onClick={(event) => navigate(event, "/#contacto")}
          >
            Contacto
          </a>
        </nav>

        <div className="dp-footer-col">
          <h2>Hablemos</h2>
          <a href="mailto:hola@digitalpyme.pe">hola@digitalpyme.pe</a>
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp: {settings.contact.whatsapp_phone}
            </a>
          )}
          <span>{coverage}</span>
        </div>

        <nav className="dp-footer-col" aria-label="Información legal">
          <h2>Información</h2>
          {([
            ["terms", "Términos y condiciones", "/legal/terminos-y-condiciones"],
            ["warranty", "Garantía", "/legal/garantia"],
            ["payments", "Pagos y facturación", "/legal/pagos-y-facturacion"],
            ["returns", "Reembolsos y cancelaciones", "/legal/reembolsos-y-cancelaciones"],
            ["revisions", "Revisiones y entregas", "/legal/revisiones-y-entregas"],
            ["intellectual_property", "Propiedad intelectual", "/legal/propiedad-intelectual"],
            ["privacy", "Privacidad (Ley 29733)", "/legal/privacidad"],
            ["promotions", "Promociones", "/legal/promociones"],
            ["complaints", "Libro de Reclamaciones virtual", "/libro-de-reclamaciones"],
          ] as [LegalKind, string, string][]).map(([kind, label, path]) => {
            if (kind === "complaints" && settings.legal.complaints_url) {
              return (
                <a
                  key={kind}
                  href={settings.legal.complaints_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {label}
                </a>
              )
            }

            return (
              <a
                key={kind}
                href={path}
                onClick={(event) => navigate(event, path, kind)}
              >
                {label}
              </a>
            )
          })}
        </nav>
      </div>

      <div className="dp-footer-closure">
        <div className="dp-footer-bottom">
          <span>
            © {new Date().getFullYear()} DigitalPyme. Todos los derechos
            reservados.
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[#DCE4EE]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]"
                aria-hidden="true"
              />
              Pagos: Yape · Plin · BCP · Tarjetas
            </span>
            <span>Hecho en Perú</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
