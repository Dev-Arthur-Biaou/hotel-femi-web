import { LoginForm } from "@/components/admin/login-form";

export const metadata = { title: "Administration — Hotel Fêmi" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expire?: string }> }) {
  const { expire } = await searchParams;
  return <LoginForm expired={expire === "1"} />;
}
