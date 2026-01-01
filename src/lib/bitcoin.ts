// Bitcoin formatting and calculation utilities

export const SATS_PER_BTC = 100_000_000;

export function satsToBtc(sats: number): number {
  return sats / SATS_PER_BTC;
}

export function btcToSats(btc: number): number {
  return Math.round(btc * SATS_PER_BTC);
}

export function formatSats(sats: number): string {
  return sats.toLocaleString() + ' sats';
}

export function formatBtc(btc: number, decimals: number = 8): string {
  return btc.toFixed(decimals).replace(/\.?0+$/, '') + ' BTC';
}

export function formatUsd(usd: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(usd);
}

export function formatCompactUsd(usd: number): string {
  if (usd >= 1_000_000) {
    return '$' + (usd / 1_000_000).toFixed(2) + 'M';
  }
  if (usd >= 1_000) {
    return '$' + (usd / 1_000).toFixed(1) + 'K';
  }
  return formatUsd(usd);
}

export function calculateDaysHeld(dateAcquired: string): number {
  const acquired = new Date(dateAcquired);
  const now = new Date();
  const diffMs = now.getTime() - acquired.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function isDust(sats: number, dustThreshold: number = 10000): boolean {
  return sats < dustThreshold;
}

export function calculateCostBasis(
  purchases: { amountBtc: number; priceUsd: number }[]
): { avgCostPerBtc: number; totalCost: number; totalBtc: number } {
  const totalBtc = purchases.reduce((sum, p) => sum + p.amountBtc, 0);
  const totalCost = purchases.reduce((sum, p) => sum + p.amountBtc * p.priceUsd, 0);
  const avgCostPerBtc = totalBtc > 0 ? totalCost / totalBtc : 0;

  return { avgCostPerBtc, totalCost, totalBtc };
}

export function calculateGainLoss(
  totalBtc: number,
  totalCost: number,
  currentPriceUsd: number
): { currentValue: number; gainLoss: number; gainLossPercent: number } {
  const currentValue = totalBtc * currentPriceUsd;
  const gainLoss = currentValue - totalCost;
  const gainLossPercent = totalCost > 0 ? (gainLoss / totalCost) * 100 : 0;

  return { currentValue, gainLoss, gainLossPercent };
}

export function truncateTxid(txid: string, chars: number = 8): string {
  if (txid.length <= chars * 2 + 3) return txid;
  return `${txid.slice(0, chars)}...${txid.slice(-chars)}`;
}
