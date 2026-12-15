import { t } from '@/shared/i18n/t';
import { notify } from '@/shared/notify';
import { BRAND_NAME } from '@/config/branding';
import {
  IconBrandFacebook,
  IconBrandTwitter,
  IconBrandGoogle,
  IconBrandApple,
} from '@tabler/icons-react';
import { BRAND_MARKS } from '@/styles/colors';

interface MobileSocialButtonsProps {
  mode?: 'signin' | 'signup';
}

export const MobileSocialButtons = ({ mode = 'signin' }: MobileSocialButtonsProps) => {
  const handleSocialClick = (provider: string) => {
    notify.info({
      title: `${provider} Authentication`,
      message: `${provider} SSO sign-${mode === 'signin' ? 'in' : 'up'} is configured for ${BRAND_NAME} organization credentials. Please sign in with your employee email.`,
    });
  };

  return (
    <div className="mobile-social-container">
      <button
        type="button"
        className="mobile-social-btn"
        onClick={() => handleSocialClick('Facebook')}
        aria-label={t('Sign in with Facebook')}
      >
        <IconBrandFacebook size={22} color={BRAND_MARKS.facebook} />
      </button>

      <button
        type="button"
        className="mobile-social-btn"
        onClick={() => handleSocialClick('Twitter')}
        aria-label={t('Sign in with Twitter')}
      >
        <IconBrandTwitter size={22} color={BRAND_MARKS.twitter} />
      </button>

      <button
        type="button"
        className="mobile-social-btn"
        onClick={() => handleSocialClick('Google')}
        aria-label={t('Sign in with Google')}
      >
        <IconBrandGoogle size={22} color={BRAND_MARKS.googleRed} />
      </button>

      <button
        type="button"
        className="mobile-social-btn"
        onClick={() => handleSocialClick('Apple')}
        aria-label={t('Sign in with Apple')}
      >
        <IconBrandApple size={22} color={BRAND_MARKS.appleOnLight} />
      </button>
    </div>
  );
};
