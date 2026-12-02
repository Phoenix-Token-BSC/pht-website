import "server-only";

import { cookies } from "next/headers";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

/** Returns the admin's email if the session cookie belongs to a whitelisted admin. */
export async function getAdminEmail(): Promise<string | null> {
  const session = (await cookies()).get("session")?.value;
  if (!session) return null;
  try {
    const { email } = await adminAuth.verifyIdToken(session);
    if (!email) return null;
    const adminDoc = await adminDb.collection("admins").doc(email).get();
    return adminDoc.exists ? email : null;
  } catch {
    return null;
  }
}
