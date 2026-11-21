import { db } from "./db";
import { sendEmail } from "./email";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  sendMail?: boolean;
  actionLabel?: string;
};

function appBaseUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Persists an in-app notification and optionally dispatches an email.
 * Never throws so callers' main business transactions are never disrupted.
 */
export async function notifyUser(input: NotificationInput) {
  try {
    const notification = await db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link || null,
      },
    });
    if (input.sendMail !== false) {
      const user = await db.user.findUnique({
        where: { id: input.userId },
        select: { email: true, name: true },
      });
      if (user?.email) {
        const actionUrl = input.link
          ? input.link.startsWith("http")
            ? input.link
            : `${appBaseUrl()}${input.link}`
          : undefined;
        await sendEmail({
          to: user.email,
          subject: `[CondoVerse] ${input.title}`,
          heading: input.title,
          body: `สวัสดีคุณ ${user.name}\n${input.message}`,
          actionLabel: input.actionLabel || "ดูรายละเอียดในบัญชี",
          actionUrl,
          footnote: "อีเมลนี้ส่งโดยระบบอัตโนมัติจาก CondoVerse",
        });
      }
    }
    return notification;
  } catch (error) {
    console.error("[CondoVerse Notification]", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

