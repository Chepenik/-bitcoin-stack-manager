"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getPurchases, addPurchase, deletePurchase, Purchase, parsePurchaseCSV, addPurchases, ParseResult, ParsedPurchase } from "@/lib/storage";
import { formatBtc, formatUsd, btcToSats, formatSats, calculateCostBasis, calculateGainLoss } from "@/lib/bitcoin";
import { getBtcPrice } from "@/lib/api";

export default function CostBasisPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [price, setPrice] = useState<number>(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [csvDialogOpen, setCsvDialogOpen] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    amountBtc: "",
    priceUsd: "",
    source: "",
  });
  const [error, setError] = useState("");

  // CSV Import State
  const [isDragging, setIsDragging] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(() => {
    const data = getPurchases();
    // Sort by date descending
    data.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    setPurchases(data);
  }, []);

  useEffect(() => {
    loadData();
    getBtcPrice().then((p) => setPrice(p.usd));
  }, [loadData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const amount = parseFloat(form.amountBtc);
    const pricePerBtc = parseFloat(form.priceUsd);

    if (isNaN(amount) || amount <= 0) {
      setError("Please enter a valid BTC amount");
      return;
    }

    if (isNaN(pricePerBtc) || pricePerBtc <= 0) {
      setError("Please enter a valid price per BTC");
      return;
    }

    addPurchase({
      date: form.date,
      amountBtc: amount,
      priceUsd: pricePerBtc,
      source: form.source || undefined,
    });

    setForm({
      date: new Date().toISOString().split("T")[0],
      amountBtc: "",
      priceUsd: "",
      source: "",
    });
    setDialogOpen(false);
    loadData();
  };

  const handleDelete = (id: string) => {
    deletePurchase(id);
    loadData();
  };

  // CSV Import Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processFile = (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setParseResult({
        purchases: [],
        format: 'Error',
        errors: ['Please upload a CSV file'],
        skipped: 0,
      });
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const result = parsePurchaseCSV(text);
      setParseResult(result);
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file) {
      processFile(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleImport = () => {
    if (!parseResult || parseResult.purchases.length === 0) return;

    setImporting(true);
    const count = addPurchases(parseResult.purchases);
    setImporting(false);
    setCsvDialogOpen(false);
    setParseResult(null);
    setFileName("");
    loadData();
  };

  const resetImport = () => {
    setParseResult(null);
    setFileName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const { avgCostPerBtc, totalCost, totalBtc } = calculateCostBasis(purchases);
  const { currentValue, gainLoss, gainLossPercent } = calculateGainLoss(
    totalBtc,
    totalCost,
    price
  );

  // Calculate running totals for chart-like visualization
  const purchasesByMonth = purchases.reduce((acc, p) => {
    const month = p.date.substring(0, 7); // YYYY-MM
    if (!acc[month]) {
      acc[month] = { btc: 0, cost: 0 };
    }
    acc[month].btc += p.amountBtc;
    acc[month].cost += p.amountBtc * p.priceUsd;
    return acc;
  }, {} as Record<string, { btc: number; cost: number }>);

  const monthlyData = Object.entries(purchasesByMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({ month, ...data }));

  // Calculate preview totals
  const previewTotals = parseResult?.purchases.reduce(
    (acc, p) => ({
      btc: acc.btc + p.amountBtc,
      cost: acc.cost + p.amountBtc * p.priceUsd,
    }),
    { btc: 0, cost: 0 }
  ) || { btc: 0, cost: 0 };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Cost Basis Calculator</h1>
          <p className="text-muted-foreground">
            Track your purchases to calculate average cost basis and gains.
          </p>
        </div>
        <div className="flex gap-2">
          {/* CSV Import Dialog */}
          <Dialog open={csvDialogOpen} onOpenChange={(open) => {
            setCsvDialogOpen(open);
            if (!open) resetImport();
          }}>
            <DialogTrigger asChild>
              <Button variant="outline">Import CSV</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Import Purchases from CSV</DialogTitle>
                <DialogDescription>
                  Upload a CSV file from Swan or other exchanges to import your purchase history.
                </DialogDescription>
              </DialogHeader>

              {!parseResult ? (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`
                    border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer
                    ${isDragging ? 'border-primary bg-primary/10' : 'border-muted-foreground/25 hover:border-primary/50'}
                  `}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <div className="space-y-2">
                    <div className="text-4xl">📄</div>
                    <p className="font-medium">
                      {isDragging ? 'Drop your CSV file here' : 'Drag & drop your CSV file here'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      or click to browse
                    </p>
                    <div className="pt-4 text-xs text-muted-foreground">
                      <p>Supported formats:</p>
                      <p>Swan Trades, Swan Transfers, and other common CSV formats</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Info */}
                  <div className="flex items-center justify-between rounded-lg bg-accent/30 p-3">
                    <div>
                      <p className="font-medium">{fileName}</p>
                      <p className="text-sm text-muted-foreground">
                        Detected format: <Badge variant="outline">{parseResult.format}</Badge>
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={resetImport}>
                      Change file
                    </Button>
                  </div>

                  {/* Errors */}
                  {parseResult.errors.length > 0 && (
                    <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3">
                      <p className="font-medium text-destructive">Errors:</p>
                      <ul className="text-sm text-destructive list-disc list-inside">
                        {parseResult.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Summary */}
                  {parseResult.purchases.length > 0 && (
                    <>
                      <div className="grid grid-cols-3 gap-4 text-center">
                        <div className="rounded-lg bg-accent/50 p-3">
                          <p className="text-2xl font-bold">{parseResult.purchases.length}</p>
                          <p className="text-xs text-muted-foreground">Purchases found</p>
                        </div>
                        <div className="rounded-lg bg-accent/50 p-3">
                          <p className="text-2xl font-bold">{formatBtc(previewTotals.btc)}</p>
                          <p className="text-xs text-muted-foreground">Total BTC</p>
                        </div>
                        <div className="rounded-lg bg-accent/50 p-3">
                          <p className="text-2xl font-bold">{formatUsd(previewTotals.cost)}</p>
                          <p className="text-xs text-muted-foreground">Total invested</p>
                        </div>
                      </div>

                      {parseResult.skipped > 0 && (
                        <p className="text-sm text-muted-foreground text-center">
                          {parseResult.skipped} rows skipped (non-BTC purchases, deposits, fees, etc.)
                        </p>
                      )}

                      {/* Preview Table */}
                      <div className="rounded-md border max-h-64 overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Amount</TableHead>
                              <TableHead>Price/BTC</TableHead>
                              <TableHead>Total</TableHead>
                              <TableHead>Source</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {parseResult.purchases.slice(0, 50).map((p, i) => (
                              <TableRow key={i}>
                                <TableCell className="text-sm">{p.date}</TableCell>
                                <TableCell className="text-sm">{formatBtc(p.amountBtc)}</TableCell>
                                <TableCell className="text-sm">{formatUsd(p.priceUsd)}</TableCell>
                                <TableCell className="text-sm">{formatUsd(p.amountBtc * p.priceUsd)}</TableCell>
                                <TableCell className="text-sm text-muted-foreground">{p.source}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        {parseResult.purchases.length > 50 && (
                          <p className="text-center text-sm text-muted-foreground py-2">
                            Showing first 50 of {parseResult.purchases.length} purchases
                          </p>
                        )}
                      </div>

                      {/* Import Button */}
                      <Button
                        onClick={handleImport}
                        disabled={importing}
                        className="w-full"
                        size="lg"
                      >
                        {importing ? 'Importing...' : `Import ${parseResult.purchases.length} Purchases`}
                      </Button>
                    </>
                  )}

                  {parseResult.purchases.length === 0 && parseResult.errors.length === 0 && (
                    <div className="text-center py-4 text-muted-foreground">
                      <p>No purchases found in this file.</p>
                      <p className="text-sm">Make sure the file contains BTC purchase data.</p>
                    </div>
                  )}
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Add Purchase Dialog */}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>Add Purchase</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Log a Purchase</DialogTitle>
                <DialogDescription>
                  Record a Bitcoin purchase to track your cost basis.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="date">Purchase Date</Label>
                  <Input
                    id="date"
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount (BTC)</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.00000001"
                      min="0"
                      placeholder="0.001"
                      value={form.amountBtc}
                      onChange={(e) => setForm({ ...form, amountBtc: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="price">Price per BTC (USD)</Label>
                    <Input
                      id="price"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="45000"
                      value={form.priceUsd}
                      onChange={(e) => setForm({ ...form, priceUsd: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="source">Source (optional)</Label>
                  <Input
                    id="source"
                    placeholder="e.g., Swan, Coinbase, Strike"
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                  />
                </div>
                {form.amountBtc && form.priceUsd && (
                  <div className="rounded-lg bg-accent/50 p-3">
                    <p className="text-sm text-muted-foreground">Total cost for this purchase:</p>
                    <p className="font-semibold">
                      {formatUsd(parseFloat(form.amountBtc) * parseFloat(form.priceUsd))}
                    </p>
                  </div>
                )}
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full">
                  Add Purchase
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Stack</CardDescription>
            <CardTitle className="text-2xl">{formatBtc(totalBtc)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {formatSats(btcToSats(totalBtc))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Invested</CardDescription>
            <CardTitle className="text-2xl">{formatUsd(totalCost)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              across {purchases.length} purchases
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Cost Basis</CardDescription>
            <CardTitle className="text-2xl">
              {avgCostPerBtc > 0 ? formatUsd(avgCostPerBtc) : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">per BTC</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unrealized Gain/Loss</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              {price > 0 ? (
                <>
                  {formatUsd(Math.abs(gainLoss))}
                  <Badge variant={gainLoss >= 0 ? "default" : "destructive"}>
                    {gainLoss >= 0 ? "+" : "-"}{Math.abs(gainLossPercent).toFixed(1)}%
                  </Badge>
                </>
              ) : (
                "..."
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Current value: {price > 0 ? formatUsd(currentValue) : "..."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Summary */}
      {monthlyData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Monthly DCA Summary</CardTitle>
            <CardDescription>Your Bitcoin accumulation by month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {monthlyData.slice(-6).reverse().map((data) => {
                const avgPrice = data.cost / data.btc;
                return (
                  <div key={data.month} className="flex items-center justify-between rounded-lg bg-accent/30 p-3">
                    <div>
                      <p className="font-medium">{data.month}</p>
                      <p className="text-sm text-muted-foreground">
                        Avg price: {formatUsd(avgPrice)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{formatBtc(data.btc)}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatUsd(data.cost)} invested
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Purchase History */}
      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
          <CardDescription>
            {purchases.length === 0
              ? "No purchases logged yet. Add your first one above."
              : `Showing ${purchases.length} purchases`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {purchases.length > 0 && (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Price/BTC</TableHead>
                    <TableHead>Total Cost</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Current Value</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchases.map((purchase) => {
                    const purchaseCost = purchase.amountBtc * purchase.priceUsd;
                    const currentVal = purchase.amountBtc * price;
                    const gain = currentVal - purchaseCost;
                    return (
                      <TableRow key={purchase.id}>
                        <TableCell>{purchase.date}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{formatBtc(purchase.amountBtc)}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatSats(btcToSats(purchase.amountBtc))}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>{formatUsd(purchase.priceUsd)}</TableCell>
                        <TableCell>{formatUsd(purchaseCost)}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {purchase.source || "-"}
                        </TableCell>
                        <TableCell>
                          {price > 0 ? (
                            <div>
                              <p>{formatUsd(currentVal)}</p>
                              <Badge
                                variant={gain >= 0 ? "default" : "destructive"}
                                className="text-xs"
                              >
                                {gain >= 0 ? "+" : ""}{formatUsd(gain)}
                              </Badge>
                            </div>
                          ) : (
                            "..."
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(purchase.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tax Tips */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-lg">Cost Basis Methods</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            <strong>This calculator uses average cost basis.</strong> Other methods include:
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li><strong>FIFO (First In, First Out):</strong> Oldest coins sold first</li>
            <li><strong>LIFO (Last In, First Out):</strong> Newest coins sold first</li>
            <li><strong>HIFO (Highest In, First Out):</strong> Highest cost coins sold first (minimizes gains)</li>
          </ul>
          <p className="pt-2">
            Consult a tax professional for advice on which method is best for your situation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
