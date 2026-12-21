/** Small export helpers shared by the app (and unit-tested in Node). */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 4000);
}

/**
 * Minimal single-image PDF writer, used only if jsPDF throws. Embeds one
 * JPEG XObject at the exact page size in points (mm × 72 / 25.4), so
 * 100% print scale is exact.
 */
export function makePdfBlob(
  jpegDataUrl: string,
  imgW: number,
  imgH: number,
  wMM: number,
  hMM: number,
): Blob {
  const bin = atob(jpegDataUrl.split(',')[1] ?? '');
  const wPt = ((wMM * 72) / 25.4).toFixed(2);
  const hPt = ((hMM * 72) / 25.4).toFixed(2);
  const content = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q`;
  const parts: Array<{ head: string; binary: string | null }> = [
    { head: '<< /Type /Catalog /Pages 2 0 R >>', binary: null },
    { head: '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', binary: null },
    {
      head: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
      binary: null,
    },
    {
      head: `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>`,
      binary: bin,
    },
    { head: `<< /Length ${content.length} >>\nstream\n${content}\nendstream`, binary: null },
  ];
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets = [0];
  parts.forEach((p, i) => {
    offsets[i + 1] = out.length;
    out += `${i + 1} 0 obj\n${p.head}\n`;
    if (p.binary !== null) out += `stream\n${p.binary}\nendstream\n`;
    out += 'endobj\n';
  });
  const xrefPos = out.length;
  const n = parts.length + 1;
  out += `xref\n0 ${n}\n0000000000 65535 f \n`;
  for (let i = 1; i < n; i++) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  const bytes = new Uint8Array(out.length);
  for (let j = 0; j < out.length; j++) bytes[j] = out.charCodeAt(j) & 0xff;
  return new Blob([bytes], { type: 'application/pdf' });
}
