"use client";
import { useCallback, useEffect, useState } from "react";
import { readSession, type User } from "@/lib/session";
import Escola from "./escola";
import Login from "./login";
import Welcome from "./welcome";

type Stage = { step: "loading" } | { step: "failed"; message: string } | { step: "login"; notice: string } | { step: "ready"; user: User };

const resolveSession = (): Promise<Stage> =>
  readSession().then(
    (user): Stage => (user ? { step: "ready", user } : { step: "login", notice: "" }),
    (error: Error): Stage => ({ step: "failed", message: error.message }),
  );

export default function Entrance() {
  const [stage, setStage] = useState<Stage>({ step: "loading" });
  const [slow, setSlow] = useState(false);
  const loading = stage.step === "loading";

  useEffect(() => {
    if (!loading) return;
    let active = true;
    const timer = setTimeout(() => setSlow(true), 4000);
    resolveSession().then((next) => {
      if (active) setStage(next);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loading]);

  const expire = useCallback(() => setStage({ step: "login", notice: "Sua sessão terminou. Entre novamente." }), []);

  if (stage.step === "ready") return <Escola name={stage.user.name} onExpire={expire} />;
  if (stage.step === "login") return <Login notice={stage.notice} onEnter={(user) => setStage({ step: "ready", user })} />;
  return (
    <Welcome>
      {stage.step === "failed" ? (
        <>
          <p className="login-error" role="alert">
            {stage.message}
          </p>
          <button className="btn primary" onClick={() => setStage({ step: "loading" })}>
            Tentar novamente
          </button>
        </>
      ) : (
        <p role="status">{slow ? "O servidor está iniciando. Isso pode levar até um minuto." : "Abrindo caderneta…"}</p>
      )}
    </Welcome>
  );
}
