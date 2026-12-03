import StartForm from "@/components/StartForm";
import { DEMO, applicationsOpen } from "@/lib/server";

// The single public link for the IndiaAI website points here.
export const dynamic = "force-dynamic";

export default function Home() {
  return <StartForm open={applicationsOpen()} demo={DEMO} />;
}
