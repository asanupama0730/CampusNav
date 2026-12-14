import QRCode from "qrcode";

export function campusAppUrl(value, publicUrl = process.env.APP_PUBLIC_URL) {
  if (!publicUrl) return null;
  const url = new URL(publicUrl);
  if (value) url.searchParams.set("start", value);
  return url.toString();
}

export async function generateQr(value, format = "svg", publicUrl) {
  const url = campusAppUrl(value, publicUrl);
  if (!url) return { error: "APP_PUBLIC_URL is not configured" };
  if (format === "png") {
    const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2 });
    return { url, format, dataUrl };
  }
  const svg = await QRCode.toString(url, { type: "svg", margin: 2 });
  return { url, format: "svg", svg };
}
