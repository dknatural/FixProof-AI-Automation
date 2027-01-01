exports.confirmation = async function confirmation(email, recovery = false) {
  const host = process.env.LOCAL_MAIL;
  if (!/^fixproof-recovery-[a-f0-9]{12}-mail$/.test(host)) throw new Error('Expected disposable Mailpit');
  const read = async path => (await fetch('http://' + host + ':8025/api/v1/' + path, {
    redirect: 'error', signal: AbortSignal.timeout(5000),
  })).json();
  const { messages } = await read('messages');
  const message = messages.find(entry => (!recovery || /reset|recover/i.test(entry.Subject)) && entry.To.some(recipient => recipient.Address === email));
  if (!message) return;
  const details = await read('message/' + message.ID);
  if (recovery) return details.HTML.match(/[?&]token=([A-Za-z0-9_-]{32,256})/)?.[1];
  return details.HTML.match(/#token_hash=([A-Za-z0-9_-]{32,256})/)?.[1];
};
