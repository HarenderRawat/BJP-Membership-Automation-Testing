const METABASE_URL = 'https://metabase.ccdms.in';
const USERNAME = 'harender.rawat@jarvis.consulting';
const PASSWORD = 'HarenderRawat@2026';

async function testUserQuery() {
  const loginRes = await fetch(`${METABASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  const { id: sessionToken } = await loginRes.json();

  const query = "select sms_text from sms_logs where phone='5000800860' order by updated_at desc limit 1";
  console.log('Running query on DB 54:', query);
  const start = Date.now();
  
  const res = await fetch(`${METABASE_URL}/api/dataset`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Metabase-Session': sessionToken
    },
    body: JSON.stringify({
      database: 54,
      type: 'native',
      native: { query }
    })
  });

  console.log(`Status: ${res.status} (${Date.now() - start}ms)`);
  if (res.ok) {
    const json = await res.json();
    console.log('Result data:', JSON.stringify(json.data?.rows));
  } else {
    const text = await res.text();
    console.log('Error text:', text.slice(0, 300));
  }
}

testUserQuery().catch(console.error);
