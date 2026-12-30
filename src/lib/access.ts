import fs from "fs/promises";
import path from "path";
import { connectMongo, isMongoConfigured } from "./mongodb";
import { sendAccessRequestNotification } from "./notify";
import {
  AccessUserModel,
  type AccessRole,
  type AccessStatus,
  type AccessUser,
  type AccessUserDoc,
} from "./access-models";

const LOCAL_ACCESS_PATH = path.join(process.cwd(), ".data", "access-users.json");

const PRIMARY_OWNER_EMAIL = "mk3638432@gmail.com";

export function getOwnerEmail(): string {
  const raw = process.env.OWNER_EMAIL?.trim().replace(/^["']|["']$/g, "").trim();
  return (raw || PRIMARY_OWNER_EMAIL).toLowerCase();
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return normalized === PRIMARY_OWNER_EMAIL || normalized === getOwnerEmail();
}

export function isAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      (process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim())
  );
}

function toAccessUser(doc: AccessUserDoc): AccessUser {
  return {
    email: doc.email,
    name: doc.name,
    image: doc.image,
    status: doc.status,
    role: doc.role,
    requestedAt: doc.requestedAt
      ? new Date(doc.requestedAt).toISOString()
      : new Date().toISOString(),
    lastLoginAt: doc.lastLoginAt
      ? new Date(doc.lastLoginAt).toISOString()
      : undefined,
  };
}

async function readLocalUsers(): Promise<AccessUser[]> {
  try {
    const raw = await fs.readFile(LOCAL_ACCESS_PATH, "utf-8");
    return JSON.parse(raw) as AccessUser[];
  } catch {
    return [];
  }
}

async function writeLocalUsers(users: AccessUser[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_ACCESS_PATH), { recursive: true });
  await fs.writeFile(LOCAL_ACCESS_PATH, JSON.stringify(users, null, 2), "utf-8");
}

export async function getAccessUser(email: string): Promise<AccessUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  if (isOwnerEmail(normalized)) {
    return {
      email: normalized,
      status: "approved",
      role: "owner",
      requestedAt: new Date().toISOString(),
    };
  }

  if (isMongoConfigured()) {
    await connectMongo();
    const doc = await AccessUserModel.findById(normalized).lean();
    return doc ? toAccessUser(doc as AccessUserDoc) : null;
  }

  const users = await readLocalUsers();
  return users.find((u) => u.email === normalized) ?? null;
}

export async function recordGoogleLogin(input: {
  email: string;
  name?: string | null;
  image?: string | null;
}): Promise<AccessUser> {
  const email = input.email.trim().toLowerCase();
  const isOwner = isOwnerEmail(email);
  const now = new Date();

  if (isMongoConfigured()) {
    await connectMongo();
    const existing = await AccessUserModel.findById(email).lean();

    if (!existing) {
      const created = await AccessUserModel.create({
        _id: email,
        email,
        name: input.name ?? undefined,
        image: input.image ?? undefined,
        status: isOwner ? "approved" : "pending",
        role: isOwner ? "owner" : "staff",
        requestedAt: now,
        lastLoginAt: now,
      });
      if (!isOwner) {
        void sendAccessRequestNotification({ email, name: input.name });
      }
      return toAccessUser(created.toObject() as AccessUserDoc);
    }

    const updated = await AccessUserModel.findByIdAndUpdate(
      email,
      {
        $set: {
          name: input.name ?? existing.name,
          image: input.image ?? existing.image,
          lastLoginAt: now,
          ...(isOwner ? { status: "approved", role: "owner" } : {}),
        },
      },
      { new: true }
    ).lean();
    return toAccessUser(updated as AccessUserDoc);
  }

  const users = await readLocalUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    const entry: AccessUser = {
      email,
      name: input.name ?? undefined,
      image: input.image ?? undefined,
      status: isOwner ? "approved" : "pending",
      role: isOwner ? "owner" : "staff",
      requestedAt: now.toISOString(),
      lastLoginAt: now.toISOString(),
    };
    users.push(entry);
    await writeLocalUsers(users);
    if (!isOwner) {
      void sendAccessRequestNotification({ email, name: input.name });
    }
    return entry;
  }

  const next: AccessUser = {
    ...users[idx],
    name: input.name ?? users[idx].name,
    image: input.image ?? users[idx].image,
    lastLoginAt: now.toISOString(),
    ...(isOwner ? { status: "approved", role: "owner" } : {}),
  };
  users[idx] = next;
  await writeLocalUsers(users);
  return next;
}

export async function listAccessUsers(): Promise<AccessUser[]> {
  const ownerEmail = getOwnerEmail();
  let users: AccessUser[];

  if (isMongoConfigured()) {
    await connectMongo();
    const docs = await AccessUserModel.find().sort({ requestedAt: -1 }).lean();
    users = docs.map((d) => toAccessUser(d as AccessUserDoc));
  } else {
    users = await readLocalUsers();
  }

  // Always show owner at top even before first login
  if (!users.some((u) => u.email === ownerEmail)) {
    users.unshift({
      email: ownerEmail,
      name: "Owner",
      status: "approved",
      role: "owner",
      requestedAt: new Date().toISOString(),
    });
  }

  const order: Record<AccessStatus, number> = {
    pending: 0,
    approved: 1,
    blocked: 2,
  };
  return users.sort((a, b) => {
    if (a.email === ownerEmail) return -1;
    if (b.email === ownerEmail) return 1;
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return b.requestedAt.localeCompare(a.requestedAt);
  });
}

export async function countPendingUsers(): Promise<number> {
  if (isMongoConfigured()) {
    await connectMongo();
    return AccessUserModel.countDocuments({ status: "pending" });
  }
  const users = await readLocalUsers();
  return users.filter((u) => u.status === "pending").length;
}

export async function preApproveOrUpdateUser(input: {
  email: string;
  status: AccessStatus;
  role?: AccessRole;
}): Promise<AccessUser> {
  const email = input.email.trim().toLowerCase();
  const isOwner = isOwnerEmail(email);
  const status: AccessStatus = isOwner ? "approved" : input.status;
  const role: AccessRole = isOwner ? "owner" : (input.role ?? "staff");

  if (isMongoConfigured()) {
    await connectMongo();
    const updated = await AccessUserModel.findByIdAndUpdate(
      email,
      {
        $set: { email, status, role },
        $setOnInsert: { _id: email, requestedAt: new Date() },
      },
      { upsert: true, new: true }
    ).lean();
    return toAccessUser(updated as AccessUserDoc);
  }

  const users = await readLocalUsers();
  const idx = users.findIndex((u) => u.email === email);
  if (idx === -1) {
    const entry: AccessUser = {
      email,
      status,
      role,
      requestedAt: new Date().toISOString(),
    };
    users.push(entry);
    await writeLocalUsers(users);
    return entry;
  }
  const next = { ...users[idx], status, role };
  users[idx] = next;
  await writeLocalUsers(users);
  return next;
}

export async function removeAccessUser(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (isOwnerEmail(normalized)) {
    throw new Error("Owner account cannot be removed.");
  }

  if (isMongoConfigured()) {
    await connectMongo();
    await AccessUserModel.findByIdAndDelete(normalized);
    return;
  }

  const users = await readLocalUsers();
  await writeLocalUsers(users.filter((u) => u.email !== normalized));
}
