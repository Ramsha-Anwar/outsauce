import { EmployerRouteAuth } from "@/components/employer/employer-route-auth";

export default function EmployerLayout({ children }: { children: React.ReactNode }) {
  return <EmployerRouteAuth>{children}</EmployerRouteAuth>;
}
