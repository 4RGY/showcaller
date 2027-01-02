export async function sendTeamHandoffNotification(params: {
  title: string;
  detail: string;
  path?: string;
}): Promise<void> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return;
  }

  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const linkLine = params.path ? `Link: ${appUrl}${params.path}` : "";
  const message = [params.title, params.detail, linkLine].filter(Boolean).join("\n");

  const tasks: Promise<unknown>[] = [];

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHAT_ID,
          text: message,
        }),
      }).catch(() => undefined)
    );
  }

  if (process.env.DISCORD_WEBHOOK_URL) {
    tasks.push(
      fetch(process.env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: message,
        }),
      }).catch(() => undefined)
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}
