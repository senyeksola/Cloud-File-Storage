import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import AWS from 'aws-sdk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const provider = (process.env.STORAGE_PROVIDER || 'local').toLowerCase();

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export async function saveStream({ stream, key, contentType }) {
  if (provider === 's3') {
    const s3 = new AWS.S3({ region: process.env.AWS_REGION });
    await s3
      .upload({ Bucket: process.env.AWS_S3_BUCKET, Key: key, Body: stream, ContentType: contentType })
      .promise();
    return { location: key };
  } else {
    const base = path.resolve(__dirname, '..', '..', (process.env.UPLOAD_DIR || 'uploads'));
    ensureDir(base);
    const filePath = path.join(base, key);
    ensureDir(path.dirname(filePath));
    const write = fs.createWriteStream(filePath);
    await new Promise((resolve, reject) => {
      stream.pipe(write);
      write.on('finish', resolve);
      write.on('error', reject);
    });
    return { location: filePath };
  }
}

export async function getStream(key) {
  if (provider === 's3') {
    const s3 = new AWS.S3({ region: process.env.AWS_REGION });
    return s3.getObject({ Bucket: process.env.AWS_S3_BUCKET, Key: key }).createReadStream();
  } else {
    return fs.createReadStream(key);
  }
}

export async function removeObject(key) {
  if (provider === 's3') {
    const s3 = new AWS.S3({ region: process.env.AWS_REGION });
    await s3.deleteObject({ Bucket: process.env.AWS_S3_BUCKET, Key: key }).promise();
  } else {
    try { fs.unlinkSync(key); } catch {}
  }
}
