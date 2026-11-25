const METABASE_URL = 'https://metabase.ccdms.in';
const USERNAME = 'harender.rawat@jarvis.consulting';
const PASSWORD = 'HarenderRawat@2026';

async function checkRows() {
  const loginRes = await fetch(`${METABASE_URL}/api/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD })
  });
  const { id: sessionToken } = await loginRes.json();

  // Query transactions
  const res = await fetch(`${METABASE_URL}/api/dataset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Metabase-Session': sessionToken },
    body: JSON.stringify({
      database: 44,
      type: 'native',
      native: { query: 'SELECT id, name, phone_number, amount, status, payment_gateway_status, pan_card, source, created_at FROM transactions ORDER BY id DESC LIMIT 5;' }
    })
  });
  const data = await res.json();
  console.log('Recent transactions:\n', JSON.stringify(data.data?.rows, null, 2));

  // Query payment gateways
  const pgRes = await fetch(`${METABASE_URL}/api/dataset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Metabase-Session': sessionToken },
    body: JSON.stringify({
      database: 44,
      type: 'native',
      native: { query: 'SELECT id, name, is_active, base_url, test_url, redirect_url FROM payment_gateways;' }
    })
  });
  const pgData = await pgRes.json();
  console.log('Payment gateways:\n', JSON.stringify(pgData.data?.rows, null, 2));
}

checkRows().catch(console.error);
