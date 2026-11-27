import QuestionView from "./question-view";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <QuestionView id={id} cluster={process.env.SOLANA_CLUSTER ?? "devnet"} />;
}
