import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

export const pinRequired = () => Boolean(process.env.ACCESS_PIN?.trim());

/** Checks the PIN. A wrong one is answered slowly, to make guessing impractical. */
export async function pinIsValid(pin: unknown): Promise<boolean> {
  const expected = process.env.ACCESS_PIN?.trim();
  if (!expected) return true;
  if (typeof pin === "string" && timingSafeEqual(digest(pin.trim()), digest(expected))) return true;
  await new Promise((resolve) => setTimeout(resolve, 800));
  return false;
}
