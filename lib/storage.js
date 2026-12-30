import {
  S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand,
  CreateBucketCommand, PutBucketCorsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const TYPES = {
  "image/jpeg": { ext: "jpg", max: 10 },
  "image/png": { ext: "png", max: 10 },
  "image/webp": { ext: "webp", max: 10 },
  "video/mp4": { ext: "mp4", max: 200 },
  "video/webm": { ext: "webm", max: 200 },
};

const Bucket = () => process.env.S3_BUCKET;

function client(endpoint = process.env.S3_ENDPOINT) {
  return new S3Client({
    endpoint: endpoint || undefined,
    region: process.env.S3_REGION || "us-east-1",
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
}
// Signed links are opened by the browser, so they use the public endpoint.
const signer = () => client(process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT);
// Local development only: browsers reach storage through this site (see next.config.mjs).
const forBrowser = (url) => (process.env.LOCAL_STORAGE_PROXY ? url.slice(new URL(url).origin.length) : url);

/** Creates the bucket if needed and lets this site's origin upload to it. */
export async function prepareBucket(origin) {
  const s3 = client();
  // Hosted buckets already exist (and may refuse this call); local storage needs it.
  await s3.send(new CreateBucketCommand({ Bucket: Bucket() })).catch((err) => {
    if (!["BucketAlreadyOwnedByYou", "BucketAlreadyExists"].includes(err.name)) console.warn("Could not create bucket:", err.name);
  });
  await s3.send(new PutBucketCorsCommand({
    Bucket: Bucket(),
    CORSConfiguration: { CORSRules: [{ AllowedOrigins: [origin], AllowedMethods: ["PUT", "GET", "HEAD"], AllowedHeaders: ["*"], MaxAgeSeconds: 3600 }] },
  })).catch((err) => console.warn("Could not set bucket CORS:", err.name));
}

export const uploadUrl = async (Key, ContentType, ContentLength) =>
  forBrowser(await getSignedUrl(signer(), new PutObjectCommand({ Bucket: Bucket(), Key, ContentType, ContentLength }), {
    expiresIn: 900, signableHeaders: new Set(["content-type", "content-length"]),
  }));

export const viewUrl = async (Key) => forBrowser(await getSignedUrl(signer(), new GetObjectCommand({ Bucket: Bucket(), Key }), { expiresIn: 3600 }));

export const removeObject = (Key) => client().send(new DeleteObjectCommand({ Bucket: Bucket(), Key }));

/** Checks that what was stored really is the declared size and file type. */
export async function verifyObject(Key, type, size) {
  const head = await client().send(new HeadObjectCommand({ Bucket: Bucket(), Key }));
  if (head.ContentLength !== size) return false;
  const res = await client().send(new GetObjectCommand({ Bucket: Bucket(), Key, Range: "bytes=0-15" }));
  const b = Buffer.from(await res.Body.transformToByteArray());
  const at = (start, text) => b.subarray(start, start + text.length).toString("latin1") === text;
  return {
    "image/jpeg": () => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
    "image/png": () => at(1, "PNG"),
    "image/webp": () => at(0, "RIFF") && at(8, "WEBP"),
    "video/mp4": () => at(4, "ftyp"),
    "video/webm": () => b.readUInt32BE(0) === 0x1a45dfa3,
  }[type]();
}
