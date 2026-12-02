import type { S3Client } from "@aws-sdk/client-s3";
import type { BlobStore } from "./types.ts";

type Sdk = typeof import("@aws-sdk/client-s3");

/** S3-compatible BlobStore (prod: AWS S3 or MinIO). The SDK loads lazily so dev bundles never pull it in. */
export class S3BlobStore implements BlobStore {
  kind = "s3";
  private bucket: string;
  private opts: { endpoint?: string; region?: string; accessKeyId?: string; secretAccessKey?: string };
  private sdk?: Promise<{ sdk: Sdk; client: S3Client }>;
  constructor(bucket: string, opts: { endpoint?: string; region?: string; accessKeyId?: string; secretAccessKey?: string }) {
    this.bucket = bucket;
    this.opts = opts;
  }
  private load() {
    if (!this.sdk) {
      this.sdk = (async () => {
        const sdk: Sdk = await import(/* webpackIgnore: true */ "@aws-sdk/client-s3");
        const client = new sdk.S3Client({
          endpoint: this.opts.endpoint,
          region: this.opts.region ?? "eu-central-1",
          forcePathStyle: Boolean(this.opts.endpoint),
          credentials:
            this.opts.accessKeyId && this.opts.secretAccessKey
              ? { accessKeyId: this.opts.accessKeyId, secretAccessKey: this.opts.secretAccessKey }
              : undefined,
        });
        return { sdk, client };
      })();
    }
    return this.sdk;
  }
  async put(key: string, data: Uint8Array | string, contentType?: string) {
    const { sdk, client } = await this.load();
    await client.send(new sdk.PutObjectCommand({ Bucket: this.bucket, Key: key, Body: data, ContentType: contentType }));
  }
  async get(key: string) {
    const { sdk, client } = await this.load();
    try {
      const res = await client.send(new sdk.GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return res.Body ? await res.Body.transformToByteArray() : null;
    } catch (e) {
      if ((e as { name?: string }).name === "NoSuchKey") return null;
      throw e;
    }
  }
  async exists(key: string) {
    const { sdk, client } = await this.load();
    try {
      await client.send(new sdk.HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }
  async delete(key: string) {
    const { sdk, client } = await this.load();
    await client.send(new sdk.DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
  async list(prefix: string) {
    const { sdk, client } = await this.load();
    const out: string[] = [];
    let token: string | undefined;
    do {
      const res = await client.send(
        new sdk.ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix, ContinuationToken: token }),
      );
      for (const o of res.Contents ?? []) if (o.Key) out.push(o.Key);
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);
    return out.sort();
  }
}
