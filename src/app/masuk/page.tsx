import { AuthPortal } from "@/components/AuthPortal";
import { isGoogleOAuthConfigured } from "@/lib/security/google-oauth";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <AuthPortal initialMode="login" googleEnabled={isGoogleOAuthConfigured()} />;
}
