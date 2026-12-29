"use client";
import { useState, type FormEvent } from "react";
import { signIn, type User } from "@/lib/session";
import Welcome from "./welcome";

export default function Login({ notice, onEnter }: { notice: string; onEnter: (user: User) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      onEnter(await signIn(email, password));
    } catch (failure) {
      setError((failure as Error).message);
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <Welcome>
      <p>{notice || "Colégio e Curso Opção"}</p>
      <form className="login-form" onSubmit={submit}>
        <label className="field">
          <span>E-mail</span>
          <input
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <small>Primeiro acesso ou senha esquecida? Peça um link de acesso à administração da escola.</small>
    </Welcome>
  );
}
