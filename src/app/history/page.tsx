import { HistoryList } from "@/components/common/HistoryList";
import { PageHeader } from "@/components/ui/kit";

export default function Page() {
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader title="History" sub="Everything you and the assistant did, newest first." />
      <HistoryList />
    </div>
  );
}
