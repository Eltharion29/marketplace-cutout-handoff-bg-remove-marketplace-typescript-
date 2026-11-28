import { z } from "zod";

const canonicalCapability = "image.background_remove";

const listingRequest = z.object({
  sellerId: z.string().min(1),
  listingId: z.string().min(1),
  imageBase64: z.string().min(1),
  filename: z.string().min(1)
});

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string } };

export function shouldPublishCutout(format: string): boolean {
  return format === "png";
}

function requireKey(): string {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("Set INFRAI_API_KEY before running the service");
  return key;
}

async function infrai<T>(path: string, method: "POST", body: unknown): Promise<T> {
  const response = await fetch(`https://api.infrai.cc${path}`, {
    method,
    headers: { Authorization: `Bearer ${requireKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const envelope = await response.json() as Envelope<T>;
  if (!envelope.ok) throw new Error(envelope.error?.message ?? envelope.error?.code ?? "Infrai request rejected");
  if (!envelope.data) throw new Error("Infrai response did not include data");
  return envelope.data;
}

type CutoutData = { image?: string; data_base64?: string; url?: string };
type PresignData = { url: string };

export async function createMarketplaceCutout(input: unknown) {
  const request = listingRequest.parse(input);
  const bucket = `seller-${request.sellerId}`;
  await infrai("/v1/storage/bucket/create", "POST", { name: bucket });
  const cutout = await infrai<CutoutData>("/v1/image/background_remove", "POST", {
    image: { base64: request.imageBase64 },
    format: "png"
  });
  if (!shouldPublishCutout("png")) throw new Error("Cutout is not ready for a listing");
  const image = cutout.data_base64 ?? cutout.image;
  let imageBytes: Buffer;
  if (image) {
    imageBytes = Buffer.from(image, "base64");
  } else if (cutout.url) {
    const imageResponse = await fetch(cutout.url);
    if (!imageResponse.ok) throw new Error("Cutout image URL was rejected");
    imageBytes = Buffer.from(await imageResponse.arrayBuffer());
  } else {
    throw new Error("Cutout response did not include image data");
  }
  const objectKey = `${request.listingId}/${request.filename.replace(/\.[^.]+$/, "")}.png`;
  const signed = await infrai<PresignData>(`/v1/storage/object/presign/${encodeURIComponent(bucket)}/${encodeURIComponent(objectKey)}`, "POST", {
    op: "put",
    expires_seconds: 900,
    content_type: "image/png"
  });
  const upload = await fetch(signed.url, { method: "PUT", headers: { "Content-Type": "image/png" }, body: imageBytes as unknown as BodyInit });
  if (!upload.ok) throw new Error("Cutout upload was rejected");
  return { listingId: request.listingId, objectKey, status: "ready_for_buyer" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const sample = { sellerId: "demo-seller", listingId: "sku-42", imageBase64: process.env.SAMPLE_IMAGE_BASE64 ?? "", filename: "shoe.jpg" };
  createMarketplaceCutout(sample).then((result) => console.log(JSON.stringify(result))).catch((error) => { console.error(error.message); process.exitCode = 1; });
}
