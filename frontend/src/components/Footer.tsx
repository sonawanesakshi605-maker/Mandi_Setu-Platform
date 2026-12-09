import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#E3E9DC] bg-[#123D2B] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <Sprout className="h-6 w-6 text-[#F4B942]" aria-hidden="true" />
            <span className="font-heading text-lg font-bold">MANDISETU</span>
          </div>
          <p className="mt-3 text-sm text-[#B9DBA5]">
            Transparent agricultural market intelligence, net realization comparison, verified buyer connectivity, and FPO collective selling for Indian farmers.
          </p>
        </div>

        <div>
          <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#F4B942]">Platform</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#E3E9DC]">
            <li><Link to="/markets" className="hover:underline">Live Mandi Prices</Link></li>
            <li><Link to="/compare" className="hover:underline">Net Realization Calculator</Link></li>
            <li><Link to="/fpo" className="hover:underline">FPO Collective Selling</Link></li>
            <li><Link to="/buyers" className="hover:underline">Verified Buyers</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#F4B942]">Support & Help</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#E3E9DC]">
            <li><Link to="/ai-assistant" className="hover:underline">AI Selling Assistant</Link></li>
            <li><a href="mailto:support@mandisetu.in" className="hover:underline">Contact: support@mandisetu.in</a></li>
            <li><span>Kisan Helpline (Sample): 1800-180-1551</span></li>
          </ul>
        </div>

        <div>
          <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-[#F4B942]">Trust & Legal</h3>
          <ul className="mt-3 space-y-2 text-sm text-[#E3E9DC]">
            <li><span>Privacy Policy: Data collected only for mandi & order matching.</span></li>
            <li><span>Terms: Estimated net realization & AI advice are not guaranteed outcomes.</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-[#B9DBA5]">
        © {new Date().getFullYear()} MANDISETU — PromptWars × HackAegis Problem Statement 2.
      </div>
    </footer>
  );
}
