export function MessageSkeleton() {
  return (
    <div className="space-y-4 p-4">
      {[...Array(5)].map((_, i) => (
        <div key={i} className={`flex ${i % 2 === 0 ? "justify-end" : "justify-start"}`}>
          <div className={`w-32 h-12 rounded-lg ${i % 2 === 0 ? "bg-emerald/20" : "bg-black/10 dark:bg-white/10"} animate-pulse`} />
        </div>
      ))}
    </div>
  );
}

export function ConversationSkeleton() {
  return (
    <div className="space-y-3 p-4">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="p-3 rounded-lg bg-black/5 dark:bg-white/[0.03] animate-pulse space-y-2">
          <div className="h-4 bg-black/10 dark:bg-white/10 rounded w-3/4" />
          <div className="h-3 bg-black/10 dark:bg-white/10 rounded w-1/2" />
        </div>
      ))}
    </div>
  );
}
