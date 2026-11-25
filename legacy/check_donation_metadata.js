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

  const res = await fetch(`${METABASE_URL}/api/database/44/metadata`, {
    headers: { 'X-Metabase-Session': sessionToken },
    signal: AbortSignal.timeout(15000)
  });
  if (res.ok) {
    const data = await res.json();
    for (const t of data.tables || []) {
      if (['transactions', 'pan_card_verifications'].includes(t.name)) {
        console.log(`\nTable [${t.name}] fields:`, t.fields?.map(f => `${f.name} (${f.base_type})`));
      }
    }
  }
}

checkMetadata().catch(console.error);
