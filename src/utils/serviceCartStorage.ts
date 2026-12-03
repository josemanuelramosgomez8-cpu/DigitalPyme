import type { ApiService } from "../lib/api"
import { serviceSlug } from "../constants/siteData"

export const SERVICE_CART_KEY = "digitalpyme.service-cart.v1"
export const SERVICE_CART_TOKEN_KEY = "digitalpyme.service-cart-session.v1"
const SERVICE_CART_CONVERSION_KEY = "digitalpyme.service-cart-converted.v1"

let memoryServiceCartToken: string | null = null

export function getServiceCartToken(): string | null {
  try {
    const saved = localStorage.getItem(SERVICE_CART_TOKEN_KEY)
    if (saved && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved)) {
      return saved
    }
  } catch {
    if (memoryServiceCartToken) return memoryServiceCartToken
  }

  if (memoryServiceCartToken) return memoryServiceCartToken
  if (typeof crypto === "undefined" || !crypto.randomUUID) return null

  const token = crypto.randomUUID()
  memoryServiceCartToken = token
  try {
    localStorage.setItem(SERVICE_CART_TOKEN_KEY, token)
  } catch {
    // Keep the session token in memory when persistent storage is unavailable.
  }
  return token
}

export function rotateServiceCartToken(): string | null {
  memoryServiceCartToken = null
  try {
    localStorage.removeItem(SERVICE_CART_CONVERSION_KEY)
    localStorage.removeItem(SERVICE_CART_TOKEN_KEY)
  } catch {
    // Ignore storage removal errors
  }
  return getServiceCartToken()
}

function serviceCartFingerprint(
  items: { slug: string; nombre: string; quantity: number }[],
  currency: "PEN" | "USD",
): string {
  return JSON.stringify({
    currency,
    items: items.map(({ slug, nombre, quantity }) => ({
      slug,
      nombre,
      quantity,
    })),
  })
}

export function markServiceCartConverted(
  token: string,
  items: { slug: string; nombre: string; quantity: number }[],
  currency: "PEN" | "USD",
): void {
  try {
    localStorage.setItem(
      SERVICE_CART_CONVERSION_KEY,
      JSON.stringify({
        token,
        fingerprint: serviceCartFingerprint(items, currency),
      }),
    )
  } catch {
    // Keep the normal cart flow available when storage is unavailable.
  }
}

export function shouldSyncServiceCart(
  token: string,
  items: { slug: string; nombre: string; quantity: number }[],
  currency: "PEN" | "USD",
): boolean {
  try {
    const saved = localStorage.getItem(SERVICE_CART_CONVERSION_KEY)
    if (!saved) return true

    const conversion = JSON.parse(saved) as {
      token?: unknown
      fingerprint?: unknown
    }
    if (
      conversion.token === token &&
      conversion.fingerprint === serviceCartFingerprint(items, currency)
    ) {
      return false
    }

    localStorage.removeItem(SERVICE_CART_CONVERSION_KEY)
  } catch {
    return true
  }

  return true
}

const serviceImages: Record<string, string> = {
  "servicio-de-prueba": "/images/services/servicio-digital.jpg",
  "paginas-web": "/images/services/paginas-web.jpg",
  "tiendas-en-linea": "/images/services/tiendas-en-linea.png",
  branding: "/images/services/branding.jpg",
  "marketing-digital": "/images/services/marketing-digital.jpg",
  mantenimiento: "/images/services/mantenimiento.jpg",
}

export function serviceImage(service: ApiService): string {
  return (
    serviceImages[serviceSlug(service)] ??
    "/images/services/servicio-digital.jpg"
  )
}

export function readServiceCart(): string[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(SERVICE_CART_KEY) ?? "[]",
    )
    return Array.isArray(saved)
      ? saved.filter((slug): slug is string => typeof slug === "string")
      : []
  } catch {
    return []
  }
}

export function addServicesToCart(services: ApiService[]): void {
  const slugs = new Set(readServiceCart())
  for (const service of services) slugs.add(serviceSlug(service))
  try {
    localStorage.setItem(SERVICE_CART_KEY, JSON.stringify([...slugs]))
  } catch {
    // Keep the in-memory cart flow available when persistent storage is unavailable.
  }
}
