import React from "react"
import Header from "../components/layout/Header"
import CartDrawer from "../components/cart/CartDrawer"
import SiteFooter from "../components/layout/SiteFooter"
import { defaultSiteSettings, type LegalKind, type SiteSettings } from "../lib/api"

export interface MainLayoutProps {
  children: React.ReactNode
  onQuote: (service?: string, message?: string) => void
  onPortal: () => void
  onNavigate: (path: string) => void
  siteSettings?: SiteSettings
  onOpenLegal?: (kind: LegalKind) => void
  hideFooter?: boolean
}

export default function MainLayout({
  children,
  onQuote,
  onPortal,
  onNavigate,
  siteSettings = defaultSiteSettings,
  onOpenLegal,
  hideFooter = false,
}: MainLayoutProps) {
  return (
    <div className="page-shell dp-public flex flex-col min-h-screen">
      {/* 1. Cabecera global persistente (Variante A: sin buscador duplicado, selector PEN/USD único, portal y carrito) */}
      <Header
        onQuote={() => onQuote()}
        onPortal={onPortal}
        onNavigate={onNavigate}
      />

      {/* 2. Contenido principal */}
      <div className="flex-1 w-full">{children}</div>

      {/* 3. Carrito lateral global */}
      <CartDrawer
        onQuote={(services) =>
          onQuote(
            services.join(", "),
            "Servicios seleccionados desde el carrito",
          )
        }
        onNavigate={onNavigate}
      />

      {/* 4. Pie de página corporativo */}
      {!hideFooter && (
        <SiteFooter
          settings={siteSettings}
          onNavigate={onNavigate}
          onOpenLegal={onOpenLegal}
        />
      )}
    </div>
  )
}
