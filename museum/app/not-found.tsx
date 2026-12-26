import Link from 'next/link'
import { Foot, Head } from './Frame'

export default function NotFound() {
  return (
    <div className="pg">
      <Head />
      <main id="main" className="pg-notice"><h1>There is nothing here.</h1><p className="pg-lead">This page does not exist, or it has moved.</p><p className="pg-row"><Link className="pg-go" href="/gallery">Enter the museum</Link><Link className="pg-btn" href="/">Home</Link></p></main>
      <Foot />
    </div>
  )
}
