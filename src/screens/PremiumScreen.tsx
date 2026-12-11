import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  Check,
  CreditCard,
  Download,
  Headphones,
  Loader2,
  Radio,
  Receipt,
  ShieldCheck,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { OFFICIAL_LOGO_URL } from '../data/kongoCatalog';
import { PaymentMethodType, PremiumPlanId } from '../types/music';

interface PremiumScreenProps {
  onBack: () => void;
  onRequireAuth: () => void;
}

export const PremiumScreen: React.FC<PremiumScreenProps> = ({
  onBack,
  onRequireAuth,
}) => {
  const {
    profile,
    firebaseUser,
    cancelPremiumSubscription,
    updateUserProfile,
    t,
  } = useAuth();

  const [upgradeNoticePlan, setUpgradeNoticePlan] = useState<{
    id: PremiumPlanId;
    name: string;
    price: string;
  } | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [savingMethod, setSavingMethod] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const currentPlan = profile?.premiumPlan || 'free';
  const currentMethod = profile?.paymentMethod || 'none';

  const features = [
    {
      icon: <ShieldCheck className="w-5 h-5 text-[#00E640]" />,
      title: t.premium.features.adFree,
      desc: t.premium.features.adFreeDesc,
    },
    {
      icon: <Headphones className="w-5 h-5 text-[#00E640]" />,
      title: t.premium.features.hifi,
      desc: t.premium.features.hifiDesc,
    },
    {
      icon: <Download className="w-5 h-5 text-[#00E640]" />,
      title: t.premium.features.offline,
      desc: t.premium.features.offlineDesc,
    },
    {
      icon: <SkipForward className="w-5 h-5 text-[#00E640]" />,
      title: t.premium.features.skips,
      desc: t.premium.features.skipsDesc,
    },
    {
      icon: <Radio className="w-5 h-5 text-[#00E640]" />,
      title: t.premium.features.exclusive,
      desc: t.premium.features.exclusiveDesc,
    },
  ];

  const plans: {
    id: PremiumPlanId;
    name: string;
    price: string;
    highlight?: boolean;
    details: string[];
  }[] = [
    {
      id: 'solo',
      name: t.premium.plans.solo,
      price: '4,99 $',
      details: ['1 compte personnel', 'Audio Studio 24-bit', 'Téléchargements hors ligne'],
    },
    {
      id: 'duo',
      name: t.premium.plans.duo,
      price: '7,49 $',
      highlight: true,
      details: ['2 comptes indépendants', 'Mix Duo Kinshasa', 'Audio Studio & Hors ligne'],
    },
    {
      id: 'family',
      name: t.premium.plans.family,
      price: '9,99 $',
      details: ['Jusqu’à 6 comptes', 'Contrôle familial', 'Écoute simultanée mondiale'],
    },
    {
      id: 'studio',
      name: t.premium.plans.studio,
      price: '14,99 $',
      details: ['Créateurs & Artistes', 'Analytique d’audience', 'Badge & Avant-premières'],
    },
  ];

  const paymentMethods: { id: PaymentMethodType; label: string; detail: string }[] = [
    { id: 'mobile_money_mpesa', label: 'M-Pesa', detail: 'Mobile Money (RDC & diaspora)' },
    { id: 'mobile_money_orange', label: 'Orange Money', detail: 'Mobile Money sécurisé' },
    { id: 'mobile_money_airtel', label: 'Airtel Money', detail: 'Portefeuille mobile Airtel' },
    { id: 'card', label: 'Visa / Mastercard', detail: 'Carte bancaire internationale' },
    { id: 'none', label: t.settings.labels.undefinedLabel, detail: t.premium.freePlanName },
  ];

  const handleRequestUpgrade = (planId: PremiumPlanId, name: string, price: string) => {
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setUpgradeNoticePlan({ id: planId, name, price });
  };

  const handleConfirmCancel = async () => {
    setCanceling(true);
    const ok = await cancelPremiumSubscription();
    setCanceling(false);
    setCancelModalOpen(false);
    if (ok) {
      setStatusFeedback(t.premium.cancelSuccess);
    }
  };

  const handleSelectPaymentMethod = async (methodId: PaymentMethodType, label: string) => {
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setSavingMethod(true);
    const ok = await updateUserProfile({ paymentMethod: methodId });
    setSavingMethod(false);
    if (ok) {
      setStatusFeedback(`${t.premium.paymentMethodsTitle}: ${label}`);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#191919] hover:bg-[#222222] text-xs font-semibold text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.common.back}
      </button>

      {/* Hero & Current Subscription Summary */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0F2F1B] via-[#121212] to-[#191919] border border-[#00E640]/25 p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-3">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Kongofy Music"
                className="w-10 h-10 object-contain"
              />
              <span className="text-xs font-semibold text-[#00E640]">{t.premium.badge}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold font-display text-white">
              {t.premium.title}
            </h1>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              {t.premium.subtitle}
            </p>
          </div>

          <div className="rounded-2xl bg-black/40 border border-white/10 p-4 min-w-[230px] space-y-2">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              {t.premium.currentSubscriptionTitle}
            </p>
            <p className="text-lg font-bold font-display text-white capitalize">
              {profile?.isPremium
                ? `Kongofy Premium · ${currentPlan}`
                : t.premium.freePlanName}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-zinc-300">
              <CalendarClock className="w-3.5 h-3.5 text-[#00E640] shrink-0" />
              <span>{t.premium.expirationTitle}</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {t.premium.noPaidExpiration}
            </p>
            {profile?.isPremium && (
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="w-full mt-2 py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold text-red-300 cursor-pointer"
              >
                {t.premium.cancelOption}
              </button>
            )}
          </div>
        </div>

        {statusFeedback && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00E640]/15 border border-[#00E640]/30 text-[#00E640] text-xs font-semibold">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusFeedback}</span>
          </div>
        )}
      </section>

      {/* Available Plans */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold font-display text-white">
          {t.premium.availablePlansTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const isActive = currentPlan === plan.id && Boolean(profile?.isPremium);
            return (
              <div
                key={plan.id}
                className={`rounded-3xl p-6 flex flex-col justify-between gap-6 border transition-colors ${
                  plan.highlight
                    ? 'bg-[#191919] border-[#00E640]/50'
                    : 'bg-[#121212] border-white/[0.08]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold font-display text-white">{plan.name}</h3>
                    {plan.highlight && <Sparkles className="w-4 h-4 text-[#00E640]" />}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold font-display text-white tabular-nums">
                      {plan.price}
                    </span>
                    <span className="text-xs text-zinc-400">{t.premium.perMonth}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-zinc-300">
                    {plan.details.map((d, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#00E640] shrink-0" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleRequestUpgrade(plan.id, plan.name, plan.price)}
                  disabled={isActive}
                  className={`w-full min-h-[44px] py-3 px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white/10 text-[#00E640] cursor-default'
                      : 'bg-[#00E640] text-[#080808] hover:brightness-110'
                  }`}
                >
                  {isActive ? t.premium.currentPlan : t.premium.choosePlan}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Payment Methods & Payment History (Adaptive 2-column Desktop/Tablet) */}
      <section className="grid grid-cols-1 desktop:grid-cols-2 gap-6">
        {/* Payment Methods */}
        <div className="rounded-3xl bg-[#111111] border border-white/[0.07] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold font-display text-white">
                {t.premium.paymentMethodsTitle}
              </h2>
              <p className="text-xs text-zinc-400">{t.premium.savePreferredMethod}</p>
            </div>
          </div>

          <div className="space-y-2">
            {paymentMethods.map((method) => {
              const selected = currentMethod === method.id;
              return (
                <button
                  key={method.id}
                  type="button"
                  disabled={savingMethod}
                  onClick={() => void handleSelectPaymentMethod(method.id, method.label)}
                  className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#00E640]/12 border-[#00E640]'
                      : 'bg-[#171717] border-white/[0.06] hover:bg-[#1E1E1E]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{method.label}</p>
                    <p className="text-xs text-zinc-400">{method.detail}</p>
                  </div>
                  {selected && <Check className="w-4 h-4 text-[#00E640] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Payment History (Honest, Zero Simulated Invoices) */}
        <div className="rounded-3xl bg-[#111111] border border-white/[0.07] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold font-display text-white">
                  {t.premium.paymentHistoryTitle}
                </h2>
                <p className="text-xs text-zinc-400">{t.premium.expirationTitle}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#161616] border border-white/[0.06] p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-white">{t.premium.noPaymentHistory}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {t.premium.paymentHistoryNote}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0D1F13] border border-[#00E640]/20 p-4 text-xs text-zinc-300 leading-relaxed">
            {t.premium.checkoutNotConnected}
          </div>
        </div>
      </section>

      {/* Included Features */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold font-display text-white">
          {t.premium.featuresTitle}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-4">
          {features.map((feat, i) => (
            <div
              key={i}
              className="bg-[#121212] rounded-2xl p-5 border border-white/[0.06] space-y-2.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[#00E640]/10 flex items-center justify-center">
                {feat.icon}
              </div>
              <h3 className="text-sm font-bold text-white">{feat.title}</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Billing Gateway Notice Modal (NEVER simulates payment) */}
      {upgradeNoticePlan && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.premium.upgradeNoticeTitle}
        >
          <div className="w-full max-w-md rounded-3xl bg-[#121212] border border-[#00E640]/35 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-display text-white">
                    {t.premium.upgradeNoticeTitle}
                  </h3>
                  <p className="text-xs text-[#00E640]">
                    {upgradeNoticePlan.name} · {upgradeNoticePlan.price} {t.premium.perMonth}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUpgradeNoticePlan(null)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-xl bg-[#1B1B1B] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              {t.premium.upgradeNoticeBody}
            </p>
            <div className="rounded-xl bg-[#181818] border border-white/[0.06] p-3 text-xs text-zinc-400">
              {t.premium.checkoutNotConnected}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setUpgradeNoticePlan(null)}
                className="px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Subscription Confirmation Modal */}
      {cancelModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.premium.cancelConfirmTitle}
        >
          <div className="w-full max-w-md rounded-3xl bg-[#121212] border border-red-500/30 p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold font-display text-white">
              {t.premium.cancelConfirmTitle}
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {t.premium.cancelConfirmBody}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#191919] text-xs font-semibold text-zinc-300 cursor-pointer"
              >
                {t.settings.labels.cancel}
              </button>
              <button
                type="button"
                disabled={canceling}
                onClick={() => void handleConfirmCancel()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {canceling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t.premium.cancelOption}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
