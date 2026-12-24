import { Component, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isMissingChunk, reloadForNewBuild } from "@/lib/stale-build";

type Props = {
  children: ReactNode;
  contained?: boolean;
};

type State = {
  hasError: boolean;
  outdated: boolean;
};

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, outdated: false };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, outdated: isMissingChunk(error) };
  }

  // The address already points at the page being opened, so a reload lands there with the new version.
  componentDidCatch(error: unknown) {
    if (isMissingChunk(error)) reloadForNewBuild();
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    // Trong AppLayout đã có <main>; bản "contained" dùng <div> để trang chỉ có một vùng main.
    const Root = this.props.contained ? 'div' : 'main';
    // React keeps a failed page import, so trying again without a reload can never work.
    const reloads = !this.props.contained || this.state.outdated;
    return (
      <Root role={this.props.contained ? 'alert' : undefined} className={`grid ${this.props.contained ? 'min-h-[50dvh]' : 'min-h-screen'} place-items-center bg-background p-5`}>
        <section className="w-full max-w-md rounded-3xl border bg-card p-7 text-center shadow-xl">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-100 text-amber-700">
            <AlertTriangle className="size-6" />
          </span>
          <h1 className="mt-5 text-xl font-semibold tracking-tight">{this.state.outdated ? "AnCai vừa có bản mới" : "Không thể hiển thị màn hình này"}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {this.state.outdated ? "Tải lại để dùng phiên bản mới nhất." : "Không thể hiển thị nội dung. Bạn có thể thử lại hoặc chuyển sang mục khác."}
          </p>
          <Button className="mt-6 w-full" onClick={() => reloads ? window.location.reload() : this.setState({ hasError: false, outdated: false })}>
            <RefreshCw className="size-4" />
            {reloads ? 'Tải lại ứng dụng' : 'Thử lại'}
          </Button>
        </section>
      </Root>
    );
  }
}
