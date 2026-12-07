# QuotesVault for Zepp OS

A distraction-free Zepp OS Mini Program built for the **Amazfit Active 2 (Round)** that renders random quotes from your own HTTPS JSON API inside a clean, single-box AMOLED card.

## Features

- **Minimal Single-Box Reader:** Displays only the quote content inside a clean accent-bordered card—no category clutter, no IDs, and no unnecessary icons.
- **Full Multiline Support:** Dynamically computes card height using `getTextLayout` and preserves line breaks so long quotes never cut off or truncate with `...`.
- **Custom HTTPS JSON Endpoint:** Point the app to any public `https://` quote endpoint from the Zepp App settings page; your API URL stays strictly on your phone.
- **Silent & Battery-Friendly:** Zero vibration feedback, pure `#000000` AMOLED background, in-place widget updates, and local watch caching (`LocalStorage`) for instant opening.
- **One-Tap Refresh:** Circular Next button with dedicated loading state and automatic scroll-to-top whenever a fresh quote arrives.
- **Polished Companion Settings:** Multiline URL input, strict HTTPS validation, masked query previews, 2-step removal guard, and 3-second auto-hiding notification banners.

## Expected API JSON Format

Your HTTPS `GET` endpoint should return a single random quote object per request:

```json
{
  "ok": true,
  "data": {
    "id": 2027,
    "content": "Goals gain momentum when excuses lose their place in your routine.",
    "category": "goals"
  }
}
```

- `ok` must be `true`.
- `data.content` is required and rendered on the watch (`id` and `category` are intentionally hidden from the watch UI).

## How It Works

| Component | Runtime | Responsibility |
|---|---|---|
| **Device App** (`page/`) | Amazfit Active 2 | Renders the cached quote inside a responsive single card and requests a fresh quote via Bluetooth when you tap **Next** or the top logo. |
| **Side Service** (`app-side/`) | Zepp Phone App | Fetches your saved HTTPS URL with a 10-second timeout, validates the JSON schema, and returns only sanitized quote content via `@zeppos/zml`. |
| **Settings App** (`setting/`) | Zepp Phone App | Validates and stores your HTTPS API endpoint inside `settingsStorage`. |

## Required Assets (`assets/default.r/`)

Place transparent 32-bit RGBA PNG icons in `assets/default.r/`:

| File | Size | Purpose |
|---|---|---|
| `icon.png` | `248×248 px` | App launcher & top centered watch logo |
| `ic_next.png` | `32×32 px` | Circular Next button icon (idle) |
| `ic_loading.png` | `32×32 px` | Circular Next button icon (loading) |

## Setup & Installation

### Prerequisites
- **Node.js 24+** (`nvm install 24`)
- **Zeus CLI** (`npm i -g @zeppos/zeus-cli`)
- **Zepp App** signed into the same account used with `zeus login`
- Compatible Zepp OS 3.0+ round watch (tested on **Amazfit Active 2 Round**, 466×466)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/mskian/zepp-quotesvault.git
cd zepp-quotesvault
pnpm install
```

### 2. Authenticate Zeus CLI
```bash
zeus login
zeus status
```

### 3. Enable Developer Mode & Sideload
1. In the Zepp App, open **Profile → Settings → About** and tap the **Zepp logo 7 times**.
2. Compile and generate the QR code:
   ```bash
   zeus preview
   ```
3. In the Zepp App, open **Profile → [Your Watch] → Developer Mode → Mini Program → + → Scan** and scan the QR code.

## Usage

1. Open **Developer Mode → Mini Program → QuotesVault → Settings** in the Zepp App.
2. Paste your HTTPS Quotes API URL and tap **Save API URL**.
3. Open **QuotesVault** on your watch to load your first quote.
4. Tap the circular **Next** button (or the centered top logo) anytime to fetch a new quote.

## License

MIT License

