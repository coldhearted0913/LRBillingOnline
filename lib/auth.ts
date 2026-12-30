import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";
import { getCompanyConfig, DEFAULT_COMPANY_ID } from "./company";

export const authOptions: NextAuthOptions = {
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email or Phone", type: "text", placeholder: "your@email.com or 9853012345" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email/Phone and password required");
        }

        // Helper function to format phone number (same as in ProfileSettingsModal)
        const formatPhoneForSearch = (input: string): string => {
          const digits = input.replace(/\D/g, '');
          if (!digits) return '';
          
          if (digits.startsWith('91') && digits.length === 12) {
            return `+${digits}`;
          }
          if (digits.startsWith('0') && digits.length === 11) {
            return `+91${digits.substring(1)}`;
          }
          if (digits.length === 10) {
            return `+91${digits}`;
          }
          if (input.startsWith('+')) {
            return input;
          }
          return digits.length === 10 ? `+91${digits}` : input;
        };

        const input = credentials.email.trim();
        const isPhone = /^\d{10}$/.test(input) || /^\+91\d{10}$/.test(input) || /^91\d{10}$/.test(input);
        
        let user;
        
        if (isPhone) {
          // Login with phone number
          const formattedPhone = formatPhoneForSearch(input);
          user = await prisma.user.findFirst({
            where: { phone: formattedPhone },
            include: { company: true },
          });
        } else {
          // Login with email (default behavior)
          const normalizedEmail = input.toLowerCase();
          user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
            include: { company: true },
          });
        }

        // User must exist - no auto-creation
        if (!user) {
          throw new Error("User not found. Please contact your administrator to create your account.");
        }

        // User must have password set
        if (!user.password) {
          throw new Error("Password not set. Please contact administrator.");
        }

        // Verify password
        const passwordMatch = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!passwordMatch) {
          throw new Error("Incorrect password");
        }

        // User must be active
        if (!user.isActive) {
          throw new Error("Your account has been deactivated");
        }

        const companyConfig = getCompanyConfig(user.company?.id || user.companyId || DEFAULT_COMPANY_ID);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          companyId: user.companyId || companyConfig.id,
          companyCode: user.company?.code || companyConfig.code,
          companyName: user.company?.name || companyConfig.name,
          companyTheme: user.company?.themeColor || companyConfig.theme,
          lrPrefix: user.company?.lrPrefix || companyConfig.lrPrefix,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.email = user.email;
        token.name = user.name;
        token.companyId = (user as any).companyId || DEFAULT_COMPANY_ID;
        token.companyCode = (user as any).companyCode || "MANGESH";
        token.companyName = (user as any).companyName || "Mangesh Transport";
        token.companyTheme = (user as any).companyTheme || "blue";
        token.lrPrefix = (user as any).lrPrefix || "MT/25-26/";
        token.isActive = true;
        token.lastChecked = Date.now();
      }
      
      // Refresh user data on token update (every 5 minutes) - catch errors gracefully
      if (trigger === 'update' || (token.lastChecked && typeof token.lastChecked === 'number' && Date.now() - token.lastChecked > 5 * 60 * 1000)) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            include: { company: true },
          });
          
          if (!dbUser || !dbUser.isActive) {
            // User was deleted or deactivated after the token was issued.
            // Flag the token as inactive so middleware/session treat it as
            // logged out on the next request.
            token.isActive = false;
            token.lastChecked = Date.now();
            return token;
          }
          
          const companyConfig = getCompanyConfig(dbUser.company?.id || dbUser.companyId || DEFAULT_COMPANY_ID);
          token.role = dbUser.role;
          token.companyId = dbUser.companyId || companyConfig.id;
          token.companyCode = dbUser.company?.code || companyConfig.code;
          token.companyName = dbUser.company?.name || companyConfig.name;
          token.companyTheme = dbUser.company?.themeColor || companyConfig.theme;
          token.lrPrefix = dbUser.company?.lrPrefix || companyConfig.lrPrefix;
          token.isActive = dbUser.isActive;
          token.lastChecked = Date.now();
        } catch (error) {
          console.error('JWT callback error:', error);
          // On a transient DB error, keep the existing token rather than
          // locking the user out due to an infrastructure blip.
          return token;
        }
      }
      
      return token;
    },
    async session({ session, token }) {
      try {
        if (session.user && token.id) {
          // Use cached data from token instead of DB query
          const companyConfig = getCompanyConfig((token.companyId as string) || DEFAULT_COMPANY_ID);
          (session.user as any).id = token.id as string;
          (session.user as any).role = token.role;
          (session.user as any).name = token.name;
          (session.user as any).email = token.email;
          (session.user as any).companyId = (token.companyId as string) || companyConfig.id;
          (session.user as any).companyCode = (token.companyCode as string) || companyConfig.code;
          (session.user as any).companyName = (token.companyName as string) || companyConfig.name;
          (session.user as any).companyTheme = (token.companyTheme as string) || companyConfig.theme;
          (session.user as any).lrPrefix = (token.lrPrefix as string) || companyConfig.lrPrefix;
        }
      } catch (error) {
        console.error('Session callback error:', error);
        // Return session even if there's an error
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  jwt: {
    secret: process.env.NEXTAUTH_SECRET,
  },
  secret: process.env.NEXTAUTH_SECRET,
};
