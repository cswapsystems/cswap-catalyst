import { redirect } from "next/navigation";

export default function Page() {
  redirect("/fractionalize?mode=combine");
}
