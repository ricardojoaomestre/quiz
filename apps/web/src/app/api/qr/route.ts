import QRCode from "qrcode";
import { qrPayload } from "@/lib/qrPayload";

export async function GET(request: Request) {
  const data = qrPayload(new URL(request.url).searchParams.get("d"));
  if (!data) {
    return new Response("Pedido inválido.", { status: 400 });
  }
  const png = await QRCode.toBuffer(data, {
    type: "png",
    margin: 1,
    width: 512,
    errorCorrectionLevel: "M",
  });
  return new Response(new Uint8Array(png), {
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
