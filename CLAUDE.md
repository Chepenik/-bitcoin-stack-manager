# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start development server at http://localhost:3000
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Architecture

Bitcoin Stack Manager is a local-first Next.js 14 app for tracking Bitcoin holdings. All sensitive data is stored in browser localStorage - no backend, no database.

### Tech Stack
- Next.js 14 with App Router
- TypeScript, Tailwind CSS v4, shadcn/ui components
- External APIs: mempool.space (fees), CoinGecko (price)

### Key Directories

```
src/
├── app/              # Next.js App Router pages
│   ├── page.tsx      # Dashboard - live price, fees, stack summary
│   ├── utxos/        # UTXO tracker with CSV import
│   ├── cost-basis/   # Purchase history & cost basis calculator
│   └── security/     # Security best practices scorecard
├── components/ui/    # shadcn/ui components
└── lib/
    ├── storage.ts    # localStorage CRUD for UTXOs, Purchases, SecurityAnswers
    ├── bitcoin.ts    # BTC/sats conversions, cost basis calculations
    └── api.ts        # mempool.space and CoinGecko API calls
```

### Data Models (defined in `lib/storage.ts`)

- **UTXO**: `{ id, txid, vout, amountSats, dateAcquired, label? }`
- **Purchase**: `{ id, date, amountBtc, priceUsd, source? }`
- **SecurityAnswers**: `{ [questionId]: boolean }`

localStorage keys: `btc_stack_utxos`, `btc_stack_purchases`, `btc_stack_security`

### Privacy Model

All user financial data stays in localStorage. Only public APIs are called:
- `https://mempool.space/api/v1/fees/recommended`
- `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd`

No user data is ever sent externally.
