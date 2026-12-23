import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, Logo } from "@/components/icons";
import { LiveCard } from "@/components/landing-motion";
import { Parcel, type ParcelState } from "@/components/parcels";
import { ButtonLink, Nav } from "@/components/ui";
import { closeUp, type Photo, photo } from "@/lib/photos";

const wrap = "mx-auto max-w-[1240px] px-5 sm:px-8";
const section = `${wrap} pt-20 sm:pt-28`;
const heading = "text-[34px] sm:text-[48px]";

export default function Landing() {
  return (
    <div className="text-[17px] leading-[1.5]">
      <div className={wrap}>
        <Nav />
      </div>
      <main>
        <Hero />

        <section className={`${wrap} pt-14 sm:pt-20`}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[28px] sm:text-[36px]">Made after you order</h2>
            <span className="text-[15px] text-soft">Examples</span>
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 md:grid-cols-4">
            {GOODS.map(([name, item, price, how, at]) => (
              <li key={name}>
                <img
                  src={photo(name, 700)}
                  alt={`${item}, an example`}
                  loading="lazy"
                  className={`aspect-[4/5] w-full rounded-[22px] bg-wall object-cover ${at}`}
                />
                <div className="mt-3 flex items-baseline justify-between gap-2 text-[15px] font-semibold sm:text-[17px]">
                  <span>{item}</span>
                  <span>{price}</span>
                </div>
                <div className="text-[15px] text-soft">{how}</div>
              </li>
            ))}
          </ul>
        </section>

        <section className={section}>
          <h2 className={heading}>How it works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5">
            <Step art={<Money />} title="You pay part now">
              The shop gets up to half, to make it. The rest is held, and nobody can move it. Not the shop, and not us.
            </Step>
            <Step art={<Few states={["shut", "asked", "shut", "asked"]} />} title="Nine buyers are asked">
              When the shop says it’s delivered, nine buyers are picked at random: did yours come?
            </Step>
            <Step art={<Few states={["came", "came", "came", "missing"]} />} title="Paid, or refunded">
              Seven yes pays the shop. Three or fewer, and buyers get the held money back. In between, up to 12 more
              are asked.
            </Step>
          </ol>
        </section>

        <section className={`${section} grid gap-8 lg:grid-cols-[1fr_1.7fr] lg:gap-14`}>
          <h2 className={heading}>Why not just pay the shop?</h2>
          <Compare />
        </section>

        <section className={`${section} grid gap-4 md:grid-cols-2 md:gap-5`}>
          <Pitch
            name="dress"
            at="object-[50%_20%]"
            who="For buyers"
            title="Order early without the gamble"
            points={[
              "Most of what you pay waits until buyers say it came.",
              "If it never comes, that part comes back to you.",
              "Picked to answer? It’s one tap.",
            ]}
            href="/try"
            go="Try buying"
          />
          <Pitch
            name="suit"
            at="object-[50%_16%]"
            who="For shops"
            title="Get paid to make it, before you make it"
            points={[
              "Part of every order comes to you up front.",
              "People who don’t know you yet have a reason to trust you.",
              "The rest is yours once buyers say it came.",
            ]}
            href="/sell?practice"
            go="Try selling"
          />
        </section>

        <section className={`${section} grid gap-6 lg:grid-cols-[1fr_1.7fr] lg:gap-14`}>
          <h2 className={heading}>Questions</h2>
          <div>
            <Question ask="What stops a shop faking it?">
              <p>
                Nobody knows which nine will be asked until after the shop says it’s delivered, and nobody sees an
                answer until time is up. So a shop can’t know whose word to buy.
              </p>
              <p>
                It can put up a bond it loses if buyers say no, and we warn buyers when the shop’s own money paid
                for orders. At least seven have to answer before it’s paid, so answer if you’re asked.
              </p>
            </Question>
            <Question ask="What if the nine don’t agree?">
              <p>
                If four, five or six say yes, it’s too close. Up to 12 more buyers are asked, and two in three
                have to say yes.
              </p>
            </Question>
            <Question ask="Who picks the nine?">
              <p>
                A public random number that doesn’t exist until after the shop says “delivered”. Anyone can
                check it.
              </p>
              <Link href="/draw" className="inline-flex min-h-11 items-center font-semibold text-ink underline">
                Check a draw
              </Link>
            </Question>
            <Question ask="Who holds the money?">
              <p>
                Stellar does. It’s a public network that runs the rules by itself. The shop can’t reach the
                held money, and neither can we.
              </p>
            </Question>
            <Question ask="What isn’t covered?">
              <p>
                The part the shop gets at the start, unless it put up a bond. One lost parcel: if yours is one of a few that never
                came, the shop is still paid. And buyers are asked if it came, not if they like it.
              </p>
            </Question>
          </div>
        </section>

        <section className={section}>
          <div className="relative overflow-hidden rounded-[28px] bg-[#f0a202] sm:rounded-[32px]">
            <img
              src={photo("sneakers", 1400)}
              alt=""
              loading="lazy"
              className="h-[260px] w-full object-cover md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[56%]"
            />
            <div className="relative p-7 pb-9 sm:p-14 md:w-[56%]">
              <h2 className={heading}>See a whole preorder in three minutes</h2>
              <p className="mt-4 max-w-[400px]">
                Order with practice money. We play the shop and the other buyers, and you choose how it ends.
              </p>
              <ButtonLink href="/try" look="ink" className="mt-7 sm:w-fit sm:px-8">
                Try it with practice money
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <footer className={`${wrap} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-12 text-[15px]`}>
        <Logo size={22} />
        <p className="text-soft">
          Runs on Futurenet, one of Stellar’s test networks, with practice money. Photos from Unsplash.
        </p>
      </footer>
    </div>
  );
}

function Hero() {
  return (
    <header className="mx-auto max-w-[1240px] px-3 sm:px-8">
      <div className="relative flex min-h-[700px] flex-col justify-end overflow-hidden rounded-[28px] bg-[#141614] text-white sm:rounded-[32px] lg:min-h-[600px] lg:flex-row lg:items-end lg:justify-between">
        <picture className="absolute inset-0">
          <source media="(min-width: 1024px)" srcSet={photo("raincoat", 2000)} />
          <img
            src={closeUp("raincoat", 1100)}
            alt=""
            fetchPriority="high"
            className="absolute inset-x-0 top-0 h-[68%] w-full object-cover object-top lg:inset-auto lg:bottom-[-22%] lg:left-[-6%] lg:h-auto lg:w-[150%] lg:max-w-none"
          />
        </picture>
        <div className="absolute inset-0 bg-linear-to-t from-[#141614] from-40% via-[#141614]/70 via-55% to-transparent to-80% lg:bg-linear-to-r lg:from-[#141614]/80 lg:from-0% lg:via-[#141614]/45 lg:via-45% lg:to-70%" />
        <div className="relative max-w-[620px] p-6 pb-7 sm:p-12 lg:self-center">
          <h1 className="text-[42px] leading-[1.0] tracking-[-0.045em] sm:text-[68px]">
            Pay part now. The rest waits until it comes.
          </h1>
          <p className="mt-5 max-w-[460px] text-lg leading-[1.45] text-white/90 sm:text-xl">
            Nine buyers, picked at random, say if theirs came. Only then does the shop get the rest.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/try" className="sm:w-auto sm:px-8">
              Try it with practice money
            </ButtonLink>
            <ButtonLink href="/sell" look="line" className="sm:w-auto sm:px-8">
              Sell something
            </ButtonLink>
          </div>
        </div>
        <LiveCard className="relative m-7 hidden w-[330px] shrink-0 lg:block" />
      </div>
      <LiveCard className="mt-3 bg-wall! lg:hidden" />
    </header>
  );
}

function Step({ art, title, children }: { art: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="rounded-[24px] bg-wall p-6 sm:p-7">
      <div aria-hidden className="flex h-[84px] items-center">
        {art}
      </div>
      <h3 className="mb-2 mt-6 text-[24px]">{title}</h3>
      <p className="text-soft">{children}</p>
    </li>
  );
}

const Few = ({ states }: { states: ParcelState[] }) => (
  <div className="flex w-full justify-between">
    {states.map((state, i) => (
      <Parcel key={i} state={state} className="h-16" />
    ))}
  </div>
);

/** Step one's picture: where the $50 goes. */
const Money = () => (
  <div className="flex w-full gap-1.5 leading-tight">
    <div className="w-[36%] rounded-l-box rounded-r-md bg-ink px-4 py-3.5 text-white">
      <div className="text-[26px] font-semibold tracking-[-0.02em]">$15</div>
      <div className="text-[14px]">To make it</div>
    </div>
    <div className="flex-1 rounded-l-md rounded-r-box bg-held px-4 py-3.5">
      <div className="flex items-center gap-2 text-[26px] font-semibold tracking-[-0.02em]">
        $35 <Icon name="lock" size={21} />
      </div>
      <div className="text-[14px]">Held</div>
    </div>
  </div>
);

const ROWS: [string, string, string][] = [
  ["If it never comes", "You chase the shop, or your bank.", "You get the held money back."],
  ["Who says it came", "The shop.", "Nine buyers, picked at random."],
  ["Who holds the money", "The shop, from day one.", "Stellar, until buyers say it came."],
  ["What the shop gets first", "Everything.", "Part of it, to make it. Never more than half."],
];

/** Paying a shop up front, next to Ask Nine. */
const Compare = () => (
  <table className="w-full table-fixed text-left align-top text-[15px] leading-snug sm:text-[17px]">
    <thead>
      <tr>
        <td className="w-[27%]" />
        <th scope="col" className="px-3 pb-4 align-bottom font-normal text-soft sm:px-5">
          Pay up front
        </th>
        <th scope="col" className="rounded-t-[22px] bg-held px-3 pb-4 pt-5 align-bottom font-semibold sm:px-5">
          Ask Nine
        </th>
      </tr>
    </thead>
    <tbody>
      {ROWS.map(([what, usual, ours]) => (
        <tr key={what} className="group border-t border-rule align-top">
          <th scope="row" className="py-4.5 pr-2 font-semibold">
            {what}
          </th>
          <td className="px-3 py-4.5 text-soft sm:px-5">{usual}</td>
          <td className="bg-held px-3 py-4.5 font-semibold group-last:rounded-b-[22px] sm:px-5">{ours}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

function Pitch({
  name,
  at,
  who,
  title,
  points,
  href,
  go,
}: {
  name: Photo;
  /** Which part of the photo to keep. */
  at: string;
  who: string;
  title: string;
  points: string[];
  href: string;
  go: string;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[28px] bg-wall">
      <img src={photo(name, 1100)} alt="" loading="lazy" className={`h-[260px] w-full object-cover sm:h-[320px] ${at}`} />
      <div className="flex flex-1 flex-col p-6 sm:p-9">
        <p className="text-soft">{who}</p>
        <h3 className="mt-1 text-[28px] sm:text-[34px]">{title}</h3>
        <ul className="mb-7 mt-5 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex gap-3">
              <Icon name="tick" size={20} weight={3} className="mt-0.5 text-yes" />
              {p}
            </li>
          ))}
        </ul>
        <ButtonLink href={href} look="ink" className="mt-auto sm:w-fit sm:px-8">
          {go}
        </ButtonLink>
      </div>
    </div>
  );
}

function Question({ ask, children }: { ask: string; children: ReactNode }) {
  return (
    <details className="group border-t border-rule last:border-b">
      <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[19px] font-semibold [&::-webkit-details-marker]:hidden">
        {ask}
        <span aria-hidden className="text-3xl font-normal leading-none transition-transform duration-200 group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="max-w-[640px] space-y-2 pb-6 text-soft">{children}</div>
    </details>
  );
}

const GOODS: [Photo, string, string, string, string][] = [
  ["suit", "Ankara two-piece", "$80", "Tailored to your size", "object-[50%_20%]"],
  ["dress", "Wax-print dress", "$60", "Sewn after you order", "object-[50%_25%]"],
  ["bag", "Weekend bag", "$95", "Stitched in one batch", ""],
  ["sneakers", "Custom sneakers", "$70", "Made in your colours", ""],
];
