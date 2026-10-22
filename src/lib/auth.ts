import { getServerSession, type NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { db } from "./db";
import { AppError, limit } from "./security";
import {redirect} from 'next/navigation';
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
  ],
  callbacks: {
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
