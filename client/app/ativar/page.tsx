import type { Metadata } from "next";
import Activation from "@/components/activation";

export const metadata: Metadata = {
  title: "Criar senha · Caderneta Escolar Digital",
  referrer: "no-referrer",
  robots: { index: false },
};

export default function ActivationPage() {
  return <Activation />;
}
