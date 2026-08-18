import { useState, useEffect } from 'react';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const ONBOARDING_KEY = 'time-garden-onboarding-done';

interface Step {
  emoji: string;
  title: string;
  description: string;
}

const STEPS: Step[] = [
  {
    emoji: '🌱',
    title: '欢迎来到时间花园！',
    description:
      '在这里，你的每一分钟专注都会化作阳光和雨露，让花园里的植物茁壮成长。用番茄钟专注，用时间收获一片繁花似锦。',
  },
  {
    emoji: '🌻',
    title: '种下你的第一颗种子',
    description:
      '我们送了你 3 颗免费种子！去花园页面，选一块空地，种下你的第一颗种子吧。看着它从种子发芽、成长、开花，就像你的专注力在成长一样。',
  },
  {
    emoji: '🍅',
    title: '开始你的第一个番茄钟',
    description:
      '开启一个 25 分钟的番茄钟，专注完成后你将获得时间铅笔 🖊️。时间铅笔可以在商店购买种子、肥料和装饰，让你的花园更加美丽。',
  },
  {
    emoji: '🧭',
    title: '跟着顶部的目标栏前进！',
    description:
      '页面顶部有一条"新手目标"进度栏：种下第一颗种子 → 完成第一个番茄钟 → 完成第一次雕刻。每达成一步，花园都会立刻给你看得见的回应。点击目标栏里的步骤就能直达对应页面！',
  },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */
export default function OnboardingGuide() {
  const [currentStep, setCurrentStep] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const done = localStorage.getItem(ONBOARDING_KEY);
    if (!done) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const step = STEPS[currentStep];
  const isLast = currentStep === STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      localStorage.setItem(ONBOARDING_KEY, 'true');
      setVisible(false);
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    setVisible(false);
  };

  return (
    <div className="onboarding-overlay">
      <div className="onboarding-card" style={{ position: 'relative' }}>
        {/* Skip button */}
        {!isLast && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleSkip}
            style={{ position: 'absolute', top: '12px', right: '12px' }}
          >
            跳过
          </button>
        )}

        {/* Emoji */}
        <div className="onboarding-emoji">{step.emoji}</div>

        {/* Title */}
        <h2>{step.title}</h2>

        {/* Description */}
        <p>{step.description}</p>

        {/* Action button */}
        <button className="btn btn-primary btn-lg" onClick={handleNext} style={{ width: '100%' }}>
          {isLast ? '开始探索 🚀' : '下一步 →'}
        </button>

        {/* Progress dots */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '8px',
            marginTop: 'var(--space-lg)',
          }}
        >
          {STEPS.map((_, idx) => (
            <div
              key={idx}
              style={{
                width: idx === currentStep ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor:
                  idx === currentStep
                    ? 'var(--color-primary)'
                    : idx < currentStep
                      ? 'var(--color-primary-light)'
                      : 'var(--border-color)',
                transition: 'all var(--transition-normal)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
