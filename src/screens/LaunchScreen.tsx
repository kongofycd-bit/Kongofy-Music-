import React from 'react';
import { motion } from 'motion/react';
import { CustomButton } from '../components/CustomButton';
import { useAuth } from '../context/AuthContext';
import { KONGOFY_ASSETS } from '../theme/colors';

interface LaunchScreenProps {
  onConnectPress: () => void;
  onExploreGuest?: () => void;
}

export const LaunchScreen: React.FC<LaunchScreenProps> = ({
  onConnectPress,
  onExploreGuest,
}) => {
  const { t } = useAuth();
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#050505] text-white flex flex-col justify-between desktop:justify-center">
      {/* IMAGE 1: Traditional African/Kongo Patterned Cultural Background */}
      <img
        src={KONGOFY_ASSETS.culturalBackground}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105 pointer-events-none select-none"
      />

      {/* Dark Green (#003B20) and Deep Black (#050505) Gradient Blend */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(5,5,5,0.72) 0%, rgba(0,59,32,0.58) 46%, rgba(5,5,5,0.96) 100%)',
        }}
      />

      {/* Subtle Kongofy Green Ambient Lighting Effects */}
      <div
        aria-hidden="true"
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] md:w-[520px] md:h-[520px] desktop:w-[680px] desktop:h-[680px] rounded-full pointer-events-none blur-[110px] opacity-35"
        style={{ background: 'radial-gradient(circle, #00E640 0%, #003B20 55%, transparent 75%)' }}
      />
      <div
        aria-hidden="true"
        className="absolute bottom-[-80px] left-1/2 -translate-x-1/2 w-[280px] md:w-[440px] h-[220px] rounded-full pointer-events-none blur-[90px] opacity-25"
        style={{ background: '#00E640' }}
      />

      {/* Top Subtle Spacer (Mobile & Tablet) */}
      <div className="relative z-10 h-6 md:h-10 shrink-0 desktop:hidden" />

      {/* Adaptive Showcase Container (Vertical on Mobile/Tablet, Split Stage on Desktop 1200px+) */}
      <div className="relative z-10 w-full max-w-md md:max-w-lg desktop:max-w-6xl mx-auto px-5 sm:px-6 desktop:px-10 py-6 flex-1 desktop:flex-none flex flex-col justify-between desktop:grid desktop:grid-cols-12 desktop:items-center desktop:gap-12">
        {/* Official Brand Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="my-auto desktop:my-0 desktop:col-span-7 flex flex-col items-center desktop:items-start text-center desktop:text-left"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="relative mb-6 md:mb-8 flex items-center justify-center"
          >
            <div
              aria-hidden="true"
              className="absolute inset-4 rounded-full bg-[#00E640]/20 blur-2xl"
            />
            <img
              src={KONGOFY_ASSETS.officialLogo}
              alt="Kongofy Music"
              className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48 desktop:w-52 desktop:h-52 object-contain drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]"
            />
          </motion.div>

          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl desktop:text-6xl font-extrabold tracking-tight text-white">
            {t.brandName}
          </h1>

          <p className="mt-2.5 text-base sm:text-lg md:text-xl font-medium text-[#00E640] tracking-wide">
            {t.slogan}
          </p>

          <p className="hidden desktop:block mt-5 text-base text-zinc-300 max-w-xl leading-relaxed">
            {t.auth.welcomeSubtitle}
          </p>
        </motion.div>

        {/* Primary Action Panel (Thumb-zone on Mobile/Tablet, Glassmorphic Card on Desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="w-full pt-6 pb-4 md:pb-8 desktop:pb-0 desktop:col-span-5"
        >
          <div className="space-y-3 desktop:p-8 desktop:rounded-3xl desktop:bg-[#151515]/80 desktop:backdrop-blur-2xl desktop:border desktop:border-white/10 desktop:shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
            <div className="hidden desktop:block space-y-1.5 pb-2">
              <h2 className="font-display text-2xl font-bold text-white">
                {t.auth.launchReadyTitle}
              </h2>
              <p className="text-sm text-[#A0A0A0]">
                {t.auth.launchReadySubtitle}
              </p>
            </div>

            <CustomButton
              label={t.auth.signIn}
              variant="primary"
              onClick={onConnectPress}
            />

            {onExploreGuest && (
              <button
                type="button"
                onClick={onExploreGuest}
                className="w-full min-h-[44px] text-xs sm:text-sm font-medium text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
              >
                {t.auth.continueGuest}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
