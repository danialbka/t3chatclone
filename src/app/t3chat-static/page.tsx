export default function T3ChatStaticPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="border-b border-white/10 bg-zinc-950 px-4 py-3 text-sm text-zinc-200">
        Reference capture from `websitescraper` (logged-in snapshot).{" "}
        <a className="underline hover:text-white" href="/">
          Back to clone
        </a>
      </div>
      <iframe
        title="t3.chat static snapshot"
        className="h-[calc(100dvh-49px)] w-full bg-white"
        src="/t3chat-static/index.html"
      />
    </div>
  );
}

