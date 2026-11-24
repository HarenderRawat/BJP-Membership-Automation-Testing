const https = require('https');

const METABASE_URL = 'https://metabase.ccdms.in';
const USERNAME = 'harender.rawat@jarvis.consulting';
const PASSWORD = 'HarenderRawat@2026';
const DB_NAME = 'pmd-communication-staging';

function request(method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, METABASE_URL);
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers
    };
    if (body) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }
    const options = {
      method,
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname + url.search,
      headers: reqHeaders
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function testMetabase() {
  console.log('[1] Logging into Metabase...');
  const loginRes = await request('POST', '/api/session', {}, JSON.stringify({
    username: USERNAME,
    password: PASSWORD
  }));

  if (loginRes.status !== 200 || !loginRes.data.id) {
    console.error('Login failed:', loginRes);
    return;
  }

  const sessionToken = loginRes.data.id;
  console.log('Login successful! Session token obtained.');

  console.log('[2] Fetching databases...');
  const dbRes = await request('GET', '/api/database', {
    'X-Metabase-Session': sessionToken
  });

  const databases = Array.isArray(dbRes.data) ? dbRes.data : (dbRes.data.data || []);
  console.log(`Found ${databases.length} databases.`);
  const matchingDbs = databases.filter(db => 
    db.name.toLowerCase().includes('pmd') || 
    db.name.toLowerCase().includes('comm') || 
    db.name.toLowerCase().includes('staging')
  );
  console.log('Matching databases:');
  matchingDbs.forEach(d => console.log(`- ID: ${d.id}, Name: "${d.name}"`));

  let targetDb = databases.find(db => db.name.toLowerCase() === DB_NAME.toLowerCase()) || 
                 databases.find(db => db.name.toLowerCase().includes('pmd-communication') || db.name.toLowerCase().includes('communication-staging')) ||
                 databases.find(db => db.name.toLowerCase().includes('pmd') && db.name.toLowerCase().includes('staging')) ||
                 matchingDbs[0];

  console.log(`Target Database Found: ID=${targetDb.id}, Name=${targetDb.name}`);

  console.log('[3] Testing SMS query...');
  const query = `select phone, sms_text, updated_at from sms_logs order by updated_at desc limit 3;`;
  
  const queryRes = await request('POST', '/api/dataset', {
    'X-Metabase-Session': sessionToken
  }, JSON.stringify({
    database: targetDb.id,
    type: 'native',
    native: { query }
  }));

  console.log('Query Status:', queryRes.status);
  if (queryRes.data && queryRes.data.data) {
    const rows = queryRes.data.data.rows;
    console.log('Sample rows:', rows);
  } else {
    console.log('Query result:', JSON.stringify(queryRes.data, null, 2));
  }
}

testMetabase().catch(console.error);
