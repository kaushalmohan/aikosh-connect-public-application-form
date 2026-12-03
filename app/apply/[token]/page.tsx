import ApplyForm from "@/components/ApplyForm";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ApplyForm token={token} />;
}
