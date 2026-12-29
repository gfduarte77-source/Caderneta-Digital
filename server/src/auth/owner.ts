import { env } from "../env";

export function isOwner(email: string) {
  return email.trim().toLowerCase() === env.OWNER_EMAIL;
}
