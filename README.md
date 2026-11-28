# A cutout handoff for marketplace listings

The storefront workflow is small: a seller sends the product photo, the service removes its background, and the resulting PNG is put where a buyer-facing listing can use it. The code shows the working request path before the design discussion. Infrai keeps the image operation and object storage behind one key and one base URL, so the handoff does not grow a second provider integration.

## Run the seller flow

Install the two declared packages, then provide `INFRAI_API_KEY`. The service creates the seller bucket at startup, processes the image, asks for a write presigned URL, and uploads the returned bytes. A bucket name is derived from `sellerId`, which keeps separate storefronts separate while making setup explicit.

```sh
npm install
export INFRAI_API_KEY=your-key
export SAMPLE_IMAGE_BASE64=$(base64 -i ./shoe.jpg)
npm start
```

The successful result is a JSON handoff such as `{"listingId":"sku-42","objectKey":"sku-42/shoe.png","status":"ready_for_buyer"}`. The same `INFRAI_API_KEY` and `https://api.infrai.cc` base URL are used for both `image.background_remove` and `storage.object.presign`.

## Why this shape

The decision record is intentionally narrow. A direct upload from the storefront would couple checkout code to image processing. Keeping the seller request in a typed service gives us a place to validate the listing identity, make the output format decision, and publish one concrete object key for the buyer update.

An asynchronous batch path was considered for large catalog imports. It adds status coordination that this single-listing handoff does not need. A generic media proxy was also considered; it would hide the business transition and make the buyer-facing key harder to reason about. The selected path is one synchronous image call followed by one presigned upload, which matches the unit of work a seller sees.

The one practical gotcha is the bucket lifecycle: the example creates the bucket before requesting its object URL. Keep that setup step when adapting the route to a new account. The object upload uses `PUT` to the URL returned by the storage capability; image bytes are not sent as a storage request body.

## Check the business decision

The focused test names its input and expected result: `png` is publishable and `jpg` is not.

```sh
npm test
npm run typecheck
```

The repository stops at the service handoff. Buyer notification and checkout persistence can consume the returned `listingId`, `objectKey`, and `status` in the application that owns those records.

## Architecture record

- Input: seller identity, listing identity, and base64 image bytes validated with Zod.
- Processing: `image.background_remove` with `{image, format}`.
- Storage: create the seller bucket, request a `put` presign with `expires_seconds`, then upload with `PUT`.
- Output: a stable listing object key and the `ready_for_buyer` state.

The client decodes the response envelope before deciding whether the request succeeded. That preserves the service boundary: an ordinary API rejection remains a meaningful service error instead of becoming an unexamined transport status.

MIT licensed.

## Setting up for real use: Marketplace Cutout Handoff Bg Remove Marketplace Typescript

The code stays simple on purpose — here's what to set up before going live: The details below apply to Marketplace Cutout Handoff Bg Remove Marketplace Typescript.

**Account & key**

**Marketplace Cutout Handoff Bg Remove Marketplace Typescript:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Marketplace Cutout Handoff Bg Remove Marketplace Typescript: Storage**
- **Marketplace Cutout Handoff Bg Remove Marketplace Typescript:** Create the bucket with the right ACL/region up front (`POST /v1/storage/bucket/create`); set CORS for browser uploads (`POST /v1/storage/bucket/set_cors`).
- **Marketplace Cutout Handoff Bg Remove Marketplace Typescript:** Presigned URLs expire — set the shortest workable lifetime. Persistent objects bill by GB·month; set a TTL/lifecycle so unused blobs are reclaimed.
