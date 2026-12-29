"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { activate, findInvite, type User } from "@/lib/session";
import Welcome from "./welcome";

const MIN_PASSWORD = 10;

export default function Activation() {
  const [token, setToken] = useState("");
  const [invite, setInvite] = useState<User | null>(null);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const value = window.location.hash.slice(1);
    findInvite(value).then(
      (found) => {
        if (!active) return;
        setToken(value);
        setInvite(found);
      },
      (failure: Error) => {
        if (active) setError(failure.message);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (password !== confirmation) return setError("As senhas não são iguais.");
    setBusy(true);
    setError("");
    try {
      await activate(token, password);
      window.location.replace("/");
    } catch (failure) {
      setError((failure as Error).message);
      setBusy(false);
    }
  }

  const alert = error && (
    <p className="login-error" role="alert">
      {error}
    </p>
  );

  if (!invite)
    return (
      <Welcome>
        {alert || <p role="status">Conferindo o link…</p>}
        {error && (
          <Link className="btn secondary" href="/">
            Ir para o login
          </Link>
        )}
      </Welcome>
    );

  return (
    <Welcome>
      <p>
        Olá, {invite.name}. Crie a senha de acesso para <b>{invite.email}</b>.
      </p>
      <form className="login-form" onSubmit={submit}>
        <input type="email" autoComplete="username" value={invite.email} readOnly hidden />
        <label className="field">
          <span>Nova senha</span>
          <input
            type="password"
            autoComplete="new-password"
            autoFocus
            required
            minLength={MIN_PASSWORD}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <small>Use pelo menos {MIN_PASSWORD} caracteres.</small>
        </label>
        <label className="field">
          <span>Repita a senha</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        {alert}
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? "Salvando…" : "Criar senha e entrar"}
        </button>
      </form>
    </Welcome>
  );
}
