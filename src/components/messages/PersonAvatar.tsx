import { initials, type Person } from '@/lib/messaging';
import { resolveFundraiserImage, transformedFundraiserImage, type FundraiserImageSource } from '@/lib/fundraiserImages';

const SIZES = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-12 w-12 text-base' } as const;

/**
 * A person in Messages: their photo, or their initials on the brand blue (people's letter badges use the
 * `verify` token); the CouponDonation team shows the logo. With `fundraiser`, the fundraiser's photo sits in
 * the corner, so a glance says who and what about. `online` adds the "here now" dot.
 */
export function PersonAvatar({ person, size = 'md', fundraiser, online = false, className = '' }: {
  person: Person | null | undefined; size?: keyof typeof SIZES; fundraiser?: FundraiserImageSource | null; online?: boolean; className?: string;
}) {
  const photo = fundraiser ? transformedFundraiserImage(resolveFundraiserImage(fundraiser), 96, 70) : null;
  const name = person?.name ?? 'CouponDonation member';
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      {person?.team ? (
        <span className={`${SIZES[size]} flex items-center justify-center overflow-hidden rounded-full bg-background ring-1 ring-border`}>
          <img src="/brand/logo-256.webp" alt="" className="h-[78%] w-[78%] object-contain" width={48} height={48} loading="lazy" decoding="async" />
        </span>
      ) : person?.avatar_url ? (
        <img src={person.avatar_url} alt="" className={`${SIZES[size]} rounded-full bg-secondary object-cover`} loading="lazy" decoding="async" />
      ) : (
        <span aria-hidden="true" className={`${SIZES[size]} flex items-center justify-center rounded-full bg-verify font-semibold text-verify-foreground`}>{initials(name)}</span>
      )}
      {photo && size === 'lg' && (
        <img src={photo} alt="" className="absolute -bottom-1 -right-1.5 h-5 w-5 rounded-[5px] object-cover ring-2 ring-background" loading="lazy" decoding="async" />
      )}
      {online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-primary ring-2 ring-background" aria-label="Here now" />}
    </span>
  );
}
