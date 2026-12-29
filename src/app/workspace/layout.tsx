import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DemoProvider } from "@/components/DemoProvider";
import { getSessionFromCookies } from "@/lib/security/session";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/masuk");
  }

  return (
    <DemoProvider mode="live">
      <AppShell>{children}</AppShell>
    </DemoProvider>
  );
}
