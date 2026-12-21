"use client";

import { User } from "@/components/icons";

type Account = { role: string; label: string; email: string; password: string };

export function DemoAccounts({ accounts }: { accounts: Account[] }) {
  function useAccount(email: string, password: string) {
    const emailInput = document.getElementById("login-email") as HTMLInputElement | null;
    const passInput = document.getElementById("login-password") as HTMLInputElement | null;
    const form = document.getElementById("login-form") as HTMLFormElement | null;
    if (emailInput && passInput && form) {
      emailInput.value = email;
      passInput.value = password;
      form.requestSubmit();
    }
  }

  return (
    <div className="demo-accounts">
      <h3>Cuentas de demostración</h3>
      <p>Hacé clic en una cuenta para ingresar directo.</p>
      <div className="demo-list">
        {accounts.map((a) => (
          <button
            key={a.email}
            type="button"
            className="demo-account"
            onClick={() => useAccount(a.email, a.password)}
          >
            <span className="demo-avatar">
              <User size={17} />
            </span>
            <span className="demo-info">
              <strong>{a.label}</strong>
              <code>{a.email}</code>
            </span>
            <span className="demo-pass">{a.password}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
