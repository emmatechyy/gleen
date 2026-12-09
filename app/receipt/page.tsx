import { loadDataMode } from "@/lib/data";
import Gleen from "../Gleen";

export default function Page() {
  return <Gleen data={loadDataMode()} />;
}
