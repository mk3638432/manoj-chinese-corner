import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { isOwnerEmail, recordGoogleLogin } from "@/lib/access";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // Stay signed in for 30 days
    updateAge: 24 * 60 * 60,   // Refresh session cookie daily on activity
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      const email = user.email?.trim().toLowerCase();
      if (!email) return false;
      // Record user in MongoDB (owner auto-approved; everyone else becomes "pending")
      await recordGoogleLogin({
        email,
        name: user.name,
        image: user.image,
      });
      return true;
    },
    async jwt({ token, user }) {
      if (user?.email) {
        token.email = user.email.trim().toLowerCase();
        token.name = user.name;
        token.picture = user.image;
        token.isOwner = isOwnerEmail(token.email as string);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.email) {
        session.user.email = String(token.email).toLowerCase();
      }
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
});
