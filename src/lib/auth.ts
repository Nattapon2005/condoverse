import { getServerSession, type NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { compare, hash } from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { AppError, limit } from "./security";
import {redirect} from 'next/navigation';
export function isGoogleOAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}
export const credentialsSchema = z.object({
  email: z
    .email()
    .max(190)
    .transform((s) => s.toLowerCase()),
  password: z.string().min(10).max(72),
});
export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 7 * 24 * 3600 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        await limit(`login:${parsed.data.email}`);
        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user || !(await compare(parsed.data.password, user.passwordHash)))
          return null;
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
    ...(isGoogleOAuthConfigured()
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID!.trim(),
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        const email = user.email?.trim().toLowerCase();
        if (!email) return false;
        const existing = await db.user.findUnique({ where: { email } });
        if (!existing) {
          const created = await db.user.create({
            data: {
              email,
              name: user.name?.trim() || email.split("@")[0] || "CondoVerse Member",
              passwordHash: await hash(randomBytes(32).toString("hex"), 12),
              avatar: user.image || null,
            },
          });
          user.id = created.id;
        } else {
          user.id = existing.id;
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
};
export async function currentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id) return null;
  return db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      avatar: true,
      createdAt: true,
    },
  });
}
export async function requireUser() {
  const u = await currentUser();
  if (!u) throw new AppError("Please sign in to continue.", 401);
  return u;
}
export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "ADMIN")
    throw new AppError("Administrator access required.", 403);
  return u;
}
export async function requireAdminPage(){const u=await currentUser();if(!u)redirect('/login?callbackUrl=/admin');if(u.role!=='ADMIN')redirect('/dashboard');return u;}
