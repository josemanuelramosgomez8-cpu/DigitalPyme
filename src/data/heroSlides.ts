export type Currency = "PEN" | "USD"

export interface PaymentSeal {
  id: string
  name: string
  type: "local" | "international"
  bgColor: string
  textColor: string
  label: string
}

export interface HeroSlideTheme {
  bgGradient: string
  ctaBg: string
  accentGlow: string
  badgeStyle: string
  tagColor: string
}

export interface CleanHeroSlide {
  id: number
  categoryKey: string
  tabLabel: string
  tabIcon: "holiday" | "web" | "store" | "growth" | "brand"
  isSeasonal?: boolean
  badgeText: string
  badgeDiscount?: string
  headlinePrefix: string
  headlineHighlight: string
  headlineSuffix: string
  subtitle: string
  ctaLabel: string
  secondaryCtaLabel?: string
  secondaryCtaPath?: string
  serviceTarget: string
  pricePEN: string
  priceUSD: string
  amountPEN: number
  regularAmountPEN?: number
  amountUSD: number
  image: string
  imageAlt: string
  video?: string
  deviceTag: string
  theme: HeroSlideTheme
}

const SEASONAL_CHRISTMAS_THEME: HeroSlideTheme = {
  bgGradient: "linear-gradient(135deg, #b80d0d 0%, #d41919 55%, #a80b0b 100%)",
  ctaBg: "dp-hero-cta dp-hero-cta--navidad",
  accentGlow: "none",
  badgeStyle: "dp-hero-badge dp-hero-badge--navidad",
  tagColor: "text-[#FACC15]",
}

const UNIFIED_TECH_THEME: HeroSlideTheme = {
  bgGradient: "#142B4A",
  ctaBg: "dp-hero-cta",
  accentGlow: "none",
  badgeStyle: "dp-hero-badge",
  tagColor: "text-[#5EEAD4]",
}

export const PAYMENT_SEALS: PaymentSeal[] = [
  {
    id: "yape",
    name: "Yape",
    type: "local",
    bgColor: "#742284",
    textColor: "#ffffff",
    label: "Yape QR",
  },
  {
    id: "plin",
    name: "Plin",
    type: "local",
    bgColor: "#00b4d8",
    textColor: "#ffffff",
    label: "Plin",
  },
  {
    id: "bcp",
    name: "BCP",
    type: "local",
    bgColor: "#ffffff",
    textColor: "#1a3e8a",
    label: "Transferencia bancaria",
  },
  {
    id: "visa",
    name: "Visa",
    type: "international",
    bgColor: "#1a1f71",
    textColor: "#ffffff",
    label: "Tarjetas",
  },
]

export const HERO_SLIDES: CleanHeroSlide[] = [
  {
    id: 0,
    categoryKey: "navidad",
    tabLabel: "Navidad 20% OFF",
    tabIcon: "holiday",
    isSeasonal: true,
    badgeText: "CAMPAÑA NAVIDEÑA & CIERRE DE AÑO 2026",
    badgeDiscount: "20% OFF",
    headlinePrefix: "Impulsa tus ventas esta",
    headlineHighlight: "Navidad",
    headlineSuffix: "con tu web lista.",
    subtitle:
      "Lanza tu sitio web o catálogo digital antes de cerrar el año con entrega prioritaria y descuento de temporada.",
    ctaLabel: "Aprovechar 20% OFF Navideño",
    secondaryCtaLabel: "Ver planes y precios",
    secondaryCtaPath: "/precios",
    serviceTarget: "Páginas web",
    pricePEN: "Desde S/ 760.00",
    priceUSD: "Desde $ 202.67",
    amountPEN: 760,
    regularAmountPEN: 950,
    amountUSD: 202.67,
    image: "/images/banners/campana-navidad-2026.jpg",
    imageAlt:
      "Campaña Navideña DigitalPyme con árbol geométrico luminoso, paneles digitales y regalo de temporada",
    deviceTag: "Especial Navidad 2026 · Entrega Rápida",
    theme: SEASONAL_CHRISTMAS_THEME,
  },
  {
    id: 1,
    categoryKey: "paginas-web",
    tabLabel: "Páginas Web",
    tabIcon: "web",
    badgeText: "Presencia Corporativa",
    headlinePrefix: "Páginas web modernas que",
    headlineHighlight: "generan confianza",
    headlineSuffix: "y nuevos clientes.",
    subtitle:
      "Diseño a medida, velocidad optimizada, certificado SSL y estructura SEO lista para posicionar tu empresa en Google.",
    ctaLabel: "Cotizar página web",
    secondaryCtaLabel: "Explorar servicio",
    secondaryCtaPath: "/servicios/paginas-web",
    serviceTarget: "Páginas web",
    pricePEN: "Desde S/ 1,250.00",
    priceUSD: "Desde $ 333.33",
    amountPEN: 1250,
    regularAmountPEN: 1500,
    amountUSD: 333.33,
    image: "/images/banners/paginas-web.jpg",
    imageAlt: "Diseño y desarrollo de páginas web corporativas",
    deviceTag: "SEO técnico base · Diseño responsive",
    theme: UNIFIED_TECH_THEME,
  },
  {
    id: 2,
    categoryKey: "tiendas",
    tabLabel: "Tiendas en Línea",
    tabIcon: "store",
    badgeText: "E-commerce & Cobros",
    badgeDiscount: "Más elegido",
    headlinePrefix: "Vende 24/7 con tu propia",
    headlineHighlight: "tienda virtual",
    headlineSuffix: "sin comisiones extra.",
    subtitle:
      "Catálogo autoadministrable, carrito dinámico y pasarelas locales integradas para cobrar con Yape, Plin, transferencia y tarjetas.",
    ctaLabel: "Cotizar tienda en línea",
    secondaryCtaLabel: "Explorar tienda online",
    secondaryCtaPath: "/servicios/tiendas-en-linea",
    serviceTarget: "Tiendas en línea",
    pricePEN: "Desde S/ 1,950.00",
    priceUSD: "Desde $ 520.00",
    amountPEN: 1950,
    regularAmountPEN: 2250,
    amountUSD: 520,
    image: "/images/banners/tiendas-en-linea.png",
    imageAlt: "Tiendas virtuales e-commerce con pasarelas de pago",
    deviceTag: "Yape, Plin y Tarjetas · Gestión de pedidos",
    theme: UNIFIED_TECH_THEME,
  },
  {
    id: 3,
    categoryKey: "landing-pages",
    tabLabel: "Landing Pages",
    tabIcon: "growth",
    badgeText: "Alta Conversión",
    headlinePrefix: "Landing Pages que",
    headlineHighlight: "multiplican prospectos",
    headlineSuffix: "para tus campañas.",
    subtitle:
      "Páginas enfocadas en Google Ads y Meta Ads con mensajes directos, prueba social y botones hacia WhatsApp.",
    ctaLabel: "Cotizar Landing Page",
    secondaryCtaLabel: "Ver planes y precios",
    secondaryCtaPath: "/precios",
    serviceTarget: "Páginas web",
    pricePEN: "Desde S/ 950.00",
    priceUSD: "Desde $ 253.33",
    amountPEN: 950,
    regularAmountPEN: 1250,
    amountUSD: 253.33,
    image: "/images/banners/marketing-digital.jpg",
    imageAlt: "Landing pages de alta conversión para Google y Meta Ads",
    deviceTag: "Optimizado para anuncios y WhatsApp",
    theme: UNIFIED_TECH_THEME,
  },
  {
    id: 4,
    categoryKey: "branding",
    tabLabel: "Branding",
    tabIcon: "brand",
    badgeText: "Identidad Digital & UI/UX",
    headlinePrefix: "Branding sólido",
    headlineHighlight: "para destacar",
    headlineSuffix: "en el mercado digital.",
    subtitle:
      "Logotipos vectoriales, paleta corporativa, tipografía y manual de marca listos para proyectar solidez desde el primer clic.",
    ctaLabel: "Cotizar diseño de marca",
    secondaryCtaLabel: "Explorar branding",
    secondaryCtaPath: "/servicios/branding",
    serviceTarget: "Branding",
    pricePEN: "Desde S/ 950.00",
    priceUSD: "Desde $ 253.33",
    amountPEN: 950,
    amountUSD: 253.33,
    image: "/images/banners/branding.jpg",
    imageAlt: "Identidad corporativa y diseño gráfico para PYMEs",
    deviceTag: "Manual de Marca · Vectoriales SVG",
    theme: UNIFIED_TECH_THEME,
  },
]
