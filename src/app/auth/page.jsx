import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export default function AuthPage({ searchParams }) {
  return (
    <Suspense
      fallback={
        <main className="auth-page">
          <div className="auth-loading">
            <span className="brand-mark">
              <span />
              <span />
              <span />
            </span>
            <p>Opening your space…</p>
          </div>
        </main>
      }
    >
      <AuthContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AuthContent({ searchParams }) {
  const { mode } = await searchParams;
  return <AuthForm initialMode={mode === "login" ? "login" : "register"} />;
}
