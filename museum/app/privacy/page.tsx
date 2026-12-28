import type { Metadata } from 'next'
import { Foot, Head } from '../Frame'

export const metadata: Metadata = { title: 'What the museum keeps', description: 'What this museum stores about a visit, an account, a question to the Bazaar and a payment, in plain words.' }

export default function PrivacyPage() {
  return (
    <div className="pg">
      <Head />
      <main id="main" className="pg-doc">
        <header><h1>What the museum keeps</h1><p className="pg-lead">You can walk through the whole museum without telling it who you are.</p></header>
        <section aria-labelledby="p1"><h2 id="p1">On your own device</h2><p>Your settings, the seals in your passport, the founders’ marks you have found and the works you keep stay in your browser. Clearing the browser’s data for this site removes them.</p></section>
        <section aria-labelledby="p2"><h2 id="p2">A visit</h2><p>The museum counts which rooms and works are reached, and roughly where people walk. A random number stands for the browser tab, with no name and no advertising cookie. Browsers that ask not to be tracked are not counted. If something breaks, a report of the fault is sent so that it can be mended.</p></section>
        <section aria-labelledby="p7"><h2 id="p7">Other visitors</h2><p>While you walk, others in the museum see your place as a small light with no name. This can be switched off inside, under Help. It passes through Supabase and is not stored by the museum. Whoever leads or joins a tour is shown to the others by name, or as a numbered visitor when not signed in.</p></section>
        <section aria-labelledby="p3"><h2 id="p3">An account</h2><p>An account is only needed to write in the guest book. It holds your name, your email address, what you wrote, and the works you keep while signed in. The museums of block printing, clay and stone share their accounts with this one. A cookie keeps you signed in.</p></section>
        <section aria-labelledby="p4"><h2 id="p4">The Bazaar</h2><p>When you ask about a piece, your name, your email address or telephone number, your message and the pieces you chose are kept so that the workshop can answer. Only the people who run the museum can read them.</p></section>
        <section aria-labelledby="p5"><h2 id="p5">Paying</h2><p>Payment happens on the page of the payment company you choose: Stripe, PayPal or Razorpay. Your card never passes through this site. The museum keeps the amount, the pieces and the company’s reference for the payment.</p></section>
        <section aria-labelledby="p6"><h2 id="p6">Who else is involved</h2><p>The site runs on Vercel, its database on Supabase, and its pictures and works are served by Amazon. Signing in with Google, where it is offered, goes through Google.</p></section>
      </main>
      <Foot />
    </div>
  )
}
