const METABASE_URL = 'https://metabase.ccdms.in';
const USERNAME = 'harender.rawat@jarvis.consulting';
const PASSWORD = 'HarenderRawat@2026';

async function checkMetadata() {
  const loginRes = await fetch(`${METABASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  const { id: sessionToken } = await loginRes.json();
  console.log('Got session token');

  // Let's test database 54 metadata or test query with a small timeout or test card/query
  const testDbs = [54, 43, 52, 69]; // pmd-communication-staging, communication-db, staging-communication, sms-staging
  for (const dbId of testDbs) {
    try {
      console.log(`Checking DB ID: ${dbId}...`);
      const res = await fetch(`${METABASE_URL}/api/database/${dbId}/metadata`, {
        headers: { 'X-Metabase-Session': sessionToken },
        signal: AbortSignal.timeout(10000)
      });
      if (res.ok) {
        const data = await res.json();
        console.log(`DB ${dbId} (${data.name}) tables:`, data.tables?.map(t => t.name).filter(n => n.includes('sms') || n.includes('log')));
      } else {
        console.log(`DB ${dbId} returned status ${res.status}`);
      }
    } catch (err) {
      console.log(`DB ${dbId} error:`, err.message);
    }
  }
}

checkMetadata().catch(console.error);
