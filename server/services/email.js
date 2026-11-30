// const nodemailer = require("nodemailer");

// let transportPromise;
// function getTransport() {
//   transportPromise ||= (async () => {
//     if (process.env.SMTP_HOST) {
//       const port = Number(process.env.SMTP_PORT) || 587;
//       return nodemailer.createTransport({
//         // host: process.env.SMTP_HOST,
//         // port,
//         // secure: port === 465,
//         // auth: process.env.SMTP_USER
//         //   ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
//         //   : undefined,
//         service: "gmail",
//         auth: {
//           user: "chovatiyashivani@gmail.com",
//           pass: "nltptfysduutotly",
//           // user: "chovatiyashivani@gmail.com",
//           // pass: "opmdvgztnvumdrmk", // App Password
//         },
//       });
//     }
//     if (process.env.NODE_ENV === "production") return null; // no SMTP configured: emails are skipped
//     // Development: Ethereal is a fake inbox, so you can read the emails with no setup
//     const a = await nodemailer.createTestAccount();
//     return nodemailer.createTransport({
//       host: a.smtp.host,
//       port: a.smtp.port,
//       secure: a.smtp.secure,
//       auth: { user: a.user, pass: a.pass },
//     });
//   })().catch((err) => {
//     console.warn("Email disabled:", err.message);
//     return null;
//   });
//   return transportPromise;
// }

// // Never throws: a failed email must never break an order, a payment or an approval
// exports.sendMail = async ({ to, subject, html, text }) => {
//   try {
//     const transport = await getTransport();
//     if (!transport || !to) return;
//     const info = await transport.sendMail({
//       from: process.env.MAIL_FROM,
//       to,
//       subject,
//       html,
//       text,
//     });
//     const preview = nodemailer.getTestMessageUrl(info);
//     if (preview) console.log(`Email preview "${subject}": ${preview}`);
//   } catch (err) {
//     console.error("Email failed:", err.message);
//   }
// };
const nodemailer = require("nodemailer");

let transportPromise;
function getTransport() {
  transportPromise ||= (async () => {
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      return nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    }
    if (process.env.NODE_ENV === "production") return null;
    const a = await nodemailer.createTestAccount();
    return nodemailer.createTransport({
      host: a.smtp.host,
      port: a.smtp.port,
      secure: a.smtp.secure,
      auth: { user: a.user, pass: a.pass },
    });
  })().catch((err) => {
    console.warn("Email disabled:", err.message);
    return null;
  });
  return transportPromise;
}

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

exports.sendMail = async ({ to, subject, html, text }) => {
  try {
    // const transport = await getTransport();
    if (!transporter) {
      console.warn("Email skipped: no transport configured");
      return;
    }
    if (!to) {
      console.warn(`Email skipped ("${subject}"): missing 'to' address`);
      return;
    }
    const info = await transporter.sendMail({
      from:
        process.env.MAIL_FROM || `"Digital Heroes" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
    });
    console.log(`Email sent "${subject}" to ${to}:`, info.messageId);
    const preview = nodemailer.getTestMessageUrl(info);
    if (preview) console.log(`Email preview "${subject}": ${preview}`);
  } catch (err) {
    console.error("Email failed:", err);
  }
};
