import { AppShell } from "@/components/AppShell";
import { DemoProvider } from "@/components/DemoProvider";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <AppShell>{children}</AppShell>
    </DemoProvider>
  );
}
