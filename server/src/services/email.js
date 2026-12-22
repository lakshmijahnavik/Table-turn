// Sends booking emails. An email problem must NEVER break a booking,
// so this file catches its own errors and only logs them.
const nodemailer = require('nodemailer');
const env = require('../config/env');

let transportPromise = null; // created once, on the first email

async function createTransport() {
  if (env.email.mode === 'smtp') {
    return nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.port === 465,
      auth: env.email.user ? { user: env.email.user, pass: env.email.pass } : undefined,
    });
  }
  // Ethereal: Nodemailer creates a throwaway test inbox for us. Nothing is really delivered.
  const account = await nodemailer.createTestAccount();
  return nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
  });
}

const headings = {
  confirmed: 'Your table is booked',
  rescheduled: 'Your booking has been moved',
  cancelled: 'Your booking is cancelled',
};

function buildMessage(kind, { user, restaurant, booking }) {
  const when = booking.startTime.toLocaleString('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: env.utcOffset,
  });
  return {
    from: env.email.from,
    to: user.email,
    subject: `${headings[kind]}: ${restaurant.name}`,
    text: [
      `Hi ${user.name},`,
      '',
      `${headings[kind]}.`,
      '',
      `Restaurant: ${restaurant.name}, ${restaurant.address}, ${restaurant.city}`,
      `When: ${when}`,
      `Guests: ${booking.partySize}`,
      `Booking id: ${booking.id}`,
      '',
      'TableTurn',
    ].join('\n'),
  };
}

async function sendBookingEmail(kind, details) {
  const message = buildMessage(kind, details);
  const printIt = () =>
    console.log(`\n----- email to ${message.to} -----\n${message.subject}\n\n${message.text}\n-----\n`);

  if (env.email.mode === 'console') return printIt();

  try {
    transportPromise ??= createTransport();
    const transport = await transportPromise;
    const info = await transport.sendMail(message);
    const preview = nodemailer.getTestMessageUrl(info); // only Ethereal returns a link
    console.log(preview ? `Email preview: ${preview}` : `Email sent to ${message.to}`);
  } catch (err) {
    transportPromise = null; // try connecting again next time
    console.warn(`Could not send email (${err.message}). Printing it instead.`);
    printIt();
  }
}

module.exports = { sendBookingEmail };
