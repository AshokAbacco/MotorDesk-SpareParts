// client/src/landingPages/components/Footer.jsx
import { Bike, Car, Cog, FileText, Mail, MapPin, Phone, Store } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { APP_NAME } from '../../shared/utils/constants.js';

const ADDRESS = 'No 12, 13 & 12/A, Kirthan Arcade, 3rd Floor, Aditya Nagar, Sandeep Unnikrishnan Road, Bangalore - 560097';

const CONTACT = [
  { icon: Mail, label: 'support@themotordesk.com', href: 'mailto:support@themotordesk.com' },
  { icon: Phone, label: '+91 99724 52044', href: 'tel:+919972452044' },
  { icon: MapPin, label: ADDRESS, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`, external: true },
];

const DEVELOPER = { name: 'Abacco Technology', href: 'https://www.abaccotech.com/' };

const COLUMNS = [
  {
    title: 'Shop parts',
    links: [
      { to: '/shop?vehicleType=CAR', label: 'Car parts' },
      { to: '/shop?vehicleType=BIKE', label: 'Bike parts' },
      { to: '/shop?sort=newest', label: 'Fresh in stock' },
      { to: '/shop', label: 'All parts' },
    ],
  },
  {
    title: 'Your account',
    links: [
      { to: '/my-orders', label: 'My orders' },
      { to: '/cart', label: 'Cart' },
      { to: '/account', label: 'Profile & addresses' },
      { to: '/login', label: 'Log in' },
    ],
  },
  {
    title: 'For shop owners',
    links: [
      { to: '/pricing', label: 'Plans & pricing' },
      { to: '/pricing', label: `Sell on ${APP_NAME}` },
      { to: '/login', label: 'Shop owner login' },
    ],
  },
];

const PROMISES = [
  { icon: Store, text: 'Verified local shops' },
  { icon: FileText, text: 'GST invoice with every order' },
  { icon: Car, text: 'Car parts' },
  { icon: Bike, text: 'Bike parts' },
];

const linkCls = 'rounded text-slate-300 transition hover:text-amberline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amberline';

export default function Footer() {
  // The home page already ends with a big shop-owner section, so the strip is shown on every other page
  const showShopStrip = useLocation().pathname !== '/';

  return (
    <footer className="relative overflow-hidden bg-[#0B1F4B] text-white">
      {/* Same road-marking texture as the home page hero */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:repeating-linear-gradient(115deg,#fff_0_2px,transparent_2px_46px)]" />

      <div className="relative mx-auto max-w-7xl px-4">
        {/* Shop-owner strip */}
        {showShopStrip && (
        <div className="flex flex-col items-start justify-between gap-4 border-b border-white/10 py-8 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-3xl font-bold leading-none">Run a spare parts shop?</p>
            <p className="mt-2 text-sm text-slate-300">Billing, stock and online orders in one place. Plans from ₹350 / month.</p>
          </div>
          <Link to="/pricing" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amberline px-5 py-2.5 font-semibold text-slate-900 transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40">
            <Store className="h-4 w-4" /> Register your shop
          </Link>
        </div>
        )}

        <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-3">
            <Link to="/" className="inline-flex items-center gap-2 font-display text-2xl font-bold">
              <Cog className="h-6 w-6 text-amberline" /> {APP_NAME}
            </Link>
            <p className="mt-3 max-w-sm text-sm text-slate-300">
              Genuine car and bike spare parts from trusted local shops. Compare prices, order online, and get a GST invoice from the selling shop.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {PROMISES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-xs text-slate-200 ring-1 ring-white/10">
                  <Icon className="h-3.5 w-3.5 text-amberline" /> {text}
                </li>
              ))}
            </ul>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="text-sm lg:col-span-2">
              <p className="mb-3 font-semibold text-white">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}><Link to={l.to} className={linkCls}>{l.label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Get in touch */}
          <address className="text-sm not-italic lg:col-span-3">
            <p className="mb-3 font-semibold text-white">Get in Touch</p>
            <ul className="space-y-3">
              {CONTACT.map(({ icon: Icon, label, href, external }) => (
                <li key={label} className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-amberline" />
                  <a
                    href={href}
                    className={`${linkCls} break-words leading-relaxed`}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </address>
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-start justify-between gap-2 border-t border-white/10 py-6 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
          <p className="text-xs text-slate-400">
            Built &amp; Developed by{' '}
            <a
              href={DEVELOPER.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-200 transition hover:text-amberline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amberline rounded"
            >
              {DEVELOPER.name}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}