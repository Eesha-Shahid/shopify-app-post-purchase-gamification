import { Banner, reactExtension } from "@shopify/ui-extensions-react/checkout";
import GamificationButton from '@src/components/gamification-button';

export default reactExtension(
  "purchase.thank-you.block.render",
  () => <Extension />
);

function Extension() {
  return <Banner>Your extension</Banner>;
}