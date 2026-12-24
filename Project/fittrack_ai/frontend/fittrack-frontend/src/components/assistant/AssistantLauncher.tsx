import { useState } from "react";
import { LoaderCircle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnDemand } from "@/lib/use-on-demand";

const loadChat = () => import("./AssistantChat").then((module) => module.default);

/** Floating button on every page; the chat itself is downloaded on the first click. */
export default function AssistantLauncher() {
  const [open, setOpen] = useState(false);
  const { Component: Chat, loading, ensure } = useOnDemand(loadChat);

  const toggle = async () => {
    if (open) setOpen(false);
    else if (await ensure()) setOpen(true);
  };

  return (
    <>
      {Chat && <Chat open={open} onClose={() => setOpen(false)} />}
      <Button
        type="button"
        size="lg"
        onClick={() => void toggle()}
        disabled={loading}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-50 h-14 rounded-2xl bg-[#0c2821] px-4 text-white shadow-xl shadow-emerald-950/25 hover:bg-[#123a30] dark:ring-1 dark:ring-white/15"
        aria-expanded={open}
        aria-busy={loading}
        aria-label={open ? "Đóng AnCai PT" : "Mở AnCai PT"}
      >
        {loading ? <LoaderCircle className="animate-spin" /> : open ? <X /> : <Sparkles />}
        <span className="hidden sm:inline">AnCai PT</span>
      </Button>
    </>
  );
}
