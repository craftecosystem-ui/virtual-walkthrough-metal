'use client'
export function PrintButton({ label }: { label: string }) { return <button type="button" className="pg-btn" onClick={() => window.print()}>{label}</button> }
