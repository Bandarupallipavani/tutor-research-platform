import { connection } from "next/server";
import { signupCodeRequired } from "@/lib/auth/signup-code";
import { RegisterForm } from "./register-form";

export default async function RegisterPage() {
  // SIGNUP_CODE is read per request; otherwise the build would fix the answer before the variable exists.
  await connection();
  return <RegisterForm codeRequired={signupCodeRequired()} />;
}
