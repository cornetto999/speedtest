import { PrivatePage } from "@/components/private-page";
import { HistoryView } from "@/components/history-view";
export const dynamic = "force-dynamic";
export default function CloudHistory() {
  return (
    <PrivatePage>
      <HistoryView cloud />
    </PrivatePage>
  );
}
