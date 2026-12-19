import React from 'react';
import Link from "next/link";
import BrandMark from '@/components/BrandMark';

const Footer: React.FC = () => {
  return (
    <footer className="mt-20 border-t border-white/5 bg-transparent py-12 px-6 md:px-12 lg:px-20 xl:px-28">
      <div className="flex flex-col md:flex-row justify-between items-center gap-8">
        <div className="space-y-4 text-center md:text-left">
          <Link href="/" className="flex items-center justify-center md:justify-start gap-2.5 text-xl font-semibold tracking-tight text-white/90">
            <BrandMark size="md" />
            Flicks
          </Link>
          <p className="text-gray-500 text-sm">
            © 2024 Flicks. All Rights Reserved.
          </p>
        </div>

        <div className="flex gap-8 md:gap-12">
          <div className="space-y-2">
            <h4 className="text-white/80 font-semibold text-sm">Genres</h4>
            <ul className="text-gray-400 text-xs space-y-1">
              <li><a href="#" className="hover:text-white transition-colors cursor-pointer block py-0.5">Action</a></li>
              <li><a href="#" className="hover:text-white transition-colors cursor-pointer block py-0.5">Drama</a></li>
              <li><a href="#" className="hover:text-white transition-colors cursor-pointer block py-0.5">Comedy</a></li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="text-white/80 font-semibold text-sm">Help</h4>
            <ul className="text-gray-400 text-xs space-y-1">
              <li><a href="#" className="hover:text-white transition-colors cursor-pointer block py-0.5">FAQ</a></li>
              <li><a href="#" className="hover:text-white transition-colors cursor-pointer block py-0.5">Contact</a></li>
              <li><a href="#" className="hover:text-white transition-colors cursor-pointer block py-0.5">Privacy</a></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
