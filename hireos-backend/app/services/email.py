"""Email service — sends portal credentials to candidates via SMTP."""
import smtplib
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.core.config import settings

logger = logging.getLogger("canditra.email")


def send_portal_credentials(
    to_email: str,
    candidate_name: str,
    stage: str,          # "test" or "interview"
    login_url: str,
    username: str,
    password: str,
) -> bool:
    """
    Sends an HTML email with portal login credentials.
    Returns True on success, False on failure (logs the error).
    """
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.warning(
            "SMTP credentials not configured — skipping email. "
            f"Credentials for {to_email}: username={username} password={password}"
        )
        return False

    stage_label = "Technical Assessment" if stage == "test" else "AI Interview"
    subject = f"Canditra — You've been invited to the {stage_label}"

    html = f"""
    <!DOCTYPE html>
    <html>
    <body style="background:#050a0f;color:#e2e8f0;font-family:Inter,Arial,sans-serif;margin:0;padding:40px 20px">
      <div style="max-width:520px;margin:auto;background:#0d1520;border:1px solid #1e2d3d;border-radius:16px;padding:40px">
        <div style="text-align:center;margin-bottom:32px">
          <div style="display:inline-flex;width:56px;height:56px;background:#00d4ff;border-radius:14px;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#000">C</div>
          <h1 style="font-size:24px;font-weight:900;color:#fff;margin:16px 0 4px">Canditra</h1>
          <p style="color:#64748b;font-size:14px;margin:0">Autonomous AI HR Platform</p>
        </div>

        <h2 style="font-size:18px;font-weight:700;color:#fff;margin-bottom:8px">Hi {candidate_name} 👋</h2>
        <p style="color:#94a3b8;line-height:1.6;margin-bottom:24px">
          You've been shortlisted and invited to complete the <strong style="color:#00d4ff">{stage_label}</strong>
          as part of the selection process. Please use the credentials below to access your portal.
        </p>

        <div style="background:#0a1929;border:1px solid #1e3a5f;border-radius:12px;padding:20px;margin-bottom:24px">
          <p style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px;margin:0 0 12px">Your Login Credentials</p>
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="color:#64748b;font-size:13px;padding:4px 0;width:80px">Portal URL</td>
                <td><a href="{login_url}" style="color:#00d4ff;font-size:13px">{login_url}</a></td></tr>
            <tr><td style="color:#64748b;font-size:13px;padding:4px 0">Username</td>
                <td style="color:#e2e8f0;font-size:13px;font-family:monospace">{username}</td></tr>
            <tr><td style="color:#64748b;font-size:13px;padding:4px 0">Password</td>
                <td style="color:#00d4ff;font-size:16px;font-weight:900;font-family:monospace">{password}</td></tr>
          </table>
        </div>

        <a href="{login_url}" style="display:block;text-align:center;background:#00d4ff;color:#000;font-weight:900;font-size:15px;padding:14px;border-radius:12px;text-decoration:none;margin-bottom:24px">
          Access My Portal →
        </a>

        <p style="color:#475569;font-size:12px;text-align:center;line-height:1.6;margin:0">
          This is an automated message from Canditra. Please do not reply.<br>
          Your credentials are unique to you — do not share them.
        </p>
      </div>
    </body>
    </html>
    """

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.EMAIL_FROM
    msg["To"] = to_email
    msg.attach(MIMEText(html, "html"))

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.sendmail(settings.EMAIL_FROM, to_email, msg.as_string())
        logger.info(f"Portal credentials email sent to {to_email}")
        return True
    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {e}")
        return False
