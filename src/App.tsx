import { Toaster } from "sonner";
import Calendar from "./Calendar";
import SiteControl from "./control/SiteControl";
import { DesignPreviewProvider } from "./design/DesignPreview";

export default function App() {
  return (
    <DesignPreviewProvider><div className="min-h-screen bg-gray-50">
      <SiteControl><Calendar /></SiteControl>
      <Toaster />
    </div></DesignPreviewProvider>
  );
}

