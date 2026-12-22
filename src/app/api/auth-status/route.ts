import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { countPendingUsers, getAccessUser, getOwnerEmail, isAuthConfigured, isOwnerEmail } from "@/lib/access";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAuthConfigured()) {
    return NextResponse.json({
      configured: false,
      signedIn: false,
      ownerEmail: getOwnerEmail(),
    });
  }

  const session = await auth();
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) {
    return NextResponse.json({
      configured: true,
      signedIn: false,
    });
  }

  const accessUser = await getAccessUser(email);
  const isOwner =
    isOwnerEmail(email) || accessUser?.role === "owner";
  const pendingCount =
    isOwner && accessUser?.status === "approved" ? await countPendingUsers() : 0;

  return NextResponse.json({
    configured: true,
    signedIn: true,
    user: {
      email,
      name: accessUser?.name ?? session?.user?.name ?? undefined,
      image: accessUser?.image ?? session?.user?.image ?? undefined,
      status: accessUser?.status ?? "pending",
      role: isOwner ? "owner" : (accessUser?.role ?? "staff"),
      requestedAt: accessUser?.requestedAt,
    },
    pendingCount,
  });
}
