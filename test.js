import fs from 'fs';
import path from 'path';

const BASE = 'http://localhost:3000';
let token = '';

async function req(method, url, body, isMultipart = false) {
  const headers = { 'Authorization': token ? `Bearer ${token}` : '' };
  if (!isMultipart) headers['Content-Type'] = 'application/json';
  const opts = { method, headers };
  if (body) opts.body = isMultipart ? body : JSON.stringify(body);
  const res = await fetch(BASE + url, opts);
  const text = await res.text();
  console.log(`${method} ${url} -> ${res.status}`);
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

async function test() {
  console.log('\n=== Testing Cloud File Storage ===\n');
  
  // 1. Register
  console.log('1. Register user...');
  const reg = await req('POST', '/api/auth/register', { email: 'test@example.com', password: 'pass123' });
  if (reg.status !== 200) throw new Error('Register failed');
  token = reg.data.token;
  console.log('✓ Registered and got token\n');
  
  // 2. Login
  console.log('2. Login...');
  const login = await req('POST', '/api/auth/login', { email: 'test@example.com', password: 'pass123' });
  if (login.status !== 200) throw new Error('Login failed');
  token = login.data.token;
  console.log('✓ Logged in\n');
  
  // 3. Upload file
  console.log('3. Upload test file...');
  const testFile = 'test-upload.txt';
  fs.writeFileSync(testFile, 'Hello from automated test!');
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(testFile)], { type: 'text/plain' }), testFile);
  const upload = await req('POST', '/api/files/upload', form, true);
  if (upload.status !== 200) throw new Error('Upload failed');
  const fileId = upload.data.id;
  console.log(`✓ Uploaded file ID: ${fileId}\n`);
  fs.unlinkSync(testFile);
  
  // 4. List files
  console.log('4. List files...');
  const list = await req('GET', '/api/files/list');
  if (list.status !== 200 || list.data.length === 0) throw new Error('List failed');
  console.log(`✓ Found ${list.data.length} file(s)\n`);
  
  // 5. Download file
  console.log('5. Download file...');
  const dlRes = await fetch(BASE + `/api/files/download/${fileId}`, { headers: { Authorization: `Bearer ${token}` } });
  if (dlRes.status !== 200) throw new Error('Download failed');
  const content = await dlRes.text();
  if (!content.includes('Hello from automated test')) throw new Error('Downloaded content mismatch');
  console.log('✓ Downloaded and verified content\n');
  
  // 6. Share file
  console.log('6. Generate share link...');
  const share = await req('POST', `/api/files/share/${fileId}`, { ttl: 600 });
  if (share.status !== 200) throw new Error('Share failed');
  const shareUrl = share.data.url;
  console.log(`✓ Share link: ${shareUrl}\n`);
  
  // 7. Access shared file (no auth)
  console.log('7. Access shared file without auth...');
  const sharedRes = await fetch(BASE + shareUrl);
  if (sharedRes.status !== 200) throw new Error('Shared access failed');
  const sharedContent = await sharedRes.text();
  if (!sharedContent.includes('Hello from automated test')) throw new Error('Shared content mismatch');
  console.log('✓ Shared link works\n');
  
  // 8. Delete file
  console.log('8. Delete file...');
  const del = await req('DELETE', `/api/files/${fileId}`);
  if (del.status !== 200) throw new Error('Delete failed');
  console.log('✓ File deleted\n');
  
  // 9. Verify deletion
  console.log('9. Verify file deleted...');
  const listAfter = await req('GET', '/api/files/list');
  if (listAfter.data.length !== 0) throw new Error('File still exists');
  console.log('✓ File list empty\n');
  
  console.log('=== ✅ ALL TESTS PASSED ===\n');
}

test().catch(e => {
  console.error('\n❌ TEST FAILED:', e.message);
  process.exit(1);
});
