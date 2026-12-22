import { NextResponse } from "next/server";
import { z } from "zod";
import {
  listAccessUsers,
  preApproveOrUpdateUser,
  removeAccessUser,
} from "@/lib/access";
import { requireOwnerSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const updateAccessSchema = z.object({
  email: z.string().trim().email().max(120),
  status: z.enum(["approved", "pending", "blocked"]),
  role: z.enum(["owner", "staff"]).optional(),
});

export async function GET() {
  const guard = await requireOwnerSession();
  if (!guard.ok) return guard.response;

  const users = await listAccessUsers();
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const guard = await requireOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = updateAccessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    const user = await preApproveOrUpdateUser(parsed.data);
    const users = await listAccessUsers();
    return NextResponse.json({ user, users });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update user." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const guard = await requireOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const url = new URL(req.url);
    const email = url.searchParams.get("email")?.trim();
    if (!email) {
      return NextResponse.json({ error: "email is required." }, { status: 400 });
    }
    await removeAccessUser(email);
    const users = await listAccessUsers();
    return NextResponse.json({ users });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to remove user." },
      { status: 400 }
    );
  }
}
