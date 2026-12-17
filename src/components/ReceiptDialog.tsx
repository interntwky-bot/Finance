import { useEffect, useState } from "react";
import { Download, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ReceiptField, ReceiptPreview } from "@/components/ReceiptField";
import { formatDate } from "@/lib/dates";
import { formatFileSize, formatLKR } from "@/lib/utils";
import { useFinance } from "@/store/FinanceContext";
import { useUI } from "@/store/UIContext";
import type { Receipt } from "@/types";

export function ReceiptDialog() {
  const { transactions, updateTransaction, getReceiptUrl } = useFinance();
  const { receiptTxId, closeReceipt, toast } = useUI();
  const tx = transactions.find((t) => t.id === receiptTxId);
  const receipt = tx?.receipt;
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Stored files use short-lived signed URLs, so fetch a fresh one on open.
  useEffect(() => {
    setUrl(null);
    if (!receipt) return;
    let cancelled = false;
    getReceiptUrl(receipt)
      .then((u) => !cancelled && setUrl(u))
      .catch((e: Error) => {
        if (cancelled) return;
        toast(e.message, "error");
        setUrl(receipt.url || null);
      });
    return () => {
      cancelled = true;
    };
  }, [receipt, getReceiptUrl, toast]);

  const save = async (next: Receipt | undefined) => {
    if (!tx) return;
    setBusy(true);
    try {
      await updateTransaction(tx.id, { receipt: next });
      toast(next ? "Receipt attached" : "Receipt removed");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={!!tx}
      onClose={closeReceipt}
      className="sm:max-w-2xl"
      title="Receipt"
      description={tx ? `${tx.description} · ${formatLKR(tx.amount)} · ${formatDate(tx.date)}` : undefined}
      footer={
        receipt ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => save(undefined)} className="text-red-600 hover:bg-red-50 sm:mr-auto">
              <Trash2 /> Remove
            </Button>
            {url && (
              <a
                href={url}
                download={receipt.name}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-snow hover:bg-brand-700"
              >
                <Download className="size-4" /> Download
              </a>
            )}
          </>
        ) : undefined
      }
    >
      {busy ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted">
          <Loader2 className="size-4 animate-spin" /> Saving…
        </div>
      ) : receipt ? (
        <div className="space-y-3">
          {url ? (
            <ReceiptPreview receipt={{ ...receipt, url }} />
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-line bg-slate-50 py-16 text-sm text-muted">
              <Loader2 className="size-4 animate-spin" /> Loading receipt…
            </div>
          )}
          <p className="text-xs text-muted">
            {receipt.name} · {formatFileSize(receipt.size)}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">No receipt attached yet. Upload an image or PDF.</p>
          <ReceiptField value={undefined} onChange={(r) => r && save(r)} />
        </div>
      )}
    </Dialog>
  );
}
