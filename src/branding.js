/**
 * Marca do portal por cliente. Defina em `.env`:
 * VITE_APP_NAME, VITE_APP_TAGLINE e VITE_APP_LOGO_URL (opcional).
 */
const rawName = import.meta.env.VITE_APP_NAME?.trim()
const rawTagline = import.meta.env.VITE_APP_TAGLINE?.trim()
const rawLogoUrl = import.meta.env.VITE_APP_LOGO_URL?.trim()

export const BRAND_NAME = rawName || 'Portal'
export const BRAND_TAGLINE = rawTagline || 'Portal de Gestão'
export const BRAND_INITIAL = (BRAND_NAME.charAt(0) || 'P').toUpperCase()
export const BRAND_DOCUMENT_TITLE = `${BRAND_NAME} — ${BRAND_TAGLINE}`
export const BRAND_LOGO_URL = rawLogoUrl || '/logo-soul-fitness.png'
