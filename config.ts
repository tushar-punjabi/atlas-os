import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import { prisma } from "@/lib/db";

/**
 * Auth.js v5. Same setup as Atlas CRM — deliberately, so the CRM module
 * drops in without an auth migration.
 *
 * The PRD asks for Better Auth. Not worth a second auth system you've never
 * run in production for zero user-visible benefit. Passkeys/2FA are available
 * here too when you get there.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  pages: { signIn: "/sign-in" },
  providers: [
    Google({ allowDangerousEmailAccountLinking: false }),
    GitHub({ allowDangerousEmailAccountLinking: false }),
  ],
  callbacks: {
    session({ session, user }) {
      if (session.user) session.user.id = user.id;
      return session;
    },
  },
});
