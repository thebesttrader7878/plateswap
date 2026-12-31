import { copyFile, mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { dataDir } from "./db";

function s3Configured(): boolean {
  return Boolean(
    process.env.S3_BUCKET?.trim() &&
      process.env.S3_ACCESS_KEY_ID?.trim() &&
      process.env.S3_SECRET_ACCESS_KEY?.trim() &&
      process.env.S3_ENDPOINT?.trim(),
  );
}

function client(): S3Client {
  return new S3Client({
    region: process.env.S3_REGION?.trim() || "auto",
    endpoint: process.env.S3_ENDPOINT?.trim(),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!.trim(),
    },
    forcePathStyle: true,
  });
}

function localPath(key: string): string {
  const safe = key.replace(/\.\./g, "");
  return path.join(dataDir(), "objects", safe);
}

export async function putObject(key: string, bytes: Buffer, contentType: string): Promise<void> {
  if (!s3Configured()) {
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    await writeFile(`${file}.type`, contentType);
    return;
  }
  await client().send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!.trim(),
      Key: key,
      Body: bytes,
      ContentType: contentType,
    }),
  );
}

/** Stores a file from disk without loading it into memory. */
export async function putObjectFromFile(key: string, filePath: string, contentType: string): Promise<number> {
  const size = (await stat(filePath)).size;
  if (!s3Configured()) {
    const file = localPath(key);
    await mkdir(path.dirname(file), { recursive: true });
    await copyFile(filePath, file);
    await writeFile(file + ".type", contentType);
    return size;
  }
  await client().send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!.trim(),
      Key: key,
      Body: createReadStream(filePath),
      ContentLength: size,
      ContentType: contentType,
    }),
  );
  return size;
}

export async function getObject(key: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!s3Configured()) {
    try {
      const file = localPath(key);
      const bytes = await readFile(file);
      const contentType = await readFile(`${file}.type`, "utf8").catch(() => "application/octet-stream");
      return { bytes, contentType };
    } catch {
      return null;
    }
  }
  try {
    const result = await client().send(
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET!.trim(), Key: key }),
    );
    const bytes = Buffer.from(await result.Body!.transformToByteArray());
    return { bytes, contentType: result.ContentType || "application/octet-stream" };
  } catch {
    return null;
  }
}

export async function deleteObject(key: string): Promise<void> {
  if (!s3Configured()) {
    const file = localPath(key);
    await unlink(file).catch(() => undefined);
    await unlink(`${file}.type`).catch(() => undefined);
    return;
  }
  await client().send(
    new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!.trim(), Key: key }),
  );
}

export async function presignGet(key: string, expiresSeconds: number): Promise<string | null> {
  if (!s3Configured()) return null;
  return getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: process.env.S3_BUCKET!.trim(), Key: key }),
    { expiresIn: expiresSeconds },
  );
}
