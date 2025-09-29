import { reactExtension } from "@shopify/ui-extensions-react/checkout";
import GamificationButton from '@src/components/gamification-button';

export const ThankYouExtension = reactExtension(
  "purchase.thank-you.block.render",
  () => <GamificationButton />
);