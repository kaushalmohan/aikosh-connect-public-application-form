import { redirect } from "next/navigation";

// /apply on its own is the same as the public start page.
export default function ApplyIndex() {
  redirect("/");
}
