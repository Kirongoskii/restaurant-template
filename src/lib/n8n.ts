export interface N8nIntakePayload {
  event: "reservation.created" | "order.created";
  brand: "Karura Table";
  code: string;
  summary: string;
  whatsappText: string;
  data: Record<string, unknown>;
  timestamp: string;
}

export async function notifyN8nWebhook(payload: N8nIntakePayload): Promise<boolean> {
  const url = process.env.N8N_RESTAURANT_WEBHOOK_URL?.trim();
  if (!url) return false;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    // Non-blocking: never delay or break guest UX if webhook is offline
    return false;
  }
}
