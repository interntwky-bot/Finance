import { useRef, useState } from "react";
import { FileText, ImageIcon, UploadCloud, X } from "lucide-react";
import { cn, formatFileSize } from "@/lib/utils";
import type { Receipt } from "@/types";

export const MAX_RECEIPT_BYTES = 2 * 1024 * 1024;
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,application/pdf";

export function readReceipt(file: File): Promise<Receipt> {
  return new Promise((resolve, reject) => {
    if (!ACCEPT.split(",").includes(file.type)) {
      reject(new Error("Use an image (PNG, JPG, WEBP) or a PDF."));
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      reject(new Error(`File is ${formatFileSize(file.size)}. Max size is 2 MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({ name: file.name, mimeType: file.type, size: file.size, url: String(reader.result) });
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

export function ReceiptPreview({ receipt, className }: { receipt: Receipt; className?: string }) {
  if (receipt.mimeType.startsWith("image/")) {
    return (
      <img
        src={receipt.url}
        alt={receipt.name}
        className={cn("max-h-[60vh] w-full rounded-xl border border-line bg-slate-50 object-contain", className)}
      />
    );
  }
  return (
    <object
      data={receipt.url}
      type="application/pdf"
      className={cn("h-[60vh] w-full rounded-xl border border-line", className)}
    >
      <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-slate-50 p-8 text-center text-sm text-muted">
        <FileText className="size-8 text-brand-500" />
        PDF preview isn’t supported in this browser.
        <a href={receipt.url} download={receipt.name} className="font-semibold text-brand-600 hover:underline">
          Download {receipt.name}
        </a>
      </div>
    </object>
  );
}

/** Drop-zone used inside the transaction form. */
export function ReceiptField({
  value,
  onChange,
}: {
  value?: Receipt;
  onChange: (r: Receipt | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setError(undefined);
    try {
      onChange(await readReceipt(file));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (value) {
    const isImage = value.mimeType.startsWith("image/");
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-slate-50/60 p-2.5">
        {isImage ? (
          <img src={value.url} alt="" className="size-12 rounded-lg border border-line object-cover" />
        ) : (
          <span className="grid size-12 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <FileText className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{value.name}</p>
          <p className="text-xs text-muted">{formatFileSize(value.size)}</p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50"
        >
          Replace
        </button>
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-red-600"
          aria-label="Remove receipt"
        >
          <X className="size-4" />
        </button>
        <input ref={inputRef} type="file" accept={ACCEPT} hidden onChange={(e) => handleFile(e.target.files?.[0])} />
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl border border-dashed px-4 py-3 text-left transition-colors",
          dragging ? "border-brand-400 bg-brand-50" : "border-slate-300 hover:border-brand-300 hover:bg-brand-50/40",
        )}
      >
        <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
          <UploadCloud className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-ink">
            Upload receipt <span className="font-normal text-muted">(optional)</span>
          </span>
          <span className="flex items-center gap-1 text-xs text-muted">
            <ImageIcon className="size-3" /> PNG, JPG or PDF · up to 2 MB
          </span>
        </span>
      </button>
      <input ref={inputRef} type="file" accept={ACCEPT} hidden onChange={(e) => handleFile(e.target.files?.[0])} />
      {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
