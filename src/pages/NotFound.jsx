import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-[60vh] grid place-items-center px-4">
      <div className="glass p-8 max-w-md text-center">
        <span className="mx-auto grid place-items-center h-12 w-12 rounded-2xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 mb-4">
          <Compass size={22} />
        </span>
        <h1 className="text-xl font-bold">Page not found</h1>
        <p className="text-[13px] text-secondary mt-2">
          The page you were looking for does not exist in this workspace.
        </p>
        <Link to="/app" className="btn btn-primary mt-5 inline-flex">
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}
