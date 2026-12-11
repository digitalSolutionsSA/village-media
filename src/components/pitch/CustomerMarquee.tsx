import { useMemo, type CSSProperties } from 'react'
import type { Ad } from '../../lib/live'
import { SignUpButton } from '../SignUp'

/**
 * The customers whose ads are live on the tuk-tuk tablets, straight from the ad platform's active
 * creatives, as an endless marquee beside the hero headline: a vertical column from lg up, a
 * horizontal strip below that. Pauses under the pointer. Renders nothing until there's a customer ad.
 */

/** Our own ads, not customers'. */
const HOUSE_ADS = /^village (media|tuks?)\b/i
/** Seconds each card takes to pass, so the speed stays the same however many customers there are. */
const SECONDS_PER_CARD = 4
/** Each copy of the loop is padded out to at least this many cards, so a short list still fills the track. */
const MIN_CARDS = 6

/**
 * Supabase serves resized WebP copies of storage images (the uploads are 2–3 MB PNGs). It needs the
 * height too: given only a width it keeps the original height and crops. Ads are 16:9, like the tablets.
 */
const resized = (url: string, width: number) =>
  url.includes('/storage/v1/object/public/')
    ? `${url.replace('/object/public/', '/render/image/public/')}?width=${width}&height=${Math.round((width * 9) / 16)}&resize=cover&quality=70`
    : url

/** The advertiser name is usually blank, so fall back to the title without its "#2". */
const advertiserOf = (ad: Ad) => ad.advertiser_name?.trim() || ad.title.replace(/\s*#\d+$/, '').trim()

interface Customer {
  key: string
  name: string
  /** An image ad if they have one (cheaper than a video), else their first ad. */
  ad: Ad
  count: number
}

function CustomerCard({ customer, hidden }: { customer: Customer; hidden: boolean }) {
  const { ad, name, count } = customer
  return (
    <li aria-hidden={hidden} className="w-56 shrink-0 sm:w-64 lg:w-full">
      <figure className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl shadow-black/60">
        {ad.media_type === 'video' ? (
          <video src={ad.media_url} muted autoPlay loop playsInline preload="metadata" aria-hidden className="h-full w-full object-cover" />
        ) : (
          <img src={resized(ad.media_url, 640)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        )}
        <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 pb-2 pt-8">
          <span className="block truncate text-sm font-extrabold uppercase italic text-white sm:text-base">{name}</span>
          <span className="text-[11px] text-zinc-300">{count > 1 ? `${count} ads` : '1 ad'} on rotation</span>
        </figcaption>
      </figure>
    </li>
  )
}

export function CustomerMarquee({ ads, className = '' }: { ads: Ad[]; className?: string }) {
  const customers = useMemo(() => {
    const byKey = new Map<string, Customer>()
    for (const ad of ads) {
      const name = advertiserOf(ad)
      if (HOUSE_ADS.test(name) || HOUSE_ADS.test(ad.title)) continue
      const key = ad.client_id ?? name.toLowerCase()
      const found = byKey.get(key)
      if (!found) byKey.set(key, { key, name, ad, count: 1 })
      else {
        found.count++
        if (found.ad.media_type === 'video' && ad.media_type === 'image') found.ad = ad
      }
    }
    return [...byKey.values()]
  }, [ads])

  if (!customers.length) return null

  // One copy of the loop, padded with repeats; the track holds two copies and slides by one.
  const loop = Array.from({ length: Math.ceil(MIN_CARDS / customers.length) }, () => customers).flat()
  const style = { '--marquee-duration': `${loop.length * SECONDS_PER_CARD}s` } as CSSProperties

  return (
    <aside
      aria-label="Businesses advertising with Village Media"
      className={`motion-safe:animate-[marquee-in_1.2s_0.6s_cubic-bezier(0.16,1,0.3,1)_both] ${className}`}
    >
      <p className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em] text-zinc-300">
        <span className="h-2 w-2 animate-pulse rounded-full bg-logo-red" aria-hidden />
        On screen now
      </p>

      <div className="marquee group relative overflow-hidden motion-reduce:overflow-auto lg:h-[min(34rem,62svh)] lg:[@media(max-height:820px)]:h-[min(26rem,56svh)]">
        <div
          style={style}
          className="flex w-max gap-(--marquee-gap) [--marquee-gap:0.75rem] group-hover:[animation-play-state:paused] motion-safe:animate-[marquee-x_var(--marquee-duration)_linear_infinite] lg:w-full lg:flex-col lg:[--marquee-gap:1rem] lg:motion-safe:animate-[marquee-y_var(--marquee-duration)_linear_infinite]"
        >
          {[0, 1].map((copy) => (
            <ul key={copy} className="contents">
              {loop.map((customer, i) => (
                // Only the first appearance of each customer is read out; the repeats are decoration.
                <CustomerCard key={`${copy}-${i}`} customer={customer} hidden={copy > 0 || i >= customers.length} />
              ))}
            </ul>
          ))}
        </div>
      </div>

      <SignUpButton className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-logo-green/60 bg-zinc-950/60 px-4 py-3 text-center text-sm font-extrabold uppercase italic text-logo-green backdrop-blur hover:border-logo-green hover:bg-logo-green/10 sm:w-auto lg:w-full">
        ＋ Your business here
      </SignUpButton>
    </aside>
  )
}
