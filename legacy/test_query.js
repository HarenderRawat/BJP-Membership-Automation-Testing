const METABASE_URL = 'https://metabase.ccdms.in';
const USERNAME = 'harender.rawat@jarvis.consulting';
const PASSWORD = 'HarenderRawat@2026';

async function testQuery() {
  const loginRes = await fetch(`${METABASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  const { id: sessionToken } = await loginRes.json();

  for (const dbId of [54, 43, 52]) {
    console.log(`\nQuerying DB ${dbId}...`);
    const start = Date.now();
    try {
      const res = await fetch(`${METABASE_URL}/api/dataset`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Metabase-Session': sessionToken
        },
        body: JSON.stringify({
          database: dbId,
          type: 'native',
          native: {
            query: "select phone, sms_text, updated_at from sms_logs order by updated_at desc limit 1"
          }
        }),
        signal: AbortSignal.timeout(20000)
      });
      console.log(`Status: ${res.status} (${Date.now() - start}ms)`);
      if (res.ok) {
        const json = await res.json();
        console.log('Result:', json.data?.rows);
      } else {
        const text = await res.text();
        console.log('Error text:', text.slice(0, 150));
      }
    } catch (e) {
      console.log(`Failed for DB ${dbId}:`, e.message);
    }
  }
}

testQuery().catch(console.error);
