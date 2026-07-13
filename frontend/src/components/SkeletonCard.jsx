export default function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl p-3 flex gap-3 mb-2 shadow-sm">
      <div className="skeleton w-14 h-14 rounded-lg flex-shrink-0" />
      <div className="flex-1 space-y-2 py-1">
        <div className="skeleton h-3 w-3/4 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
        <div className="skeleton h-3 w-1/3 rounded" />
      </div>
    </div>
  )
}
