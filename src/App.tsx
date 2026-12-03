import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import MainLayout from "./layouts/MainLayout"
import CatalogoServicios from "./CatalogoServicios"
import ServicesSection from "./components/home/ServicesSection"
import HeroCarousel from "./components/HeroCarousel"
import ContactForm from "./components/home/ContactForm"
import AgendaScheduler from "./components/home/AgendaScheduler"
import ReviewWall from "./components/home/ReviewWall"
import PricingPage from "./components/home/PricingPage"
import ServiceDetail from "./components/home/ServiceDetail"
import Icon from "./components/common/Icon"
import LegalPolicyPage from "./components/LegalPolicyPage"
import LegalDialog from "./components/modals/LegalDialog"
import type { PortalTab } from "./components/modals/ClientPortal"
import { useCart } from "./context/CartContext"
import {
  featuredClientReview,
  fallbackServices,
  faqs,
  reviewPageSize,
  serviceSlug,
} from "./constants/siteData"
import {
  applyPageMetadata,
  applySiteSettings,
  mergeSiteSettings,
} from "./utils/siteSettings"
import {
  getPortfolioProjects,
  getServiceReviews,
  getServices,
  getTestimonials,
  getPublicSiteSettings,
  refreshServiceReviews,
  type ApiPortfolioProject,
  type ApiTestimonial,
  type ClientSession,
  type LegalKind,
  type ServiceReview,
  type SiteSettings,
  defaultSiteSettings,
} from "./lib/api"

const AdminPortal = lazy(() => import("./AdminPortal"))
const PhysicalStore = lazy(() => import("./PhysicalStore"))
const ServiceCart = lazy(() => import("./ServiceCart"))
const PasswordResetPage = lazy(() => import("./PasswordResetPage"))
const ClientPortal = lazy(() => import("./components/modals/ClientPortal"))
const QuoteBuilder = lazy(() => import("./components/modals/QuoteBuilder"))
const ReviewSubmissionDialog = lazy(
  () => import("./components/modals/ReviewSubmissionDialog"),
)
const PortfolioProjectDialog = lazy(
  () => import("./components/modals/PortfolioProjectDialog"),
)
const legalRoutes: Record<string, LegalKind> = {
  "/legal/garantia": "warranty",
  "/legal/privacidad": "privacy",
  "/legal/terminos-y-condiciones": "terms",
  "/legal/pagos-y-facturacion": "payments",
  "/legal/reembolsos-y-cancelaciones": "returns",
  "/legal/revisiones-y-entregas": "revisions",
  "/legal/propiedad-intelectual": "intellectual_property",
  "/legal/promociones": "promotions",
  "/libro-de-reclamaciones": "complaints",
}

function isAdminLocation(): boolean {
  return (
    window.location.pathname === "/admin" ||
    new URLSearchParams(window.location.search).get("admin") === "1"
  )
}

function getPortalTabFromUrl(): PortalTab | null {
  const param = new URLSearchParams(window.location.search).get("portal")
  if (
    param === "resumen" ||
    param === "cotizaciones" ||
    param === "proyecto" ||
    param === "pagos" ||
    param === "archivos" ||
    param === "pedidos" ||
    param === "cuenta"
  ) {
    return param
  }
  return null
}

function getLegalPath(pathname: string): LegalKind | null {
  return legalRoutes[pathname] ?? null
}

function isManagedPagePath(pathname: string): boolean {
  return (
    /^\/servicios\/([a-z0-9-]+)$/.test(pathname) ||
    Boolean(getLegalPath(pathname)) ||
    [
      "/admin",
      "/carrito",
      "/carrito-servicios",
      "/catalogo-servicios",
      "/precios",
      "/restablecer-contrasena",
      "/tienda",
    ].includes(pathname)
  )
}

function applyAdminPageMetadata(): void {
  applyPageMetadata({
    title: "Administración | DigitalPyme",
    description: "Panel privado de administración de DigitalPyme.",
    canonicalPath: "/",
    robots: "noindex, nofollow",
  })
}

function PageLoading() {
  return (
    <div className="portal-loading" role="status" aria-live="polite">
      <p>Cargando...</p>
    </div>
  )
}

const PORTFOLIO_SAMPLES: ApiPortfolioProject[] = [
  {
    nombre: "ByStore - Tienda en línea",
    categoria: "Tienda en línea",
    desafio:
      "Necesitaban pasar de ventas manuales por mensajes a un catálogo digital ordenado con pedidos claros.",
    solucion:
      "Implementación de tienda virtual adaptable con fichas de producto, carrito y flujo de pedido directo.",
    resultado:
      "Tienda digital con catálogo organizado y una experiencia de compra sencilla para clientes finales.",
    descripcion_larga:
      "Proyecto de tienda en línea para ByStore, con un catálogo claro y un flujo de compra pensado para facilitar los pedidos.",
    entregables: ["Catálogo digital", "Diseño adaptable", "Flujo de compra"],
    tecnologias: ["E-commerce", "Diseño responsive"],
    imagen: "/images/services/tiendas-en-linea.png",
    imagen_alt: "Vista ilustrativa de una tienda en línea para ByStore.",
    etiqueta: "Proyecto real",
    activo: true,
    orden: 1,
  },
  {
    nombre: "DigitalPyme - Plataforma Web",
    categoria: "Concepto de muestra",
    desafio:
      "Unificar la presentación de servicios digitales, portafolio y cotización en línea en una sola plataforma.",
    solucion:
      "Diseño modular orientado a conversión con catálogo e-commerce, selector de moneda y cotizador guiado.",
    resultado:
      "Concepto de plataforma claro para explorar servicios, comparar alcances y solicitar propuestas.",
    descripcion_larga:
      "Una propuesta visual de la plataforma web de DigitalPyme para explorar servicios, proyectos y opciones de contacto.",
    entregables: ["Catálogo de servicios", "Presentación de proyectos"],
    tecnologias: ["Concepto visual", "Diseño web responsive"],
    imagen: "/portfolio/digitalpyme-catalogo.svg",
    imagen_alt: "Concepto demo de la plataforma web de DigitalPyme.",
    etiqueta: "Concepto demo",
    activo: true,
    orden: 2,
  },
]

export default function App() {
  const [faq, setFaq] = useState<number | null>(0)
  const [filter, setFilter] = useState("Todos")
  const [projectSearch, setProjectSearch] = useState("")
  const [services, setServices] = useState(fallbackServices)
  const [projects, setProjects] = useState<ApiPortfolioProject[]>([])
  const [selectedPortfolioProject, setSelectedPortfolioProject] =
    useState<ApiPortfolioProject | null>(null)
  const closePortfolioProject = useCallback(
    () => setSelectedPortfolioProject(null),
    [],
  )
  const [testimonials, setTestimonials] = useState<ApiTestimonial[]>([])
  const [reviews, setReviews] = useState<ServiceReview[]>([])
  const [pendingReviewPreviews, setPendingReviewPreviews] =
    useState<ServiceReview[]>([])
  const [visibleReviewCount, setVisibleReviewCount] = useState(3)
  const [hasMoreReviews, setHasMoreReviews] = useState(false)
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false)
  const [reviewLoadError, setReviewLoadError] = useState("")
  const [refreshingReviews, setRefreshingReviews] = useState(false)
  const refreshingReviewsRef = useRef(false)
  const [reviewRefreshStatus, setReviewRefreshStatus] = useState("")
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const closeReviewDialog = useCallback(() => setReviewDialogOpen(false), [])
  const handleReviewSubmitted = useCallback((review: ServiceReview) => {
    setPendingReviewPreviews((current) => [
      review,
      ...current.filter((item) => item.id !== review.id),
    ])
    setReviewRefreshStatus(
      "Tu reseña ya aparece aquí como pendiente de revisión. Después de aprobarla, quedará publicada para todos.",
    )
  }, [])
  const [quoteOpen, setQuoteOpen] = useState(false)
  const [portalInitialTab, setPortalInitialTab] = useState<PortalTab>(
    () => getPortalTabFromUrl() ?? "resumen",
  )
  const [portalOpen, setPortalOpen] = useState(
    () => getPortalTabFromUrl() !== null,
  )
  const [adminOpen, setAdminOpen] = useState(() => isAdminLocation())
  const [quoteInitialServices, setQuoteInitialServices] = useState<string[]>([])
  const [siteSettings, setSiteSettings] =
    useState<SiteSettings>(defaultSiteSettings)
  const [servicePath, setServicePath] = useState<string | null>(
    () =>
      window.location.pathname.match(/^\/servicios\/([a-z0-9-]+)$/)?.[1] ??
      null,
  )
  const [legalPath, setLegalPath] = useState<LegalKind | null>(() =>
    getLegalPath(window.location.pathname),
  )
  const [storePath, setStorePath] = useState(() =>
    ["/tienda", "/carrito"].includes(window.location.pathname),
  )
  const [serviceCartPath, setServiceCartPath] = useState(() =>
    ["/catalogo-servicios", "/carrito-servicios"].includes(
      window.location.pathname,
    ),
  )
  const [pricingPath, setPricingPath] = useState(
    () => window.location.pathname === "/precios",
  )
  const [legalOpen, setLegalOpen] = useState<LegalKind | null>(null)
  const [quoteInitialMessage, setQuoteInitialMessage] = useState("")
  const { isCartOpen } = useCart()
  const processSectionRef = useRef<HTMLElement | null>(null)
  const processVideoRef = useRef<HTMLVideoElement | null>(null)
  const [isProcessInView, setIsProcessInView] = useState(false)
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === "undefined"
      ? true
      : document.visibilityState === "visible",
  )

  const isHomeViewActive =
    window.location.pathname !== "/restablecer-contrasena" &&
    !adminOpen &&
    !portalOpen &&
    !storePath &&
    !legalPath &&
    !serviceCartPath &&
    !servicePath &&
    !pricingPath

  const hasActiveOverlay =
    quoteOpen ||
    legalOpen !== null ||
    selectedPortfolioProject !== null ||
    reviewDialogOpen ||
    isCartOpen

  const canPlayPresentationVideo =
    isHomeViewActive && !hasActiveOverlay && isProcessInView && isTabVisible

  useEffect(() => {
    const stopAndReset = () => {
      const video = processVideoRef.current
      if (!video) return
      video.pause()
      if (video.readyState > 0 && video.currentTime !== 0) {
        video.currentTime = 0
      }
    }

    const handleVisibilityChange = () => {
      const visible = document.visibilityState === "visible"
      setIsTabVisible(visible)
      if (!visible) stopAndReset()
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    window.addEventListener("pagehide", stopAndReset)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      window.removeEventListener("pagehide", stopAndReset)
    }
  }, [])

  useEffect(() => {
    if (!isHomeViewActive) {
      setIsProcessInView(false)
      return
    }
    const target = processSectionRef.current
    if (!target || typeof IntersectionObserver === "undefined") {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        setIsProcessInView(Boolean(entry?.isIntersecting))
      },
      { threshold: 0.4 },
    )
    observer.observe(target)

    return () => {
      observer.disconnect()
      setIsProcessInView(false)
    }
  }, [isHomeViewActive])

  useEffect(() => {
    const video = processVideoRef.current
    if (!video) return

    const resetVideo = () => {
      video.pause()
      if (video.readyState > 0 && video.currentTime !== 0) {
        video.currentTime = 0
      }
    }

    if (canPlayPresentationVideo) {
      video.muted = true
      void video.play().catch(() => {})
    } else {
      resetVideo()
    }

    return () => {
      resetVideo()
    }
  }, [canPlayPresentationVideo])

  const openPortal = (tab: PortalTab = "resumen") => {
    setPortalInitialTab(tab)
    setPortalOpen(true)
  }

  const closePortal = () => {
    const url = new URL(window.location.href)
    if (url.searchParams.has("portal")) {
      url.searchParams.delete("portal")
      window.history.replaceState({}, "", url)
    }
    setPortalOpen(false)
    setPortalInitialTab("resumen")
  }

  const openQuote = (service?: string | string[], message = "") => {
    setQuoteInitialServices(
      Array.isArray(service) ? service : service ? [service] : [],
    )
    setQuoteInitialMessage(message)
    setQuoteOpen(true)
  }

  useEffect(() => {
    let active = true
    const reviewsRequest = getServiceReviews(0, reviewPageSize + 1).catch(
      (loadError: unknown) => {
        console.warn("No se pudieron cargar las reseñas publicadas.", loadError)
        if (active) {
          setReviewLoadError(
            "Mostrando testimonios destacados. No se pudieron cargar reseñas adicionales en este momento.",
          )
        }
        return []
      },
    )
    void Promise.all([
      getServices(fallbackServices),
      getPortfolioProjects([]),
      getTestimonials([]),
      reviewsRequest,
    ]).then(
      ([
        loadedServices,
        loadedProjects,
        loadedTestimonials,
        loadedReviews,
      ]) => {
        if (!active) return
        setServices(loadedServices)
        setProjects(loadedProjects)
        setTestimonials(loadedTestimonials)
        setReviews(loadedReviews.slice(0, reviewPageSize))
        setHasMoreReviews(loadedReviews.length > reviewPageSize)
      },
    )

    return () => {
      active = false
    }
  }, [])

  const loadMoreReviews = async () => {
    setReviewLoadError("")
    setReviewRefreshStatus("")
    if (reviews.length === 0) {
      setVisibleReviewCount((count) =>
        Math.min(count + 3, featuredClientReview.length),
      )
      return
    }
    if (visibleReviewCount < reviews.length) {
      setVisibleReviewCount((count) => count + 3)
      return
    }
    if (!hasMoreReviews || loadingMoreReviews) return

    setLoadingMoreReviews(true)
    try {
      const nextReviews = await getServiceReviews(
        reviews.length,
        reviewPageSize + 1,
      )
      setReviews((current) => [
        ...current,
        ...nextReviews.slice(0, reviewPageSize),
      ])
      setVisibleReviewCount((count) => count + 3)
      setHasMoreReviews(nextReviews.length > reviewPageSize)
    } catch (loadError) {
      console.warn("No se pudieron cargar más reseñas.", loadError)
      setReviewLoadError(
        "Mostrando testimonios destacados. No se pudieron cargar reseñas adicionales en este momento.",
      )
    } finally {
      setLoadingMoreReviews(false)
    }
  }

  const refreshApprovedReviews = async () => {
    if (refreshingReviewsRef.current) return
    refreshingReviewsRef.current = true
    setRefreshingReviews(true)
    setReviewLoadError("")
    setReviewRefreshStatus("")
    try {
      const loadedReviews = await refreshServiceReviews(reviewPageSize + 1)
      const approvedReviews = loadedReviews.slice(0, reviewPageSize)
      setReviews(approvedReviews)
      setVisibleReviewCount(3)
      setHasMoreReviews(loadedReviews.length > reviewPageSize)
      const approvedPendingReviews = pendingReviewPreviews.filter((pending) =>
        approvedReviews.some((approved) => approved.id === pending.id),
      )
      if (approvedPendingReviews.length > 0) {
        const approvedIds = new Set(
          approvedPendingReviews.map((review) => review.id),
        )
        setPendingReviewPreviews((current) =>
          current.filter((review) => !approvedIds.has(review.id)),
        )
        setReviewRefreshStatus(
          "¡Tu reseña fue aprobada y ya aparece publicada!",
        )
      } else {
        setReviewRefreshStatus(
          pendingReviewPreviews.length > 0
            ? "Reseñas actualizadas. La tuya todavía está pendiente de aprobación."
            : "Reseñas actualizadas.",
        )
      }
    } catch (loadError) {
      console.warn("No se pudieron actualizar las reseñas.", loadError)
      setReviewLoadError(
        "Mostrando testimonios destacados. No se pudieron cargar reseñas adicionales en este momento.",
      )
    } finally {
      refreshingReviewsRef.current = false
      setRefreshingReviews(false)
    }
  }

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshApprovedReviews()
    }

    window.addEventListener("focus", refreshWhenVisible)
    document.addEventListener("visibilitychange", refreshWhenVisible)
    return () => {
      window.removeEventListener("focus", refreshWhenVisible)
      document.removeEventListener("visibilitychange", refreshWhenVisible)
    }
  }, [pendingReviewPreviews])

  useEffect(() => {
    if (adminOpen) {
      applyAdminPageMetadata()
      return
    }
    if (!servicePath && !storePath && !serviceCartPath && !pricingPath && !legalPath)
      applySiteSettings(siteSettings)
  }, [adminOpen, servicePath, storePath, serviceCartPath, pricingPath, legalPath, siteSettings])

  const navigateToPath = (path: string) => {
    const destination = path
    window.history.pushState({}, "", destination)
    const destinationUrl = new URL(destination, window.location.origin)
    setAdminOpen(
      destinationUrl.pathname === "/admin" ||
        destinationUrl.searchParams.get("admin") === "1",
    )
    setServicePath(
      destinationUrl.pathname.match(/^\/servicios\/([a-z0-9-]+)$/)?.[1] ?? null,
    )
    setLegalPath(getLegalPath(destinationUrl.pathname))
    setStorePath(["/tienda", "/carrito"].includes(destinationUrl.pathname))
    setServiceCartPath(
      ["/catalogo-servicios", "/carrito-servicios"].includes(
        destinationUrl.pathname,
      ),
    )
    setPricingPath(destinationUrl.pathname === "/precios")
    const anchor = destination.split("#")[1]
    if (anchor)
      window.setTimeout(
        () =>
          document
            .getElementById(anchor)
            ?.scrollIntoView({ behavior: "smooth" }),
        0,
      )
    else window.scrollTo({ top: 0, behavior: "smooth" })
  }

  useEffect(() => {
    const onPopState = () => {
      setAdminOpen(isAdminLocation())
      setServicePath(
        window.location.pathname.match(/^\/servicios\/([a-z0-9-]+)$/)?.[1] ??
          null,
      )
      setLegalPath(getLegalPath(window.location.pathname))
      setStorePath(["/tienda", "/carrito"].includes(window.location.pathname))
      setServiceCartPath(
        ["/catalogo-servicios", "/carrito-servicios"].includes(
          window.location.pathname,
        ),
      )
      setPricingPath(window.location.pathname === "/precios")
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [])

  useEffect(() => {
    let active = true
    const applySettings = (settings: SiteSettings) => {
      const mergedSettings = mergeSiteSettings(settings)
      setSiteSettings(mergedSettings)
      if (isAdminLocation()) {
        applyAdminPageMetadata()
      } else if (!isManagedPagePath(window.location.pathname)) {
        applySiteSettings(mergedSettings)
      }
    }
    const handleSettingsUpdate = (event: Event) => {
      const settings = (event as CustomEvent<SiteSettings>).detail
      if (settings) applySettings(settings)
    }

    if (!servicePath && !storePath && !serviceCartPath && !pricingPath && !legalPath)
      applySiteSettings(siteSettings)
    void getPublicSiteSettings().then((settings) => {
      if (active) applySettings(settings)
    })
    window.addEventListener("digitalpyme:site-settings", handleSettingsUpdate)
    return () => {
      active = false
      window.removeEventListener(
        "digitalpyme:site-settings",
        handleSettingsUpdate,
      )
    }
  }, [])

  if (window.location.pathname === "/restablecer-contrasena") {
    return (
      <Suspense fallback={<PageLoading />}>
        <PasswordResetPage />
      </Suspense>
    )
  }

  if (adminOpen) {
    return (
      <Suspense fallback={<PageLoading />}>
        <AdminPortal
          onClose={() => {
            const url = new URL(window.location.href)
            url.searchParams.delete("admin")
            if (url.pathname === "/admin") url.pathname = "/"
            window.history.replaceState({}, "", url)
            applySiteSettings(siteSettings)
            setAdminOpen(false)
          }}
        />
      </Suspense>
    )
  }

  if (portalOpen) {
    return (
      <Suspense fallback={<PageLoading />}>
        <ClientPortal
          initialTab={portalInitialTab}
          onClose={closePortal}
          onAdminLogin={(session: ClientSession) => {
            sessionStorage.removeItem("digitalpyme.client.token")
            sessionStorage.removeItem("digitalpyme.client.user")
            sessionStorage.setItem("digitalpyme.admin.token", session.token)
            sessionStorage.setItem(
              "digitalpyme.admin.user",
              JSON.stringify(session.usuario),
            )
            setPortalOpen(false)
            setAdminOpen(true)
          }}
        />
      </Suspense>
    )
  }

  if (storePath) {
    return (
      <Suspense fallback={<PageLoading />}>
        <PhysicalStore
          onOpenClientOrders={() => openPortal("pedidos")}
          onNavigate={navigateToPath}
        />
      </Suspense>
    )
  }

  if (legalPath) {
    return (
      <MainLayout
        onQuote={openQuote}
        onPortal={() => openPortal("resumen")}
        onNavigate={navigateToPath}
        siteSettings={siteSettings}
      >
        <LegalPolicyPage kind={legalPath} settings={siteSettings} />
      </MainLayout>
    )
  }

  if (serviceCartPath) {
    return (
      <MainLayout
        onQuote={openQuote}
        onPortal={() => openPortal("resumen")}
        onNavigate={navigateToPath}
        siteSettings={siteSettings}
        onOpenLegal={setLegalOpen}
      >
        <Suspense fallback={<PageLoading />}>
          {window.location.pathname === "/carrito-servicios" ? (
            <ServiceCart
              services={services}
              onQuote={(serviceNames) =>
                openQuote(
                  serviceNames,
                  "Servicios seleccionados desde el carrito",
                )
              }
              onClosePortal={() => navigateToPath("/")}
              onNavigate={navigateToPath}
            />
          ) : (
            <CatalogoServicios
              services={services}
              onQuote={(serviceNames) =>
                openQuote(
                  serviceNames,
                  serviceNames.length > 1
                    ? "Propuesta integral desde catálogo"
                    : "",
                )
              }
              onNavigate={navigateToPath}
            />
          )}
        </Suspense>
        {quoteOpen && (
          <Suspense fallback={<PageLoading />}>
            <QuoteBuilder
              services={services}
              initialServices={quoteInitialServices}
              initialMessage={quoteInitialMessage}
              privacyPublished={siteSettings.legal.privacy_published}
              onClose={() => setQuoteOpen(false)}
              onOpenLegal={setLegalOpen}
              onOpenPortal={(tab = "cotizaciones") => {
                setQuoteOpen(false)
                openPortal(tab)
              }}
            />
          </Suspense>
        )}
        {legalOpen && (
          <Suspense fallback={<PageLoading />}>
            <LegalDialog
              kind={legalOpen}
              settings={siteSettings}
              onClose={() => setLegalOpen(null)}
            />
          </Suspense>
        )}
      </MainLayout>
    )
  }

  if (servicePath) {
    const detailService = services.find(
      (service) => serviceSlug(service) === servicePath,
    )
    return (
      <MainLayout
        onQuote={openQuote}
        onPortal={() => openPortal("resumen")}
        onNavigate={navigateToPath}
        siteSettings={siteSettings}
        onOpenLegal={setLegalOpen}
      >
        <ServiceDetail
          slug={servicePath}
          service={detailService}
          projects={projects}
          onQuote={openQuote}
          onNavigate={navigateToPath}
        />
        {quoteOpen && (
          <Suspense fallback={<PageLoading />}>
            <QuoteBuilder
              services={services}
              initialServices={quoteInitialServices}
              initialMessage={quoteInitialMessage}
              privacyPublished={siteSettings.legal.privacy_published}
              onClose={() => setQuoteOpen(false)}
              onOpenLegal={setLegalOpen}
              onOpenPortal={(tab = "cotizaciones") => {
                setQuoteOpen(false)
                openPortal(tab)
              }}
            />
          </Suspense>
        )}
        {legalOpen && (
          <Suspense fallback={<PageLoading />}>
            <LegalDialog
              kind={legalOpen}
              settings={siteSettings}
              onClose={() => setLegalOpen(null)}
            />
          </Suspense>
        )}
      </MainLayout>
    )
  }

  if (pricingPath) {
    return (
      <MainLayout
        onQuote={openQuote}
        onPortal={() => openPortal("resumen")}
        onNavigate={navigateToPath}
        siteSettings={siteSettings}
        onOpenLegal={setLegalOpen}
      >
        <PricingPage onQuote={openQuote} services={services} />
        {quoteOpen && (
          <Suspense fallback={<PageLoading />}>
            <QuoteBuilder
              services={services}
              initialServices={quoteInitialServices}
              initialMessage={quoteInitialMessage}
              privacyPublished={siteSettings.legal.privacy_published}
              onClose={() => setQuoteOpen(false)}
              onOpenLegal={setLegalOpen}
              onOpenPortal={(tab = "cotizaciones") => {
                setQuoteOpen(false)
                openPortal(tab)
              }}
            />
          </Suspense>
        )}
        {legalOpen && (
          <Suspense fallback={<PageLoading />}>
            <LegalDialog
              kind={legalOpen}
              settings={siteSettings}
              onClose={() => setLegalOpen(null)}
            />
          </Suspense>
        )}
      </MainLayout>
    )
  }

  const filteredProjects = projects.filter((project) => {
    const matchesCategory = filter === "Todos" || project.categoria === filter
    const query = projectSearch.trim().toLocaleLowerCase("es")
    return (
      matchesCategory &&
      (!query ||
        `${project.nombre} ${project.categoria} ${project.resultado}`
          .toLocaleLowerCase("es")
          .includes(query))
    )
  })
  const portfolioItems =
    projects.length > 0 ? filteredProjects : PORTFOLIO_SAMPLES

  return (
    <MainLayout
      onQuote={openQuote}
      onPortal={() => openPortal("resumen")}
      onNavigate={navigateToPath}
      siteSettings={siteSettings}
      onOpenLegal={setLegalOpen}
    >
      <main>
        <HeroCarousel
          onQuote={openQuote}
          onNavigate={navigateToPath}
          hasProjects={portfolioItems.length > 0}
        />

        <ServicesSection
          onQuote={openQuote}
          onNavigate={navigateToPath}
          initialServices={services}
        />

        <section
          className="dp-process"
          id="proceso"
          ref={processSectionRef}
          aria-label="Cómo trabajamos y presentación"
        >
          <div className="dp-process-layout">
            <div>
              <div className="dp-process-header">
                <span className="kicker kicker-light">
                  Presentación · Un proceso claro
                </span>
                <h2>
                  De la idea a resultados,
                  <br />
                  <em>paso a paso.</em>
                </h2>
                <p>
                  Conoce cómo acompañamos a tu empresa desde el diagnóstico
                  inicial hasta la publicación, con entregas transparentes y
                  seguimiento en el portal de clientes.
                </p>
              </div>

              <div className="dp-process-steps">
                {[
                  [
                    "01",
                    "Diagnóstico",
                    "Entendemos tu negocio, clientes y objetivos comerciales.",
                  ],
                  [
                    "02",
                    "Propuesta",
                    "Recibes alcance, inversión y fechas claras sin letra pequeña.",
                  ],
                  [
                    "03",
                    "Desarrollo",
                    "Construimos tu plataforma y ves cada avance en tiempo real.",
                  ],
                  [
                    "04",
                    "Entrega",
                    "Publicamos, capacitamos a tu equipo y seguimos cerca.",
                  ],
                ].map((step, index) => (
                  <article className="dp-process-card" key={step[0]}>
                    <div className="dp-process-card-top">
                      <span className="dp-process-card-num">PASO {step[0]}</span>
                      <span className="dp-process-card-icon">
                        <Icon
                          size={18}
                          name={
                            index === 0
                              ? "message"
                              : index === 1
                                ? "file"
                                : index === 2
                                  ? "spark"
                                  : "check"
                          }
                        />
                      </span>
                    </div>
                    <h3>{step[1]}</h3>
                    <p>{step[2]}</p>
                  </article>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openQuote()}
                  className="dp-cta-btn text-xs sm:text-sm"
                >
                  Solicitar cotización
                </button>
                <a
                  href="/#agenda"
                  onClick={(event) => {
                    event.preventDefault()
                    navigateToPath("/#agenda")
                  }}
                  className="px-4 py-2.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/18 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  Agendar asesoría gratuita
                </a>
              </div>
            </div>

            <div className="dp-process-video-card">
              <div className="dp-process-video-bar" aria-hidden="true">
                <span className="dp-process-video-dots">
                  <i />
                  <i />
                  <i />
                </span>
                <span>Video de presentación · DigitalPyme</span>
              </div>
              <div className="dp-process-video-frame">
                <video
                  ref={processVideoRef}
                  src="/videos/banner.mp4"
                  poster="/images/banners/hero-banner.png"
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  aria-label="Video de presentación de servicios DigitalPyme"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="section projects" id="proyectos">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="kicker">Nuestro trabajo</span>
                <h2>Nuestro portafolio de proyectos.</h2>
              </div>
              <p>
                Conoce el sitio propio de DigitalPyme y explora conceptos
                visuales de muestra, identificados como tales.
              </p>
              {projects.length > 0 && (
                <div className="project-catalog-tools">
                  <label>
                    <span className="sr-only">Buscar proyectos</span>
                    <input
                      type="search"
                      placeholder="Buscar proyectos..."
                      value={projectSearch}
                      onChange={(event) => setProjectSearch(event.target.value)}
                    />
                  </label>
                  <div className="filters">
                    {[
                      "Todos",
                      ...new Set(projects.map((project) => project.categoria)),
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={filter === item ? "active" : ""}
                        onClick={() => setFilter(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {portfolioItems.map((project) => (
                <article
                  className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-[#DCE4EE] shadow-2xs hover:shadow-lg hover:border-[#0F9D8E]/60 transition-all duration-200"
                  key={project.id ?? project.nombre}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#142B4A]">
                    <img
                      src={project.imagen}
                      alt={
                        project.imagen_alt ||
                        `Proyecto digital para ${project.nombre}`
                      }
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#142B4A]/70 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#142B4A]/90 text-white text-[11px] font-bold backdrop-blur-xs">
                        {project.categoria}
                      </span>
                      {project.etiqueta && (
                        <span className="px-2.5 py-1 rounded-full bg-[#0F9D8E] text-white text-[10px] font-extrabold">
                          {project.etiqueta}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h3 className="font-serif text-2xl font-normal text-[#142B4A] m-0 leading-snug">
                        {project.nombre}
                      </h3>
                      <p className="text-sm text-[#253247] leading-relaxed line-clamp-2 m-0">
                        {project.resultado}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#DCE4EE] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(project.entregables ?? []).slice(0, 3).map((item) => (
                          <span
                            key={item}
                            className="px-2.5 py-1 rounded-full bg-[#E6F7F5] border border-[#99E2D8] text-[#0F9D8E] text-[11px] font-bold"
                          >
                            {item}
                          </span>
                        ))}
                      </div>

                      <button
                        type="button"
                        className="px-4 py-2 rounded-xl bg-[#142B4A] hover:bg-[#1B3860] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        aria-label={`Ver detalle del proyecto ${project.nombre}`}
                        onClick={() => setSelectedPortfolioProject(project)}
                      >
                        Ver detalle
                        <Icon name="arrow" size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
              {projects.length > 0 && filteredProjects.length === 0 && (
                <p className="catalog-empty">
                  No encontramos proyectos con esos criterios.
                </p>
              )}
            </div>
          </div>
        </section>

        {testimonials.length > 0 && (
          <section
            className="py-12 sm:py-14 bg-white border-t border-[#DCE4EE]"
            aria-label="Testimonio destacado"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="p-6 sm:p-10 rounded-3xl bg-[#142B4A] text-white grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-lg">
                <div className="lg:col-span-8 space-y-4">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-[#5EEAD4]">
                    Caso destacado de cliente
                  </span>
                  <blockquote className="dp-featured-testimonial-quote text-2xl sm:text-3xl leading-snug text-white m-0">
                    “{testimonials[0].contenido}”
                  </blockquote>
                  <div className="flex items-center gap-3 pt-1">
                    <span
                      className="w-10 h-10 rounded-full bg-[#0F9D8E] text-white text-xs font-extrabold flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      {testimonials[0].iniciales}
                    </span>
                    <div>
                      <strong className="block text-sm font-bold text-white">
                        {testimonials[0].autor}
                      </strong>
                      <span className="block text-xs text-[#DCE4EE]">
                        {testimonials[0].cargo}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-4 lg:border-l lg:border-white/15 lg:pl-8 space-y-3">
                  <div>
                    <strong className="block font-serif text-4xl sm:text-5xl text-[#5EEAD4] font-normal">
                      {testimonials[0].resultado}
                    </strong>
                    <p className="text-xs sm:text-sm text-[#DCE4EE] leading-relaxed mt-1 m-0">
                      {testimonials[0].resultado_descripcion}
                      {testimonials[0].resultado_periodo ? (
                        <>
                          <br />
                          <span className="text-[#CBD5E1]">
                            {testimonials[0].resultado_periodo}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuote()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5EEAD4] hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Cotizar solución similar</span>
                    <Icon name="arrow" size={14} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        <ReviewWall
          reviews={reviews}
          pendingReviewPreviews={pendingReviewPreviews}
          visibleReviewCount={visibleReviewCount}
          hasMoreReviews={hasMoreReviews}
          loadingMoreReviews={loadingMoreReviews}
          refreshingReviews={refreshingReviews}
          reviewRefreshStatus={reviewRefreshStatus}
          reviewLoadError={reviewLoadError}
          onRefresh={() => void refreshApprovedReviews()}
          onLoadMore={() => void loadMoreReviews()}
          onOpenDialog={() => setReviewDialogOpen(true)}
          services={services}
          onNavigate={navigateToPath}
          onQuote={openQuote}
        />

        <section className="section agenda-section" id="agenda">
          <div className="container agenda-grid">
            <div>
              <span className="kicker">Asesoría digital gratuita</span>
              <h2>30 minutos pueden ordenar tu estrategia digital.</h2>
              <p>
                Elige el día y horario que mejor te acomode. Evaluaremos tu
                negocio por videollamada y te daremos una ruta clara, sin
                compromiso.
              </p>

              <div className="mt-6 p-4 rounded-2xl bg-[#F3F6FA] border border-[#DCE4EE] space-y-2.5">
                <strong className="block text-xs font-extrabold uppercase tracking-wider text-[#142B4A]">
                  ¿Qué incluye esta sesión de 30 min?
                </strong>
                <ul className="space-y-2 text-xs sm:text-sm text-[#253247] list-none p-0 m-0">
                  <li className="flex items-start gap-2">
                    <span className="text-[#0F9D8E] font-bold">✓</span>
                    <span>
                      Diagnóstico rápido de tu sitio actual, catálogo y flujo de
                      ventas.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#0F9D8E] font-bold">✓</span>
                    <span>
                      Recomendación de arquitectura (web, landing o e-commerce)
                      y pasarelas de pago.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#0F9D8E] font-bold">✓</span>
                    <span>
                      Estimado referencial de inversión, tiempos y próximos
                      pasos.
                    </span>
                  </li>
                </ul>
              </div>

              <div className="trust-line">
                <span>
                  <Icon name="clock" size={16} /> 30 minutos por videollamada
                </span>
                <span>
                  <Icon name="check" size={16} /> Sin costo ni compromiso
                </span>
              </div>
            </div>

            <AgendaScheduler />
          </div>
        </section>

        <section className="section faq" id="preguntas-frecuentes">
          <div className="container">
            <div className="faq-heading">
              <div>
                <span className="kicker">Conoce más...</span>
                <h2>Preguntas frecuentes</h2>
              </div>
              <p>
                ¿Tienes otra consulta?{" "}
                <a href="#contacto">Escríbenos y conversemos.</a>
              </p>
            </div>
            <div className="faq-list">
              {faqs.map((item, index) => {
                const answerId = `faq-answer-${index}`
                const isOpen = faq === index
                return (
                  <div
                    className={`faq-item ${isOpen ? "open" : ""}`}
                    key={item[0]}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={answerId}
                      onClick={() => setFaq(isOpen ? null : index)}
                    >
                      <span>{item[0]}</span>
                      <b aria-hidden="true">{isOpen ? "−" : "+"}</b>
                    </button>
                    <p id={answerId} hidden={!isOpen}>
                      {item[1]}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section className="contact-section" id="contacto">
          <div className="container contact-grid">
            <div>
              <span className="kicker">Empecemos</span>
              <h2>Tu próximo cliente ya está en internet.</h2>
              <p>
                Cuéntanos qué tienes en mente. Revisaremos el alcance y te
                contactaremos para conversar sobre los siguientes pasos.
              </p>

              <div className="contact-points">
                {siteSettings.contact.whatsapp_phone && (
                  <span>
                    <b>WhatsApp</b>
                    <a
                      href={`https://wa.me/${siteSettings.contact.whatsapp_phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {siteSettings.contact.whatsapp_phone}
                    </a>
                  </span>
                )}
                <span>
                  <b>Correo</b>hola@digitalpyme.pe
                </span>
                <span>
                  <b>
                    {siteSettings.coverage.digital_mode === "virtual"
                      ? "Modalidad"
                      : "Estamos en"}
                  </b>
                  {siteSettings.coverage.digital_mode === "virtual"
                    ? "Atención virtual en todo el Perú"
                    : "Lima, Perú · Trabajamos en todo el país"}
                </span>
              </div>
            </div>

            <ContactForm services={services} onOpenQuote={() => openQuote()} />
          </div>
        </section>
      </main>

      {siteSettings.contact.whatsapp_phone && (
        <a
          className="whatsapp-float"
          href={`https://wa.me/${siteSettings.contact.whatsapp_phone.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Escribir por WhatsApp"
        >
          <Icon name="whatsapp" size={25} />
          <span>¿Conversamos?</span>
        </a>
      )}

      {quoteOpen && (
        <Suspense fallback={<PageLoading />}>
          <QuoteBuilder
            services={services}
            initialServices={quoteInitialServices}
            initialMessage={quoteInitialMessage}
            privacyPublished={siteSettings.legal.privacy_published}
            onClose={() => setQuoteOpen(false)}
            onOpenLegal={setLegalOpen}
            onOpenPortal={(tab = "cotizaciones") => {
              setQuoteOpen(false)
              openPortal(tab)
            }}
          />
        </Suspense>
      )}

      {legalOpen && (
        <Suspense fallback={<PageLoading />}>
          <LegalDialog
            kind={legalOpen}
            settings={siteSettings}
            onClose={() => setLegalOpen(null)}
          />
        </Suspense>
      )}

      {selectedPortfolioProject && (
        <Suspense fallback={<PageLoading />}>
          <PortfolioProjectDialog
            project={selectedPortfolioProject}
            onClose={closePortfolioProject}
            onQuote={openQuote}
          />
        </Suspense>
      )}

      {reviewDialogOpen && (
        <Suspense fallback={<PageLoading />}>
          <ReviewSubmissionDialog
            services={services}
            onClose={closeReviewDialog}
            onSubmitted={handleReviewSubmitted}
          />
        </Suspense>
      )}
    </MainLayout>
  )
}
