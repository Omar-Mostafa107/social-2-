import { createTransport } from "nodemailer";
import configService from "../../config/config.service.js";


export const transporter = createTransport({
  service: "gmail",
  auth: {
    user: configService.EMAIL_USER,
    pass: configService.EMAIL_PASS,
  },
})

// من غير await عشان السيرفر ما يستناش الـ SMTP وقت الـ boot
transporter.verify()
  .then(() => console.info("Mail server is ready"))
  .catch((err) => console.error("Mail verification failed:", err.message))

export const sendMail=async({
  receivers,
  subject,
  html
})=>{
  try {
    await transporter.sendMail({
      from: `"${configService.APP_NAME}" <${configService.EMAIL_USER}>`,
      ...receivers,
      subject,
      html
    })
  } catch (e) {
    console.error(e)
  }
}
