import { json } from "@/lib/server";

export const dynamic = "force-dynamic";

// Öffentlicher Schlüssel für das Push-Abo (ist nicht geheim)
export async function GET() {
  return json({ publicKey: process.env.VAPID_PUBLIC_KEY || null });
}
