// Content for Figma 3003:34009 "Black Member Landing Screen" (360, Platinum renewal state), with the light dates from
// 3113:710 (2026-12-04: the full year in the header and the period chip). Every string and number here is copied from
// the frame. Nothing is invented.

export const member = {
  name: 'Vineel Thota',
  tierLabel: 'MMTBLACK PLATINUM',
  validity: '16 Aug 2024 - 16 Aug 2027',
  tier: 'Platinum',
};

/** Dark mode's header, Vineel's Gold Dark frame (Figma 3163:10288, 2026-12-01): a Gold member, no name */
export const darkMember = {
  tierLabel: 'MMTBLACK GOLD',
  validity: '16 Aug 2024 - 16 Aug 2027',
};

export const goal = {
  spendTarget: 200000,
  spendDone: 93696,
  bookingsTarget: 4,
  bookingsDone: 3,
  /** The headline's date: Figma 3113:710 keeps the short year here */
  deadline: '16 Aug 27',
  periodLabel: 'From 16 Aug 2026 till today',
  /** Dark mode's period chip (Figma 3163:10288 keeps the short year) */
  darkPeriodLabel: 'From 16 Aug 26 till today',
  detailsCta: 'View Spend Details',
};

export const spendLeft = goal.spendTarget - goal.spendDone; // 1,06,304
export const bookingsLeft = goal.bookingsTarget - goal.bookingsDone; // 1

export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');

/**
 * The progress card's headline, word by word (each word enters on its own). The amounts are
 * the gold (#8c6420) runs. Figma breaks the line after "booking".
 */
export const headline: { text: string; gold?: true; breakAfter?: true }[] = [
  { text: 'Spend' },
  { text: inr(spendLeft), gold: true },
  { text: '&' },
  { text: 'complete' },
  { text: String(bookingsLeft), gold: true },
  { text: 'booking', gold: true, breakAfter: true },
  { text: 'by' },
  ...goal.deadline.split(' ').map((text) => ({ text })),
  { text: 'to' },
  { text: 'continue' },
  { text: 'with' },
  { text: member.tier },
];

export const earnings = {
  title: 'Earnings and Savings',
  /** Figma 3280:24052 (light; no dark frame has it) */
  period: 'From 28 Jan 2025 till today',
  total: 2042,
  totalLabel: 'earned and saved',
  items: [
    { id: 'mycash', amount: 1086, label: 'myCash earned', icon: '/assets/icons/mycash@3x.webp', coin: true },
    { id: 'savings', amount: 956, label: 'Savings', icon: '/assets/icons/savings-24.svg', coin: false },
  ],
};

export type Benefit = {
  id: string;
  title: string;
  /** Figma's 36 × 36 gold render (3282:33393, 2026-12-04), the same in light and dark mode */
  icon: string;
  /** Under the title (Figma's Tag, 4 below it); Figma hides Flight's "Used 2 times" since 2026-12-04 */
  tag?: string;
  /** The details card a tap on the row opens (BenefitDetails.tsx), when Figma has one for it */
  details?: BenefitDetails;
};

/**
 * A benefit's details card, one per row: Figma section 3064:5900 "Benefit Details and Images" for the copy and pictures,
 * and 3282:33359 "Benefit Details Interaction" (2026-12-04) for the carousel they sit in, 294 × 572 in focus. Filling
 * this in is all a row needs: the row-to-card transform, the carousel and the layout are shared.
 */
export type BenefitDetails = {
  /** The picture Figma fills the card's picture frame with (Fill: it covers the frame, centred): 304 wide, as tall as
   *  the frame in focus (344 for F&B, 390 for Flight, 364 for the rest), so it covers the 270 wide frame by its height
   *  in focus and by its width beside it. Copies 608 (Figma's own), 912, 1000 (a 393 px wide 3x phone needs about 996)
   *  and 1216 wide; Cab's source stops at 962. Paths written out in full, so the one-file preview can inline them
   *  (scripts/inline-preview.mjs). Since 2026-12-07 Figma fills some frames from a raw photo
   *  (scripts/make-benefit-pictures.py): Flight's picture is the frame's own crop, 270 wide, and Priority Customer Support's
   *  370 × 370, the whole height showing beside, as in Figma.
   *
   *  `ground` and `short`: a picture that sits in the middle of its frame instead of filling it (Holiday Gift Cards' stack
   *  of cards, Figma 3336:20659), on the frame's own colour, and scaled to `short` in a card beside the one in focus. */
  image: { src: string; srcSet: string; width: number; height: number; ground?: string; short?: number };
  title: string;
  text: string;
  /** The button under the text: it closes the card */
  cta: string;
};

export const benefits = {
  title: 'Your Membership Benefits',
  /** Dark mode's eyebrow title (Figma 3163:10288, drawn uppercase) */
  darkTitle: 'Membership Benefits',
  items: [
    // Figma 3282:33393 (2026-12-04): F&B, Flight and Meal show; Hotel credits, Early check-in, Holiday Gift Cards, Cab
    // and Priority Customer Support behind View more benefits (3282:32502; the two new ones since 2026-12-07). Each row's card is from section 3064:5900: F&B 3054:5493 (F&B and Spa in place of Guaranteed
    // Room Upgrade since 2026-11-28), Flight 3064:3361 (Vineel changed "One" to "1" in Figma on 2026-11-28), Meal
    // 3064:3841, Hotel credits 3064:4373, Early check-in 3064:5365 (the door lock picture, Vineel's pick), Cab 3064:5845
    {
      id: 'fnb-spa',
      title: 'F&B and Spa Discount',
      icon: '/assets/icons/benefit-fnb@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/fnb-spa-912.webp',
          srcSet: '/assets/benefits/fnb-spa-608.webp 608w, /assets/benefits/fnb-spa-912.webp 912w, /assets/benefits/fnb-spa-1000.webp 1000w, /assets/benefits/fnb-spa-1216.webp 1216w',
          width: 304,
          height: 344,
        },
        title: 'Enjoy Spa and dining discounts on participating hotels',
        text: 'Over 4 Lakh members have enjoyed this discounts on food and beverages during their stay',
        cta: 'Okay, Got It',
      },
    },
    {
      id: 'flight-addon',
      title: '25% off on Flight Add-Ons',
      icon: '/assets/icons/benefit-flight@4x.webp',
      details: {
        image: {
          // Figma 3282:30003, the new photo since 2026-12-07
          src: '/assets/benefits/flight-addon-810.webp',
          srcSet: '/assets/benefits/flight-addon-540.webp 540w, /assets/benefits/flight-addon-810.webp 810w, /assets/benefits/flight-addon-888.webp 888w, /assets/benefits/flight-addon-1080.webp 1080w',
          width: 270,
          height: 390,
        },
        title: '1 flight add-on discount availed',
        text: 'Over 8 lakh members have also benefitted from this discount',
        cta: 'Okay, Got It',
      },
    },
    {
      id: 'meal-upgrade',
      title: 'Free Meal Upgrade',
      icon: '/assets/icons/benefit-meal@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/meal-upgrade-912.webp',
          srcSet: '/assets/benefits/meal-upgrade-608.webp 608w, /assets/benefits/meal-upgrade-912.webp 912w, /assets/benefits/meal-upgrade-1000.webp 1000w, /assets/benefits/meal-upgrade-1216.webp 1216w',
          width: 304,
          height: 364,
        },
        title: 'Relish free meals at participating hotels',
        text: '34K members enjoyed complimentary meals with MMTBLACK membership',
        cta: 'Okay, Got It',
      },
    },
    {
      id: 'hotel-credits',
      title: 'Complimentary Hotel Credits',
      icon: '/assets/icons/benefit-credits@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/hotel-credits-912.webp',
          srcSet: '/assets/benefits/hotel-credits-608.webp 608w, /assets/benefits/hotel-credits-912.webp 912w, /assets/benefits/hotel-credits-1000.webp 1000w, /assets/benefits/hotel-credits-1216.webp 1216w',
          width: 304,
          height: 364,
        },
        title: 'Enjoy complimentary hotel credits on participating hotels',
        text: '19,112 members have saved on their spends during stays using hotel credits',
        cta: 'Okay, Got It',
      },
    },
    {
      id: 'early-checkin',
      title: 'Early Check-in & Late Check-out',
      icon: '/assets/icons/benefit-checkin@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/early-checkin-912.webp',
          srcSet: '/assets/benefits/early-checkin-608.webp 608w, /assets/benefits/early-checkin-912.webp 912w, /assets/benefits/early-checkin-1000.webp 1000w, /assets/benefits/early-checkin-1216.webp 1216w',
          width: 304,
          height: 364,
        },
        title: 'Check-in flexibility that can enhance your stay experience',
        text: 'Over 1.2 Lakh members unlocked this privilege with MMTBLACK!',
        cta: 'Okay, Got It',
      },
    },
    {
      // Figma 3336:19942 (row) and 3336:20655 (card in focus), section 3339:20996 "New Benefits" (2026-12-07). The stack
      // of cards: 256 × 285 in the middle of the #f3faff frame in focus (364 tall), 208 × 231.6 beside it (3336:20637);
      // warm onyx round it in dark mode. Figma's title says "than": "that", Vineel's fix (2026-12-07)
      id: 'holiday-gift-cards',
      title: 'Holiday Gift Cards worth ₹7,500',
      icon: '/assets/icons/benefit-gift@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/gift-cards-768.webp',
          srcSet: '/assets/benefits/gift-cards-512.webp 512w, /assets/benefits/gift-cards-768.webp 768w',
          width: 256,
          height: 285,
          ground: 'var(--gift-ground)', // #f3faff; dark mode's frame colour in dark (global.css)
          short: 0.8125, // 208 / 256
        },
        title: 'Gift cards that can help save more on your next holiday',
        text: 'Users saved ₹12,133 on average using MMTBLACK gift cards',
        cta: 'Okay, Got It',
      },
    },
    {
      id: 'cab-addon',
      title: '50% off on Outstation Cab Add-Ons',
      icon: '/assets/icons/benefit-cab@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/cab-addon-912.webp',
          srcSet: '/assets/benefits/cab-addon-608.webp 608w, /assets/benefits/cab-addon-912.webp 912w, /assets/benefits/cab-addon-962.webp 962w',
          width: 304,
          height: 364,
        },
        title: 'Cab discounts that you can avail on your next trip',
        text: 'Users saved ₹165 on average by availing cab discounts with MMTBLACK',
        cta: 'Okay, Got It',
      },
    },
    {
      // Figma 3336:19952 (row) and 3339:20906 (card in focus), section 3339:20996 "New Benefits" (2026-12-07)
      id: 'priority-support',
      title: 'Priority Customer Support',
      icon: '/assets/icons/benefit-support@4x.webp',
      details: {
        image: {
          src: '/assets/benefits/priority-support-1110.webp',
          srcSet: '/assets/benefits/priority-support-740.webp 740w, /assets/benefits/priority-support-1110.webp 1110w, /assets/benefits/priority-support-1212.webp 1212w, /assets/benefits/priority-support-1334.webp 1334w',
          width: 370,
          height: 370,
        },
        title: 'Priority customer support',
        text: 'Assured call pick-up in 30 seconds and a 24x7 priority help desk for MMTBLACK members',
        cta: 'Okay, Got It',
      },
    },
  ] as Benefit[],
  /** The first three rows always show; View more benefits opens and closes the rest (Figma 3282:32933 / 3282:32502) */
  shown: 3,
  more: 'View more benefits',
};

export const about = {
  title: 'About MMTBLACK',
  intro: 'India’s ultimate travel loyalty program that keeps on giving, classified into two tiers',
  eligibility: 'ELIGIBILITY:',
  cta: 'See how the program works',
  tiers: [
    { id: 'gold', name: 'Gold', chips: ['₹50K Spends', '4 Bookings'] },
    { id: 'platinum', name: 'Platinum', chips: ['₹2 Lakh Spends', '4 Bookings'] },
  ] as const,
};

export type CompareValue = string | true;
export type CompareRow =
  | { kind: 'band'; title: string; note?: string }
  /** A row of the table. `note` under the label; `wideNote` spans all three columns below the row */
  | { kind: 'row'; label: string; note?: string; wideNote?: string; gold: CompareValue; platinum: CompareValue; rule?: boolean; bigTick?: true };

export const compare = {
  title: 'Compare Tier Benefits',
  head: 'Benefits',
  gold: { name: 'Gold', note: '(previous tier)' },
  platinum: { name: 'Platinum', note: '(your tier)' },
  /** The member's tier, highlighted */
  yours: 'platinum' as 'gold' | 'platinum',
};

/** Dark mode's header row (Figma 3163:10288): the Gold member's tier highlighted */
export const darkCompare: Omit<typeof compare, 'title' | 'head'> = {
  gold: { name: 'Gold', note: '(your tier)' },
  platinum: { name: 'Platinum', note: '(next tier)' },
  yours: 'gold',
};

export const compareRows: CompareRow[] = [
  { kind: 'band', title: 'Assured myCash', note: '(credited after payment)' },
  { kind: 'row', label: 'On Flight Bookings', gold: '0.5%', platinum: '0.75%', rule: true },
  { kind: 'row', label: 'On Other Bookings', wideNote: 'For Holidays, myCash will be credited post travel completion', gold: '1%', platinum: '1.5%' },
  { kind: 'band', title: 'Hotels and Homestays', note: '(valid on select hotels only)' },
  { kind: 'row', label: 'Extra Discount', gold: 'Min. 10%', platinum: 'Min. 10%', rule: true },
  { kind: 'row', label: 'Guaranteed Room Upgrade*', gold: true, platinum: true, rule: true },
  { kind: 'row', label: 'Guaranteed Meal Upgrade*', gold: true, platinum: true, rule: true },
  { kind: 'row', label: 'Guaranteed Early Check-in*', gold: true, platinum: true, rule: true },
  { kind: 'row', label: 'Guaranteed Late Check-out*', gold: true, platinum: true, rule: true },
  { kind: 'row', label: 'Hotel Credits*', gold: true, platinum: true, rule: true },
  { kind: 'row', label: 'Discount on F&B, Spa etc.*', gold: true, platinum: true },
  { kind: 'band', title: 'Domestic & International Flights', note: '(valid on any one flight add-on per booking)' },
  { kind: 'row', label: 'Discount on Flight Add-ons*', gold: 'Flat 25%', platinum: 'Flat 50%' },
  { kind: 'band', title: 'Holidays', note: 'One gift card applicable on one booking' },
  { kind: 'row', label: 'Gift card worth ₹2,500*', note: '(on bookings of ₹75,000 & more)', gold: '2', platinum: '1', rule: true },
  { kind: 'row', label: 'Gift card worth ₹5,000*', note: '(on bookings of ₹1,25,000 & more)', gold: '-', platinum: '1' },
  { kind: 'band', title: 'Cabs' },
  { kind: 'row', label: 'Discount on Outstation Cab Add-ons', note: '(valid on any one cab add-on per booking)', gold: 'Flat 50%', platinum: 'Flat 100%' },
  { kind: 'band', title: 'Premium Customer Support', note: 'Call pick-up within 30 seconds' },
  { kind: 'row', label: '24x7 Priority Help Desk', gold: true, platinum: true, bigTick: true },
];

/** The scrolled state's app bar title (Figma 3003:34451, Top App Bar): the brand's tier line */
export const appBarTitle = member.tierLabel;
export const darkAppBarTitle = darkMember.tierLabel;

/** The floating button (Figma 3298:5553 "Floating Button Implementation", 3259:20363): a tap scrolls to the benefits */
export const floatingButton = {
  label: 'Explore New Benefits',
};

/** The footer under Compare (Figma 3326:3051): two links with a dot between. No destinations yet (Vineel, 2026-12-07) */
export const footer = {
  links: ['Terms & Conditions', 'FAQ’s'],
};
