import { prefetchApply } from '@/lib/applyRoute';
import { lazy, useEffect } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { HeroSection } from '@/components/landing/HeroSection';
import { WhatWeDo } from '@/components/landing/WhatWeDo';
import { SEO } from '@/components/SEO';
import { LazyOnView } from '@/components/LazyOnView';
import { Reveal } from '@/components/ui/editorial-motion';
import { prefetchWhenIdle } from '@/lib/idlePrefetch';

// Below-the-fold sections — lazy chunks, mounted as the user scrolls. Their code is
// also fetched in idle time after the opening, so scrolling never waits on a download.
import { LiveActivityBar } from '@/components/landing/LiveActivityBar';
import { StartFundraiserBar } from '@/components/landing/StartFundraiserBar';
const sectionCode = {
  stories: () => import('@/components/landing/ImpactStories'),
  proof: () => import('@/components/proof/ProofSections'),
  transparency: () => import('@/components/landing/TrustTransparency'),
  donationFlow: () => import('@/components/landing/DonationFlow'),
  testimonials: () => import('@/components/landing/TestimonialsSection'),
  dashboard: () => import('@/components/landing/ImpactDashboard'),
  leaderboard: () => import('@/components/landing/BrandLeaderboard'),
  cta: () => import('@/components/landing/CTASection'),
  footer: () => import('@/components/layout/Footer'),
};
const ImpactStories = lazy(() => sectionCode.stories().then(m => ({ default: m.ImpactStories })));
const CompletedCampaigns = lazy(() => sectionCode.proof().then(m => ({ default: m.CompletedCampaigns })));
const TrustTransparency = lazy(() => sectionCode.transparency().then(m => ({ default: m.TrustTransparency })));
const DonationFlow = lazy(() => sectionCode.donationFlow().then(m => ({ default: m.DonationFlow })));
const TestimonialsSection = lazy(() => sectionCode.testimonials().then(m => ({ default: m.TestimonialsSection })));
const ImpactDashboard = lazy(() => sectionCode.dashboard().then(m => ({ default: m.ImpactDashboard })));
const CTASection = lazy(() => sectionCode.cta().then(m => ({ default: m.CTASection })));
const Footer = lazy(() => sectionCode.footer().then(m => ({ default: m.Footer })));

const Index = () => {
  // Page order, one module per idle period (BrandLeaderboard is ImpactDashboard's own lazy chart).
  useEffect(() => prefetchWhenIdle([...Object.values(sectionCode), prefetchApply]), []);

  return (
    <div className="min-h-dvh bg-background">
      <SEO
        title="CouponDonation: World's Most Trusted Crowdfunding Platform"
        description="World's most trusted crowdfunding platform. CouponDonation is transforming giving: donated money becomes coupons, with trackable, transparent giving for every donor."
        path="/"
      />
      <Navbar />
      <main>
        {/* 1. Human-centered hero with featured story */}
        <HeroSection />

        <LiveActivityBar />

        <WhatWeDo />

        <LazyOnView minHeight={1150} intrinsicSize={{ mobile: 1150, tablet: 680, desktop: 1900 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <ImpactStories />
            <CompletedCampaigns limit={3} compact />
          </>
        </LazyOnView>

        <LazyOnView minHeight={1100} intrinsicSize={{ mobile: 1550, tablet: 990, desktop: 1100 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <TrustTransparency />
          </>
        </LazyOnView>


        <section className="bg-background py-8 lg:py-14">
          <div className="container mx-auto max-w-6xl px-4">
            {/* A heading, so this block has one for search engines and screen readers (Duck.Design audit); it looks as before. */}
            <Reveal className="max-w-5xl font-display text-[2.5rem] leading-[1.12] tracking-normal text-foreground md:text-[3.5rem] lg:text-[4.5rem]"><h2>We don't track the person. We track the money.</h2></Reveal>
          </div>
        </section>

        <LazyOnView minHeight={1120} intrinsicSize={{ mobile: 1190, tablet: 1100, desktop: 1120 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <DonationFlow />
          </>
        </LazyOnView>

        <LazyOnView minHeight={845} intrinsicSize={{ mobile: 845, tablet: 885, desktop: 810 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <TestimonialsSection />
          </>
        </LazyOnView>

        <LazyOnView minHeight={1180} intrinsicSize={{ mobile: 1180, tablet: 1170, desktop: 1120 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <ImpactDashboard />
          </>
        </LazyOnView>

        <LazyOnView minHeight={800} intrinsicSize={{ mobile: 800, tablet: 890, desktop: 580 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <CTASection />
          </>
        </LazyOnView>
      </main>
      {/* Phones: a green "Start a fundraiser" bar at the bottom of the screen that steps aside at the footer. */}
      <StartFundraiserBar>
        <LazyOnView minHeight={2320} intrinsicSize={{ mobile: 2320, tablet: 1890, desktop: 1810 }} rootMargin="900px" contentVisibilityAuto>
          <>
            <Footer />
          </>
        </LazyOnView>
      </StartFundraiserBar>
    </div>
  );
};

export default Index;
