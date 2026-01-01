// Local storage helpers for privacy-first data persistence

export interface UTXO {
  id: string;
  txid: string;
  vout: number;
  amountSats: number;
  dateAcquired: string;
  label?: string;
}

export interface Purchase {
  id: string;
  date: string;
  amountBtc: number;
  priceUsd: number;
  source?: string;
}

export interface SecurityAnswers {
  [questionId: string]: boolean;
}

const STORAGE_KEYS = {
  UTXOS: 'btc_stack_utxos',
  PURCHASES: 'btc_stack_purchases',
  SECURITY: 'btc_stack_security',
} as const;

// Generate unique IDs
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// UTXO Storage
export function getUTXOs(): UTXO[] {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.UTXOS);
  return data ? JSON.parse(data) : [];
}

export function saveUTXOs(utxos: UTXO[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.UTXOS, JSON.stringify(utxos));
}

export function addUTXO(utxo: Omit<UTXO, 'id'>): UTXO {
  const utxos = getUTXOs();
  const newUtxo = { ...utxo, id: generateId() };
  utxos.push(newUtxo);
  saveUTXOs(utxos);
  return newUtxo;
}

export function deleteUTXO(id: string): void {
  const utxos = getUTXOs().filter(u => u.id !== id);
  saveUTXOs(utxos);
}

// Purchase Storage
export function getPurchases(): Purchase[] {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEYS.PURCHASES);
  return data ? JSON.parse(data) : [];
}

export function savePurchases(purchases: Purchase[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.PURCHASES, JSON.stringify(purchases));
}

export function addPurchase(purchase: Omit<Purchase, 'id'>): Purchase {
  const purchases = getPurchases();
  const newPurchase = { ...purchase, id: generateId() };
  purchases.push(newPurchase);
  savePurchases(purchases);
  return newPurchase;
}

export function deletePurchase(id: string): void {
  const purchases = getPurchases().filter(p => p.id !== id);
  savePurchases(purchases);
}

// Security Answers Storage
export function getSecurityAnswers(): SecurityAnswers {
  if (typeof window === 'undefined') return {};
  const data = localStorage.getItem(STORAGE_KEYS.SECURITY);
  return data ? JSON.parse(data) : {};
}

export function saveSecurityAnswers(answers: SecurityAnswers): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.SECURITY, JSON.stringify(answers));
}

// CSV Import Helper for UTXOs
export function parseCSV(csvText: string): Partial<UTXO>[] {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].toLowerCase().split(',').map(h => h.trim());
  const results: Partial<UTXO>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] || '';
    });

    results.push({
      txid: obj.txid || obj.tx_id || obj.transaction_id || '',
      vout: parseInt(obj.vout || obj.output_index || '0') || 0,
      amountSats: parseInt(obj.amount || obj.sats || obj.amount_sats || '0') || 0,
      dateAcquired: obj.date || obj.date_acquired || new Date().toISOString().split('T')[0],
      label: obj.label || obj.note || '',
    });
  }

  return results;
}

// Purchase CSV Import Types
export interface ParsedPurchase {
  date: string;
  amountBtc: number;
  priceUsd: number;
  source: string;
}

export interface ParseResult {
  purchases: ParsedPurchase[];
  format: string;
  errors: string[];
  skipped: number;
}

type CSVFormat = 'swan-trades' | 'swan-transfers' | 'generic' | 'unknown';

// Detect CSV format from headers
function detectCSVFormat(firstLine: string, headers: string[]): CSVFormat {
  const headerStr = headers.join(',').toLowerCase();

  // Swan Trades: Date,Received Quantity,Received Currency,Sent Quantity,...
  if (headerStr.includes('received quantity') && headerStr.includes('sent quantity')) {
    return 'swan-trades';
  }

  // Swan Transfers: Event,Date,Timezone,Status,Transaction ID,...
  // Also check if first line contains company info (non-header)
  if (headerStr.includes('event') && headerStr.includes('unit count') && headerStr.includes('btc price')) {
    return 'swan-transfers';
  }

  // Check if first line looks like Swan company header
  if (firstLine.toLowerCase().includes('swan bitcoin') || firstLine.toLowerCase().includes('electric solidus')) {
    return 'swan-transfers';
  }

  // Generic detection for common column names
  if (headerStr.includes('date') && (headerStr.includes('amount') || headerStr.includes('btc') || headerStr.includes('quantity'))) {
    return 'generic';
  }

  return 'unknown';
}

// Parse CSV respecting quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// Parse Swan Trades CSV format
function parseSwanTrades(lines: string[], headers: string[]): ParseResult {
  const purchases: ParsedPurchase[] = [];
  const errors: string[] = [];
  let skipped = 0;

  // Find column indices
  const dateIdx = headers.findIndex(h => h === 'date');
  const receivedQtyIdx = headers.findIndex(h => h === 'received quantity');
  const receivedCurrIdx = headers.findIndex(h => h === 'received currency');
  const sentQtyIdx = headers.findIndex(h => h === 'sent quantity');

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < headers.length) continue;

    // Only process BTC purchases
    const receivedCurrency = values[receivedCurrIdx]?.toUpperCase();
    if (receivedCurrency !== 'BTC') {
      skipped++;
      continue;
    }

    const amountBtc = parseFloat(values[receivedQtyIdx]);
    const sentUsd = parseFloat(values[sentQtyIdx]);

    if (isNaN(amountBtc) || amountBtc <= 0 || isNaN(sentUsd) || sentUsd <= 0) {
      skipped++;
      continue;
    }

    // Parse date: MM/DD/YYYY HH:MM:SS -> YYYY-MM-DD
    const dateStr = values[dateIdx];
    const dateParts = dateStr.split(' ')[0].split('/');
    let formattedDate = dateStr;
    if (dateParts.length === 3) {
      const [month, day, year] = dateParts;
      formattedDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }

    // Calculate price per BTC
    const priceUsd = sentUsd / amountBtc;

    purchases.push({
      date: formattedDate,
      amountBtc,
      priceUsd,
      source: 'Swan',
    });
  }

  return { purchases, format: 'Swan Trades', errors, skipped };
}

// Parse Swan Transfers CSV format
function parseSwanTransfers(lines: string[], startIdx: number): ParseResult {
  const purchases: ParsedPurchase[] = [];
  const errors: string[] = [];
  let skipped = 0;

  // Get headers from the correct line
  const headers = parseCSVLine(lines[startIdx]).map(h => h.toLowerCase().trim());

  // Find column indices
  const eventIdx = headers.findIndex(h => h === 'event');
  const dateIdx = headers.findIndex(h => h === 'date');
  const unitCountIdx = headers.findIndex(h => h === 'unit count');
  const assetTypeIdx = headers.findIndex(h => h === 'asset type');
  const btcPriceIdx = headers.findIndex(h => h === 'btc price');

  for (let i = startIdx + 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < 5) continue;

    // Only process purchase events for BTC
    const event = values[eventIdx]?.toLowerCase();
    const assetType = values[assetTypeIdx]?.toUpperCase();

    if (event !== 'purchase' || assetType !== 'BTC') {
      skipped++;
      continue;
    }

    const amountBtc = parseFloat(values[unitCountIdx]);
    const priceUsd = parseFloat(values[btcPriceIdx]);

    if (isNaN(amountBtc) || amountBtc <= 0 || isNaN(priceUsd) || priceUsd <= 0) {
      skipped++;
      continue;
    }

    // Parse date: YYYY-MM-DD HH:MM:SS+00 -> YYYY-MM-DD
    const dateStr = values[dateIdx];
    const formattedDate = dateStr.split(' ')[0];

    purchases.push({
      date: formattedDate,
      amountBtc,
      priceUsd,
      source: 'Swan',
    });
  }

  return { purchases, format: 'Swan Transfers', errors, skipped };
}

// Parse generic CSV format
function parseGenericCSV(lines: string[], headers: string[]): ParseResult {
  const purchases: ParsedPurchase[] = [];
  const errors: string[] = [];
  let skipped = 0;

  // Find likely column indices
  const dateIdx = headers.findIndex(h =>
    h.includes('date') || h.includes('time')
  );
  const amountIdx = headers.findIndex(h =>
    h.includes('amount') || h.includes('quantity') || h.includes('btc') || h.includes('bitcoin')
  );
  const priceIdx = headers.findIndex(h =>
    h.includes('price') || h.includes('rate')
  );
  const totalIdx = headers.findIndex(h =>
    h.includes('total') || h.includes('usd') || h.includes('cost')
  );

  if (dateIdx === -1 || amountIdx === -1) {
    errors.push('Could not detect date or amount columns');
    return { purchases, format: 'Unknown', errors, skipped };
  }

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < headers.length) continue;

    const amountBtc = parseFloat(values[amountIdx]);
    if (isNaN(amountBtc) || amountBtc <= 0) {
      skipped++;
      continue;
    }

    let priceUsd = 0;
    if (priceIdx !== -1) {
      priceUsd = parseFloat(values[priceIdx]);
    } else if (totalIdx !== -1) {
      const total = parseFloat(values[totalIdx]);
      priceUsd = total / amountBtc;
    }

    if (isNaN(priceUsd) || priceUsd <= 0) {
      skipped++;
      continue;
    }

    // Try to parse date
    let formattedDate = values[dateIdx];
    // Handle various date formats
    if (formattedDate.includes('/')) {
      const parts = formattedDate.split(' ')[0].split('/');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          formattedDate = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        } else {
          formattedDate = `${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
        }
      }
    } else if (formattedDate.includes('-')) {
      formattedDate = formattedDate.split(' ')[0].split('+')[0];
    }

    purchases.push({
      date: formattedDate,
      amountBtc,
      priceUsd,
      source: 'Import',
    });
  }

  return { purchases, format: 'Generic CSV', errors, skipped };
}

// Main CSV parsing function for purchases
export function parsePurchaseCSV(csvText: string): ParseResult {
  const lines = csvText.trim().split('\n').filter(l => l.trim());

  if (lines.length < 2) {
    return { purchases: [], format: 'Unknown', errors: ['File is empty or has no data rows'], skipped: 0 };
  }

  // Check if first line is company info (Swan Transfers has this)
  const firstLine = lines[0];
  let headerLineIdx = 0;

  // Swan Transfers has company info on first two lines
  if (firstLine.toLowerCase().includes('swan bitcoin') ||
      firstLine.toLowerCase().includes('electric solidus') ||
      firstLine.toLowerCase().includes('phone:') ||
      !firstLine.includes(',')) {
    // Skip to actual header line
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      const line = lines[i].toLowerCase();
      if (line.includes('event') || line.includes('date,received')) {
        headerLineIdx = i;
        break;
      }
    }
  }

  const headers = parseCSVLine(lines[headerLineIdx]).map(h => h.toLowerCase().trim());
  const format = detectCSVFormat(firstLine, headers);

  switch (format) {
    case 'swan-trades':
      return parseSwanTrades(lines, headers);
    case 'swan-transfers':
      return parseSwanTransfers(lines, headerLineIdx);
    case 'generic':
      return parseGenericCSV(lines.slice(headerLineIdx), headers);
    default:
      return {
        purchases: [],
        format: 'Unknown',
        errors: ['Could not detect CSV format. Expected Swan Trades or Transfers format.'],
        skipped: 0
      };
  }
}

// Bulk add purchases
export function addPurchases(purchases: Omit<Purchase, 'id'>[]): number {
  const existing = getPurchases();
  const newPurchases = purchases.map(p => ({ ...p, id: generateId() }));
  savePurchases([...existing, ...newPurchases]);
  return newPurchases.length;
}
