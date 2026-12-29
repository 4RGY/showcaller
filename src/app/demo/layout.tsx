import { AppShell } from "@/components/AppShell";
import { DemoProvider } from "@/components/DemoProvider";

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider mode="demo">
      <AppShell>{children}</AppShell>
    </DemoProvider>
  );
}
