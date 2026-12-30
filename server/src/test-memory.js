const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { MongoMemoryServer } = require('mongodb-memory-server');

async function waitFor(url, attempts = 30) {
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error(`Server did not respond at ${url}`);
}

async function main() {
  const mongo = await MongoMemoryServer.create();
  const uri = mongo.getUri();
  const env = { ...process.env, MONGODB_URI: uri, PORT: '5001', JWT_SECRET: 'memory-test-secret' };
  const seed = spawnSync(process.execPath, [path.join(__dirname, 'seed.js')], { env, encoding: 'utf8', timeout: 120000 });
  if (seed.status !== 0) throw new Error(seed.stderr || seed.stdout);
  console.log(seed.stdout.trim());

  const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env, stdio: 'pipe' });
  server.stdout.on('data', data => process.stdout.write(data));
  server.stderr.on('data', data => process.stderr.write(data));
  try {
    await waitFor('http://localhost:5001/api/health', 30);
  } catch (error) {
    server.kill();
    await mongo.stop();
    throw error;
  }

  const login = await fetch('http://localhost:5001/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'citizen@civictrack.demo', password: 'Civic@123' })
  });
  const loginBody = await login.json();
  if (!login.ok || !loginBody.data?.token) throw new Error(`Login failed: ${JSON.stringify(loginBody)}`);

  const complaints = await fetch('http://localhost:5001/api/complaints?limit=10', {
    headers: { Authorization: `Bearer ${loginBody.data.token}` }
  });
  const complaintBody = await complaints.json();
  if (!complaints.ok || complaintBody.data?.items?.length !== 5) throw new Error(`Complaint test failed: ${JSON.stringify(complaintBody)}`);

  console.log(`Login successful: ${loginBody.data.user.email}`);
  console.log(`Complaint list successful: ${complaintBody.data.items.length} records`);
  server.kill();
  await mongo.stop();
}

main().catch(error => { console.error(error); process.exit(1); });
