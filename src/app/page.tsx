"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getBtcPrice, getFeeEstimates, FeeEstimates, PriceData } from "@/lib/api";
import { getUTXOs, getPurchases } from "@/lib/storage";
import { satsToBtc, formatBtc, formatUsd, formatSats, calculateCostBasis, calculateGainLoss } from "@/lib/bitcoin";

export default function Dashboard() {
  const [price, setPrice] = useState<PriceData | null>(null);
  const [fees, setFees] = useState<FeeEstimates | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalSats: 0,
    utxoCount: 0,
    purchaseCount: 0,
    avgCostBasis: 0,
    totalCost: 0,
  });

  useEffect(() => {
    async function fetchData() {
      const [priceData, feeData] = await Promise.all([
        getBtcPrice(),
        getFeeEstimates(),
      ]);
      setPrice(priceData);
      setFees(feeData);
      setLoading(false);
    }

    // Load local data
    const utxos = getUTXOs();
    const purchases = getPurchases();
    const totalSats = utxos.reduce((sum, u) => sum + u.amountSats, 0);
    const { avgCostPerBtc, totalCost } = calculateCostBasis(purchases);

    setStats({
      totalSats,
      utxoCount: utxos.length,
      purchaseCount: purchases.length,
      avgCostBasis: avgCostPerBtc,
      totalCost,
    });

    fetchData();
    // Refresh every 60 seconds
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, []);

  const totalBtc = satsToBtc(stats.totalSats);
  const currentValue = price?.usd ? totalBtc * price.usd : 0;
  const { gainLoss, gainLossPercent } = calculateGainLoss(
    totalBtc,
    stats.totalCost,
    price?.usd || 0
  );

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">
          Your Bitcoin stack at a glance. All data stored locally.
        </p>
      </div>

      {/* Price & Fees */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>BTC Price</CardDescription>
            <CardTitle className="text-2xl">
              {loading ? "..." : price?.usd ? formatUsd(price.usd) : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {price?.usd_24h_change !== undefined && (
              <Badge variant={price.usd_24h_change >= 0 ? "default" : "destructive"}>
                {price.usd_24h_change >= 0 ? "+" : ""}
                {price.usd_24h_change.toFixed(2)}% 24h
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Your Stack</CardDescription>
            <CardTitle className="text-2xl">
              {formatBtc(totalBtc)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {formatSats(stats.totalSats)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Current Value</CardDescription>
            <CardTitle className="text-2xl">
              {loading ? "..." : formatUsd(currentValue)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.totalCost > 0 && (
              <Badge variant={gainLoss >= 0 ? "default" : "destructive"}>
                {gainLoss >= 0 ? "+" : ""}{formatUsd(gainLoss)} ({gainLossPercent >= 0 ? "+" : ""}{gainLossPercent.toFixed(1)}%)
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Cost Basis</CardDescription>
            <CardTitle className="text-2xl">
              {stats.avgCostBasis > 0 ? formatUsd(stats.avgCostBasis) : "N/A"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              per BTC
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Mempool Fees */}
      <Card>
        <CardHeader>
          <CardTitle>Mempool Fee Estimates</CardTitle>
          <CardDescription>Current recommended fees from mempool.space</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : fees ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
              <div className="rounded-lg bg-accent/50 p-4">
                <p className="text-sm text-muted-foreground">Next Block</p>
                <p className="text-xl font-semibold">{fees.fastestFee} sat/vB</p>
              </div>
              <div className="rounded-lg bg-accent/50 p-4">
                <p className="text-sm text-muted-foreground">30 min</p>
                <p className="text-xl font-semibold">{fees.halfHourFee} sat/vB</p>
              </div>
              <div className="rounded-lg bg-accent/50 p-4">
                <p className="text-sm text-muted-foreground">1 hour</p>
                <p className="text-xl font-semibold">{fees.hourFee} sat/vB</p>
              </div>
              <div className="rounded-lg bg-accent/50 p-4">
                <p className="text-sm text-muted-foreground">Economy</p>
                <p className="text-xl font-semibold">{fees.economyFee} sat/vB</p>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">Failed to load fee data</p>
          )}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">UTXOs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.utxoCount}</p>
            <p className="text-sm text-muted-foreground">
              {stats.utxoCount === 0 ? "Add UTXOs to start tracking" : "coins tracked"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Purchases</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{stats.purchaseCount}</p>
            <p className="text-sm text-muted-foreground">
              {stats.purchaseCount === 0 ? "Add purchases for cost basis" : "transactions logged"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Total Invested</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {stats.totalCost > 0 ? formatUsd(stats.totalCost) : "$0"}
            </p>
            <p className="text-sm text-muted-foreground">
              across all purchases
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Privacy Notice */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <span>🔒</span> Privacy First
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>
            This app runs entirely in your browser. Your UTXOs, purchases, and financial data never leave your device.
            Only public data (BTC price, mempool fees) is fetched from external APIs.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
