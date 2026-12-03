/** Opens the print views (`/print/*`) in a sized pop-up; each page calls `window.print()` itself. */
export function usePrintWindow() {
  function openWindow(path: string, width: number, height: number) {
    window.open(path, '_blank', `noopener,width=${width},height=${height}`)
  }

  return {
    /** 80 mm receipt; `reprint` stamps it as a reprint. */
    receipt: (id: number, options: { reprint?: boolean } = {}) => openWindow(`/print/receipt/${id}${options.reprint ? '?reprint=1' : ''}`, 420, 720),
    /** A4 sales invoice. */
    invoice: (id: number) => openWindow(`/print/invoice/${id}`, 420, 720),
    /** Customer statement of account. */
    statement: (id: number) => openWindow(`/print/statement/${id}`, 900, 900),
    /** Product barcode sticker (50 × 30 mm), copies chosen on the page. */
    label: (id: number) => openWindow(`/print/label/${id}`, 480, 560)
  }
}
