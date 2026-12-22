import { redirect } from "next/navigation";
import { getUser, afterLogin } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · Populace Atelier", robots: { index: false } };

export default async function Login(
  props: { searchParams: Promise<{ next?: string; error?: string; why?: string }> }
) {
  const searchParams = await props.searchParams;
  const next = afterLogin(searchParams.next);
  if ((await getUser())) redirect(next);
  return (
    <main className="band"><div className="wrap" style={{ maxWidth: 480 }}>
      {searchParams.why === "checkout" ? <>
        <p className="eyebrow">Almost there · step 1 of 2</p>
        <h1>Create your account to check out</h1>
        <p className="lead">It&apos;s free and takes 20 seconds. Your designs, your order and your receipts are saved here, and it&apos;s where you finish setup after paying. Next you&apos;ll go straight to secure payment.</p>
      </> : <>
        <h1>Sign in or create an account</h1>
        <p className="lead">See your designs, finish your setup, and manage your receptionist.</p>
      </>}
      <LoginForm next={next} error={searchParams.error} start={searchParams.why === "checkout" ? "signup" : "signin"} />
    </div></main>
  );
}
