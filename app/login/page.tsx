import { redirect } from "next/navigation";
import { getUser, afterLogin } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · Populace Atelier", robots: { index: false } };

export default function Login({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  const next = afterLogin(searchParams.next);
  if (getUser()) redirect(next);
  return (
    <main className="band"><div className="wrap" style={{ maxWidth: 480 }}>
      <h1>Sign in or create an account</h1>
      <p className="lead">See your designs, finish your setup, and manage your receptionist.</p>
      <LoginForm next={next} error={searchParams.error} />
    </div></main>
  );
}
