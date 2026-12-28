# Event assets

Place the organizer-supplied original files in this folder. The app shows
elegant, clearly-labelled **placeholders** until the originals are uploaded
through **Admin → Settings → Images** (EdgeStore public image bucket) or wired
locally during development.

## Expected files

| Purpose | Suggested filename | Notes |
| --- | --- | --- |
| Event poster | `event-poster.jpg` / `.png` / `.webp` | Hero visual on the landing page |
| Telebirr payment QR | `telebirr-qr.jpg` / `.png` / `.webp` | Shown when Telebirr is selected |
| CBE payment QR (optional) | `cbe-qr.jpg` / `.png` / `.webp` | Shown when CBE is selected, if supplied |
| Ramada Hotel branding / logo | `ramada-logo.png` / `.svg` | Header, footer and ticket branding |
| Public event images | `gallery-1.jpg`, `gallery-2.jpg`, … | Atmosphere strip on the landing page |

Do **not** generate or fabricate a replacement poster or payment QR code. The
files under `public/assets/placeholders/` are temporary stand-ins that contain
no scannable payment code.

Originals copied here should later be uploaded to the EdgeStore `publicImages`
bucket from the admin dashboard so they are served from the CDN.
