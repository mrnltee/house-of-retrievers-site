"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/**
 * Email previews show the sample pass QR drawn in the browser, so the preview
 * doesn't depend on loading the live /api/pass-qr picture (which some browsers
 * and blockers refuse inside the sandboxed preview frame). Real emails keep
 * the hosted picture: email apps can't show a data: image.
 */
export function usePreviewQr(code) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(`preview-${code}`, { width: 400, margin: 1 }).then((url) => { if (live) setSrc(url); }).catch(() => null);
    return () => { live = false; };
  }, [code]);
  return (html) => (src ? html.replace(/https:\/\/[^"]*\/api\/pass-qr\/[A-Z0-9]+(?:\?tone=comp)?/g, src) : html);
}
