import { useCallback, useState, type ComponentType } from "react";
import { toast } from "sonner";

/**
 * Loads a heavy component the first time it is needed and keeps it afterwards.
 * Unlike React.lazy, a failed download (offline, or an old tab after a deploy) only shows
 * a message; it never reaches the error boundary and takes the page down.
 */
export function useOnDemand<P>(load: () => Promise<ComponentType<P>>) {
  const [component, setComponent] = useState<ComponentType<P> | null>(null);
  const [loading, setLoading] = useState(false);

  const ensure = useCallback(async () => {
    if (component) return true;
    setLoading(true);
    try {
      const loaded = await load();
      setComponent(() => loaded);
      return true;
    } catch {
      toast.error("Không tải được nội dung. Hãy kiểm tra mạng rồi tải lại trang.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [component, load]);

  return { Component: component, loading, ensure };
}
