import ngrok from '@ngrok/ngrok';

async function startTunnel() {
  const authtoken = '3IliPSwEhezJ54go23V3PlH9kOi_3q6PhyikM2yErRKE5iAye';
  console.log('Connecting to ngrok with authtoken...');
  const listener = await ngrok.forward({
    addr: 5000,
    authtoken: authtoken
  });
  console.log('====================================');
  console.log('NGROK PUBLIC URL: ' + listener.url());
  console.log('WEBHOOK URL: ' + listener.url() + '/api/bot/webhook');
  console.log('====================================');

  // Keep process alive indefinitely
  setInterval(() => {}, 1000 * 60 * 60);
}

startTunnel().catch(console.error);

