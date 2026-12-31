import { AuthPortal } from "@/components/AuthPortal";
import { isGoogleOAuthConfigured } from "@/lib/security/google-oauth";

export const dynamic = "force-dynamic";

export default function RegisterPage() {
  return <AuthPortal initialMode="register" googleEnabled={isGoogleOAuthConfigured()} />;
}
