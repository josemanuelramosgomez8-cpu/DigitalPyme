import { useEffect, useState } from "react"

export interface BrandProps {
  light?: boolean
  logoUrl?: string
  className?: string
}

export default function Brand({
  light = false,
  logoUrl: explicitLogoUrl,
  className = "",
}: BrandProps) {
  const [datasetLogoUrl, setDatasetLogoUrl] = useState<string | undefined>(() =>
    typeof document !== "undefined"
      ? document.documentElement.dataset.brandLogo
      : undefined,
  )

  useEffect(() => {
    if (explicitLogoUrl !== undefined || typeof document === "undefined") return
    const root = document.documentElement
    setDatasetLogoUrl(root.dataset.brandLogo)

    const observer = new MutationObserver(() => {
      setDatasetLogoUrl(root.dataset.brandLogo)
    })
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-brand-logo"],
    })
    return () => observer.disconnect()
  }, [explicitLogoUrl])

  const resolvedLogoUrl = explicitLogoUrl ?? datasetLogoUrl

  return (
    <div
      className={`dp-brand ${light ? "dp-brand--light" : ""} ${className}`.trim()}
    >
      {resolvedLogoUrl ? (
        <span className="dp-brand-logo-wrap dp-brand-logo-wrap--image">
          <img
            className="dp-brand-logo-image"
            src={resolvedLogoUrl}
            alt="Logotipo de DigitalPyme"
          />
        </span>
      ) : (
        <span className="dp-brand-mark" aria-hidden="true">
          <span />
        </span>
      )}
      <span className="dp-brand-wordmark">
        <strong>Digital</strong>Pyme
      </span>
    </div>
  )
}
