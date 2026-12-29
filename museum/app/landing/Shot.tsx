'use client'

import { useState } from 'react'

/**
 * A captured frame of the museum. Missing or failing to load → a quiet panel with the
 * picture's label, never a broken-image icon.
 */
export function Shot({ src, alt, label, className = '', at }: { src: string | null; alt: string; label: string; className?: string; /** the place that stays in sight */ at?: { objectPosition: string } }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className={`lp-shot ${className}`}>
      {src && !failed ? (
        <img src={src} alt={alt} style={at} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span className="lp-shot__ph" role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
          <span>{label}</span>
        </span>
      )}
    </span>
  )
}
