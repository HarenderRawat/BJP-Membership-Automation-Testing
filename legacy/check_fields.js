const METABASE_URL = 'https://metabase.ccdms.in';
const USERNAME = 'harender.rawat@jarvis.consulting';
const PASSWORD = 'HarenderRawat@2026';

async function checkFields() {
  const loginRes = await fetch(`${METABASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  const { id: sessionToken } = await loginRes.json();

  const res = await fetch(`${METABASE_URL}/api/database/54/metadata`, {
    headers: { 'X-Metabase-Session': sessionToken }
  });
  const data = await res.json();
  const smsLogsTable = data.tables?.find(t => t.name === 'sms_logs');
  console.log('sms_logs table fields:', smsLogsTable?.fields?.map(f => ({ id: f.id, name: f.name, base_type: f.base_type })));
}

checkFields().catch(console.error);
