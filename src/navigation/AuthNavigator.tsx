import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { LaunchScreen } from '../screens/LaunchScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { KONGOFY_ASSETS } from '../theme/colors';

interface AuthNavigatorProps {
  initialRoute?: 'launch' | 'auth';
  initialAuthTab?: 'login' | 'register';
  onAuthenticated: () => void;
  onExploreGuest?: () => void;
}

export const AuthNavigator: React.FC<AuthNavigatorProps> = ({
  initialRoute = 'launch',
  initialAuthTab = 'login',
  onAuthenticated,
  onExploreGuest,
}) => {
  const { t } = useAuth();
  const [route, setRoute] = useState<'launch' | 'auth'>(initialRoute);
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialAuthTab);

  if (route === 'launch') {
    return (
      <LaunchScreen
        onConnectPress={() => {
          setActiveTab('login');
          setRoute('auth');
        }}
        onExploreGuest={onExploreGuest}
      />
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050505] text-white flex flex-col justify-center py-6 sm:py-8 px-4 sm:px-6 desktop:px-10">
      {/* Cultural Kongo Background Texture + Dark Green & Black Blend */}
      <img
        src={KONGOFY_ASSETS.culturalBackground}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="fixed inset-0 w-full h-full object-cover opacity-20 pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(0,230,64,0.16) 0%, rgba(0,59,32,0.42) 32%, rgba(5,5,5,0.96) 78%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-w-md md:max-w-lg desktop:max-w-5xl w-full mx-auto"
      >
        <div className="desktop:grid desktop:grid-cols-12 desktop:gap-10 desktop:items-center">
          {/* Desktop Left Cultural Brand Showcase */}
          <div className="hidden desktop:flex desktop:col-span-5 flex-col items-start space-y-6 pr-4">
            <button
              type="button"
              onClick={() => setRoute('launch')}
              className="min-h-[44px] px-4 rounded-2xl bg-[#151515]/85 backdrop-blur-md border border-white/10 inline-flex items-center gap-2 text-xs font-semibold text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t.nav.home}</span>
            </button>

            <img
              src={KONGOFY_ASSETS.officialLogo}
              alt={t.brandName}
              className="w-32 h-32 object-contain drop-shadow-[0_14px_28px_rgba(0,230,64,0.2)]"
            />

            <div className="space-y-2">
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
                {t.brandName}
              </h1>
              <p className="text-lg font-medium text-[#00E640]">
                {t.slogan}
              </p>
              <p className="text-sm text-zinc-300 leading-relaxed pt-2">
                {t.auth.welcomeSubtitle}
              </p>
            </div>
          </div>

          {/* Auth Card Column */}
          <div className="desktop:col-span-7 space-y-5">
            {/* Top Header on Mobile & Tablet */}
            <div className="flex items-center justify-between desktop:hidden">
              <button
                type="button"
                onClick={() => setRoute('launch')}
                className="min-w-[44px] min-h-[44px] px-3 rounded-2xl bg-[#151515]/85 backdrop-blur-md border border-white/10 inline-flex items-center gap-2 text-xs font-semibold text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t.nav.home}</span>
              </button>

              <div className="flex items-center gap-2.5">
                <img
                  src={KONGOFY_ASSETS.officialLogo}
                  alt={t.brandName}
                  className="w-9 h-9 object-contain"
                />
                <div className="text-right">
                  <p className="font-display text-sm font-bold text-white leading-tight">
                    {t.brandName}
                  </p>
                  <p className="text-[11px] text-[#00E640]">{t.slogan}</p>
                </div>
              </div>
            </div>

            {/* Glassmorphic Auth Card */}
            <div className="rounded-3xl bg-[#151515]/80 backdrop-blur-2xl border border-white/10 p-5 sm:p-7 md:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-6">
              {/* Two Main Tabs: [ Connexion ] [ S'inscrire ] */}
              <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#050505]/85 border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className={`min-h-[44px] rounded-xl text-sm font-display font-semibold transition-all cursor-pointer ${
                    activeTab === 'login'
                      ? 'bg-gradient-to-r from-[#00E640] to-[#00B833] text-white shadow-md shadow-[#00E640]/20'
                      : 'text-[#A0A0A0] hover:text-white'
                  }`}
                >
                  {t.auth.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className={`min-h-[44px] rounded-xl text-sm font-display font-semibold transition-all cursor-pointer ${
                    activeTab === 'register'
                      ? 'bg-gradient-to-r from-[#00E640] to-[#00B833] text-white shadow-md shadow-[#00E640]/20'
                      : 'text-[#A0A0A0] hover:text-white'
                  }`}
                >
                  {t.auth.registerTab}
                </button>
              </div>

              {activeTab === 'login' ? (
                <LoginScreen
                  onSwitchToRegister={() => setActiveTab('register')}
                  onSuccess={onAuthenticated}
                />
              ) : (
                <RegisterScreen
                  onSwitchToLogin={() => setActiveTab('login')}
                  onSuccess={onAuthenticated}
                />
              )}
            </div>

            {onExploreGuest && (
              <button
                type="button"
                onClick={onExploreGuest}
                className="w-full min-h-[44px] text-xs font-medium text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
              >
                {t.auth.continueGuest}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
