import { redirect } from "next/navigation";

export default async function AdminAccountPage() {
  redirect("/account?tab=security");
}
