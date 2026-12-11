const fs = require('fs');
const path = require('path');
const readline = require('readline');
const output = path.join(__dirname, 'mail-config.json');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = question => new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
function askHidden(question) {
  return new Promise(resolve => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      rl.question(question, answer => resolve(answer.trim()));
      return;
    }
    process.stdout.write(question);
    readline.emitKeypressEvents(input);
    input.setRawMode(true);
    let value = '';
    const onKey = (str, key) => {
      if (key && key.ctrl && key.name === 'c') { input.setRawMode(false); process.exit(1); }
      if (key && (key.name === 'return' || key.name === 'enter')) {
        input.removeListener('keypress', onKey); input.setRawMode(false); process.stdout.write('\n'); resolve(value.trim());
      } else if (key && key.name === 'backspace') {
        value = value.slice(0, -1); process.stdout.write('\b \b');
      } else if (str && !key.ctrl && !key.meta) { value += str; process.stdout.write('*'); }
    };
    input.on('keypress', onKey);
  });
}
(async () => {
  console.log('\nCONFIGURAZIONE EMAIL MARKETLY (Gmail)\n');
  console.log('Serve un indirizzo Gmail e una Password per le app Google.');
  console.log('Non inserire la normale password del tuo account Google.\n');
  const email = await ask('Indirizzo Gmail che invierà le email: ');
  if (!/^\S+@gmail\.com$/i.test(email)) {
    console.log('\nInserisci un indirizzo @gmail.com.'); rl.close(); process.exitCode = 1; return;
  }
  const appPassword = await askHidden('Password per le app Google (16 caratteri): ');
  if (appPassword.replace(/\s/g, '').length < 16) {
    console.log('\nLa Password per le app deve contenere 16 caratteri.'); rl.close(); process.exitCode = 1; return;
  }
  const config = {
    SMTP_HOST: 'smtp.gmail.com', SMTP_PORT: 587, SMTP_SECURE: false,
    SMTP_USER: email, SMTP_PASS: appPassword.replace(/\s/g, ''),
    MAIL_FROM: `Marketly <${email}>`, APP_URL: 'http://localhost:3000'
  };
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: config.SMTP_HOST, port: config.SMTP_PORT, secure: config.SMTP_SECURE,
      auth: { user: config.SMTP_USER, pass: config.SMTP_PASS }
    });
    process.stdout.write('\nVerifico la connessione a Gmail... ');
    await transporter.verify();
    fs.writeFileSync(output, JSON.stringify(config, null, 2), { mode: 0o600 });
    console.log('OK.');
    console.log('Configurazione salvata. La password è conservata solo su questo PC.');
    console.log('Da ora, per avviare Marketly, ti basterà fare doppio clic su AVVIA.bat.');
  } catch (error) {
    console.log('\nVerifica non riuscita: ' + error.message);
    console.log('Non ho salvato la configurazione. Controlla la Password per le app e riprova.');
    process.exitCode = 1;
  }
  rl.close();
})().catch(error => { console.error('\nErrore durante la configurazione:', error.message); rl.close(); process.exitCode = 1; });
