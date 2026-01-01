// API calls for public Bitcoin data (no sensitive info sent)

export interface FeeEstimates {
  fastestFee: number;
  halfHourFee: number;
  hourFee: number;
  economyFee: number;
  minimumFee: number;
}

export interface PriceData {
  usd: number;
  usd_24h_change?: number;
}

// Fetch current mempool fee estimates
export async function getFeeEstimates(): Promise<FeeEstimates> {
  try {
    const response = await fetch('https://mempool.space/api/v1/fees/recommended');
    if (!response.ok) throw new Error('Failed to fetch fees');
    return await response.json();
  } catch (error) {
    console.error('Error fetching fee estimates:', error);
    return {
      fastestFee: 0,
      halfHourFee: 0,
      hourFee: 0,
      economyFee: 0,
      minimumFee: 0,
    };
  }
}

// Fetch current BTC price
export async function getBtcPrice(): Promise<PriceData> {
  try {
    const response = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true'
    );
    if (!response.ok) throw new Error('Failed to fetch price');
    const data = await response.json();
    return {
      usd: data.bitcoin.usd,
      usd_24h_change: data.bitcoin.usd_24h_change,
    };
  } catch (error) {
    console.error('Error fetching BTC price:', error);
    return { usd: 0 };
  }
}

// Validate txid format
export function isValidTxid(txid: string): boolean {
  return /^[a-fA-F0-9]{64}$/.test(txid);
}
