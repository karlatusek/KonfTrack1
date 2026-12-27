const env = require("../config/env");

let transporter = null;

// nodemailer se učitava tek kad je SMTP podešen, pa aplikacija radi i bez njega
function getTransporter() {
  if (transporter) return transporter;
  if (!env.SMTP_HOST) return null;
  try {
    const nodemailer = require("nodemailer");
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
    return transporter;
  } catch {
    console.warn(
      "SMTP_HOST je postavljen, ali paket 'nodemailer' nije instaliran (npm i nodemailer).",
    );
    return null;
  }
}

// Šalje e-poštu. Ako SMTP nije podešen, poruka se ispisuje u konzolu (razvojni način).
// Nikad ne baca grešku: neuspjelo slanje ne smije srušiti radnju koja ga je pokrenula.
async function sendMail({ to, subject, text }) {
  const t = getTransporter();
  if (!t) {
    console.log(
      `[MAIL – nije poslano, SMTP nije podešen]\nZa: ${to}\nNaslov: ${subject}\n${text}\n`,
    );
    return false;
  }
  try {
    await t.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to, subject, text });
    return true;
  } catch (error) {
    console.error("Greška pri slanju e-pošte:", error.message);
    return false;
  }
}

module.exports = { sendMail };
