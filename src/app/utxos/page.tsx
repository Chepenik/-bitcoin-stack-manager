"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { getUTXOs, addUTXO, deleteUTXO, parseCSV, UTXO } from "@/lib/storage";
import { formatSats, satsToBtc, formatBtc, formatUsd, calculateDaysHeld, isDust, truncateTxid } from "@/lib/bitcoin";
import { isValidTxid, getBtcPrice } from "@/lib/api";

export default function UTXOTracker() {
  const [utxos, setUtxos] = useState<UTXO[]>([]);
  const [price, setPrice] = useState<number>(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [csvDialogOpen, setCsvDialogOpen] = useState(false);
  const [form, setForm] = useState({
    txid: "",
    vout: "0",
    amountSats: "",
    dateAcquired: new Date().toISOString().split("T")[0],
    label: "",
  });
  const [csvText, setCsvText] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(() => {
    setUtxos(getUTXOs());
  }, []);

  useEffect(() => {
    loadData();
    getBtcPrice().then((p) => setPrice(p.usd));
  }, [loadData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.txid || !form.amountSats) {
      setError("TXID and amount are required");
      return;
    }

    if (form.txid && !isValidTxid(form.txid)) {
      setError("Invalid TXID format (should be 64 hex characters)");
      return;
    }

    const sats = parseInt(form.amountSats);
    if (isNaN(sats) || sats <= 0) {
      setError("Amount must be a positive number");
      return;
    }

    addUTXO({
      txid: form.txid,
      vout: parseInt(form.vout) || 0,
      amountSats: sats,
      dateAcquired: form.dateAcquired,
      label: form.label || undefined,
    });

    setForm({
      txid: "",
      vout: "0",
      amountSats: "",
      dateAcquired: new Date().toISOString().split("T")[0],
      label: "",
    });
    setDialogOpen(false);
    loadData();
  };

  const handleDelete = (id: string) => {
    deleteUTXO(id);
    loadData();
  };

  const handleCSVImport = () => {
    setError("");
    const parsed = parseCSV(csvText);
    if (parsed.length === 0) {
      setError("No valid UTXOs found in CSV");
      return;
    }

    let imported = 0;
    for (const utxo of parsed) {
      if (utxo.txid && utxo.amountSats && utxo.amountSats > 0) {
        addUTXO({
          txid: utxo.txid,
          vout: utxo.vout || 0,
          amountSats: utxo.amountSats,
          dateAcquired: utxo.dateAcquired || new Date().toISOString().split("T")[0],
          label: utxo.label,
        });
        imported++;
      }
    }

    setCsvText("");
    setCsvDialogOpen(false);
    loadData();
    alert(`Imported ${imported} UTXOs`);
  };

  const totalSats = utxos.reduce((sum, u) => sum + u.amountSats, 0);
  const dustCount = utxos.filter((u) => isDust(u.amountSats)).length;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">UTXO Tracker</h1>
          <p className="text-muted-foreground">
            Track your unspent transaction outputs for better coin control.
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={csvDialogOpen} onOpenChange={setCsvDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">Import CSV</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Import UTXOs from CSV</DialogTitle>
                <DialogDescription>
                  Paste CSV data with columns: txid, vout, amount (or sats), date, label
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <textarea
                  className="w-full h-40 p-2 rounded-md border border-input bg-background font-mono text-sm"
                  placeholder="txid,vout,amount,date,label&#10;abc123...,0,50000,2024-01-15,DCA purchase"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button onClick={handleCSVImport} className="w-full">
                  Import
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>Add UTXO</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New UTXO</DialogTitle>
                <DialogDescription>
                  Enter the details of your unspent transaction output.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="txid">Transaction ID</Label>
                  <Input
                    id="txid"
                    placeholder="64-character hex string"
                    value={form.txid}
                    onChange={(e) => setForm({ ...form, txid: e.target.value })}
                    className="font-mono text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="vout">Output Index (vout)</Label>
                    <Input
                      id="vout"
                      type="number"
                      min="0"
                      value={form.vout}
                      onChange={(e) => setForm({ ...form, vout: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount (sats)</Label>
                    <Input
                      id="amount"
                      type="number"
                      min="1"
                      placeholder="100000"
                      value={form.amountSats}
                      onChange={(e) => setForm({ ...form, amountSats: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="date">Date Acquired</Label>
                  <Input
                    id="date"
                    type="date"
                    value={form.dateAcquired}
                    onChange={(e) => setForm({ ...form, dateAcquired: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="label">Label (optional)</Label>
                  <Input
                    id="label"
                    placeholder="e.g., Swan DCA, Cold storage"
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                  />
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full">
                  Add UTXO
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total UTXOs</CardDescription>
            <CardTitle className="text-2xl">{utxos.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Balance</CardDescription>
            <CardTitle className="text-2xl">{formatBtc(satsToBtc(totalSats))}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{formatSats(totalSats)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Value (USD)</CardDescription>
            <CardTitle className="text-2xl">
              {price > 0 ? formatUsd(satsToBtc(totalSats) * price) : "..."}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Dust UTXOs</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              {dustCount}
              {dustCount > 0 && (
                <Badge variant="destructive" className="text-xs">Warning</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{"< 10k sats"}</p>
          </CardContent>
        </Card>
      </div>

      {/* UTXO Table */}
      <Card>
        <CardHeader>
          <CardTitle>Your UTXOs</CardTitle>
          <CardDescription>
            {utxos.length === 0
              ? "No UTXOs tracked yet. Add your first one above."
              : `Showing ${utxos.length} unspent outputs`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {utxos.length > 0 && (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>TXID</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead>Age</TableHead>
                    <TableHead>Label</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {utxos.map((utxo) => {
                    const days = calculateDaysHeld(utxo.dateAcquired);
                    const dust = isDust(utxo.amountSats);
                    return (
                      <TableRow key={utxo.id}>
                        <TableCell className="font-mono text-sm">
                          <div className="flex items-center gap-2">
                            {truncateTxid(utxo.txid)}:{utxo.vout}
                            {dust && (
                              <Badge variant="destructive" className="text-xs">
                                Dust
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{formatSats(utxo.amountSats)}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatBtc(satsToBtc(utxo.amountSats))}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {price > 0
                            ? formatUsd(satsToBtc(utxo.amountSats) * price)
                            : "..."}
                        </TableCell>
                        <TableCell>
                          <Badge variant={days >= 365 ? "default" : "secondary"}>
                            {days} days
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {utxo.label || "-"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(utxo.id)}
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

      {/* Tips */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="text-lg">UTXO Management Tips</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p><strong>Dust UTXOs (&lt;10k sats):</strong> These may cost more in fees to spend than they&apos;re worth. Consider consolidating during low-fee periods.</p>
          <p><strong>Coin Age:</strong> UTXOs held over 1 year may qualify for long-term capital gains tax treatment.</p>
          <p><strong>Privacy:</strong> Avoid combining UTXOs from different sources in a single transaction when possible.</p>
        </CardContent>
      </Card>
    </div>
  );
}
