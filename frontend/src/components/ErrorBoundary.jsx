import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' }
  }

  componentDidCatch(error, info) {
    console.error('StudyPilot UI error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-card rounded-3xl p-8 max-w-lg mx-auto my-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Something went wrong on this view</h2>
          <p className="text-sm text-slate-600 mt-1.5">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' })
              if (this.props.onReset) this.props.onReset()
            }}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-btn-primary text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" />
            Reload View
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
