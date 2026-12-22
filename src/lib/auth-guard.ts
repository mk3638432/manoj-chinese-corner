import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getAccessUser, getOwnerEmail, isAuthConfigured } from "@/lib/access";
import type { AccessUser } from "@/lib/access-models";

export interface GuardResult {
  ok: true;
  user: AccessUser;
}

export interface GuardFailure {
  ok: false;
  response: NextResponse;
}

export async function requireApprovedSession(): Promise<GuardResult | GuardFailure> {
  if (!isAuthConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and AUTH_SECRET." },
        { status: 503 }
      ),
    };
  }

  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Please sign in with Google." }, { status: 401 }),
    };
  }

  const accessUser = await getAccessUser(email);
  if (!accessUser || accessUser.status !== "approved") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            accessUser?.status === "blocked"
              ? "Access blocked by owner."
              : "Waiting for owner approval.",
          status: accessUser?.status ?? "pending",
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: accessUser };
}

export async function requireOwnerSession(): Promise<GuardResult | GuardFailure> {
  const result = await requireApprovedSession();
  if (!result.ok) return result;
  if (result.user.role !== "owner" && result.user.email !== getOwnerEmail()) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Owner access required." }, { status: 403 }),
    };
  }
  return result;
}
