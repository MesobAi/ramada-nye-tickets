/**
 * Static placeholder assets shown until the organizer's originals are copied
 * into /assets and uploaded to the EdgeStore public image bucket.
 *
 * These files live in /public and are intentionally NOT generated payment QRs.
 */
export const PLACEHOLDER_ASSETS = {
  poster: "/assets/placeholders/poster-placeholder.svg",
  telebirrQr: "/assets/placeholders/telebirr-qr-placeholder.svg",
  cbeQr: "/assets/placeholders/cbe-qr-placeholder.svg",
  logo: "/assets/placeholders/ramada-logo-placeholder.svg",
  gallery: [
    {
      src: "/assets/placeholders/gallery-1.svg",
      alt: "Decorative art-deco arches — venue imagery placeholder",
    },
    {
      src: "/assets/placeholders/gallery-2.svg",
      alt: "Decorative evening skyline — venue imagery placeholder",
    },
    {
      src: "/assets/placeholders/gallery-3.svg",
      alt: "Decorative champagne coupe and sparkles — venue imagery placeholder",
    },
  ],
} as const;

export function isPlaceholderAsset(url: string | null | undefined): boolean {
  return Boolean(url && url.startsWith("/assets/placeholders/"));
}
