import { reactExtension } from "@shopify/ui-extensions-react/checkout";
import GamificationButton from '@src/components/gamification-button';

export default reactExtension(
  "purchase.thank-you.block.render",
  () => <GamificationButton />
);