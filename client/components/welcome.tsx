import type { ReactNode } from "react";

export default function Welcome({ children }: { children: ReactNode }) {
  return (
    <main className="login">
      <img className="opcao-welcome" src="/opcao.webp" alt="Colégio e Curso Opção" width="132" height="132" />
      <h1>Caderneta Escolar Digital</h1>
      {children}
    </main>
  );
}
