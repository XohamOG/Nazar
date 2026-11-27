import FactsView from "./facts-view";

export const dynamic = "force-dynamic";

export default function Page() {
  return <FactsView cluster={process.env.SOLANA_CLUSTER ?? "devnet"} />;
}
