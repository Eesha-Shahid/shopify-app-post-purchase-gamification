import { useState } from "react";
import { ActionFunctionArgs, HeadersFunction } from "react-router";
import { authenticate } from "app/shopify.server";
import { emailQueue } from "redis/queue";
import { SupportFormType } from "app/definitions/types";
import { Accordion, PageLayout, SupportForm, Typography } from "app/components";
import { EmailJobData } from "redis/types";
import { boundary } from "@shopify/shopify-app-react-router/server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = Object.fromEntries(await request.formData()) as unknown as SupportFormType;
  await emailQueue.add("support-request", {
    type: "support-request",
    sender: {
      name: `${formData.firstName} ${formData.lastName}`,
      email: formData.email
    },
    phone: formData.phone,
    message: formData.message,
    shop: `https://${session.shop}`
  } as EmailJobData)
  return null;
};


export default function SupportPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  
  const handleToggle = (index: number) => {
    setOpenIndex(prev => (prev === index ? null : index));
  };
  
  let globalIndexCounter = 0;
  const getNextIndex = () => globalIndexCounter++;

  const renderGettingStarted = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="1. Getting Started"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "1.1 What is this app and how does it work?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  This app adds <strong>post-purchase gamification</strong> to
                  your store.
                </s-paragraph>
                <s-paragraph>
                  After a customer completes a purchase, they receive{" "}
                  <strong>game credits</strong> based on how much they spend. They
                  can then use these credits to play interactive games and win
                  rewards such as discounts, free products, or special prizes.
                </s-paragraph>
                <s-paragraph>This helps you:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>Increase average order value (AOV)</s-list-item>
                  <s-list-item>Encourage repeat purchases</s-list-item>
                  <s-list-item>
                    Create a more engaging customer experience
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "1.2 How do customers access the game?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Customers can access their game in two ways:
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    <strong>Immediately:</strong> On the “Thank You” page after
                    checkout
                  </s-list-item>
                  <s-list-item>
                    <strong>Later:</strong> Via an automated email with their
                    unique game link
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "1.3 Can I preview the game before going live?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Yes. You can use <strong>Preview Mode</strong> in the campaign
                  editor to experience the game exactly like a customer, without
                  using real credits.
                </s-paragraph>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderCampaignSetup = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="2. Campaign Setup"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "2.1 How do I create a campaign?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Follow these steps:</s-paragraph>
                <s-ordered-list>
                  <s-list-item>
                    Go to <strong>“Gamification Post Purchase Campaign”</strong>
                  </s-list-item>
                  <s-list-item>
                    Click <strong>“Create New Gamification Campaign”</strong>
                  </s-list-item>
                  <s-list-item>Select a game type</s-list-item>
                  <s-list-item>
                    Set your <strong>game credit system</strong> (e.g. spending
                    $100 = 1 game credit)
                  </s-list-item>
                  <s-list-item>
                    Add prizes and configure the prize’s winning probability
                  </s-list-item>
                  <s-list-item>Set your campaign schedule</s-list-item>
                  <s-list-item>
                    Change status from <strong>Draft</strong> to{" "}
                    <strong>Active</strong>
                  </s-list-item>
                  <s-list-item>
                    Click <strong>Save</strong>
                  </s-list-item>
                </s-ordered-list>
                <s-paragraph>
                  Your campaign will go live based on your campaign schedule.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "2.2 Can I run multiple campaigns at the same time?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  No. Only one campaign can be active at a time.
                </s-paragraph>
                <s-paragraph>However, you can:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>Create multiple campaigns</s-list-item>
                  <s-list-item>Schedule them in advance</s-list-item>
                  <s-list-item>
                    Ensure there are <strong>no overlapping time periods</strong>
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "2.3 Is there a limit to how many campaigns I can create?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  No, you can create and store{" "}
                  <strong>unlimited campaigns.</strong>
                </s-paragraph>
                <s-paragraph>
                  Do note that only{" "}
                  <strong>one campaign can be active at any given time.</strong>{" "}
                  If you plan to run multiple campaigns, you can schedule them in
                  advance as long as their active periods do not overlap.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "2.4 Can I edit a campaign after it is live?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Yes. You can edit:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>Prize settings</s-list-item>
                  <s-list-item>Prize’s winning probability</s-list-item>
                  <s-list-item>
                    Prize’s descriptions (congratulatory message)
                  </s-list-item>
                  <s-list-item>
                    Add new prizes or remove existing prizes
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  Changes will only apply to <strong>future game plays</strong>,
                  not past ones.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "2.5 Why can’t I save my campaign?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Common reasons include:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Missing required fields (e.g. campaign name, prize, etc)
                  </s-list-item>
                  <s-list-item>
                    Prizes’ winning probabilities does not add up to 100%
                  </s-list-item>
                  <s-list-item>
                    Campaign schedule is overlapping with other existing campaign
                    schedule
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  Check that all required fields are completed before saving.
                </s-paragraph>
                <s-paragraph>
                  <strong>Tip:</strong> If your campaign schedule overlaps with
                  another active or scheduled campaign, you won’t be able to save
                  it as Active. To avoid losing your progress, save your campaign
                  as Draft first. You can then adjust the other campaign’s
                  schedule (or this one), and set it to Active once there is no
                  overlap.
                </s-paragraph>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderGamesAndCustomization = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="3. Games & Customization"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "3.1 What games are available?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Currently, there are 4 interactive game types:
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    <strong>Treasure Box:</strong> Customers will see three
                    treasure boxes on screen. They can select one box, and it will
                    open to reveal the prize inside, creating a simple and
                    exciting “pick your luck” experience.
                  </s-list-item>
                  <s-list-item>
                    <strong>Blind Box:</strong> Customers are presented with three
                    blind boxes. Each box contains a hidden reward, and once they
                    select one, the prize is revealed, adding an element of
                    surprise and anticipation.
                  </s-list-item>
                  <s-list-item>
                    <strong>3D Treasure:</strong> Customers will see a 3D treasure
                    box. When they click on it, the box opens to reveal the prize,
                    offering a more immersive and interactive experience.
                  </s-list-item>
                  <s-list-item>
                    <strong>Scratch Card:</strong> Customers receive a scratch
                    card and can interactively scratch off the surface to uncover
                    the hidden prize, just like a physical scratch card.
                  </s-list-item>
                  <s-list-item>
                    <strong>Gachapon:</strong> Customers interact with a virtual
                    capsule machine and spin or activate it to receive a random
                    capsule containing a hidden prize, recreating the fun and
                    excitement of real-life gachapon machines.
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>New games will be added regularly</s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "3.2 What can I customise?",
            content: (
              <s-stack gap="small">
                <s-paragraph>You can customize:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>Game type</s-list-item>
                  <s-list-item>
                    Game credit system (e.g. spending $100 = 1 game credit)
                  </s-list-item>
                  <s-list-item>Number of prizes</s-list-item>
                  <s-list-item>Prize names</s-list-item>
                  <s-list-item>
                    Prize types (free coupon for future purchase / free product
                    added to customer’s shopping cart / special custom prize / no
                    prize)
                  </s-list-item>
                  <s-list-item>
                    Prize winning probabilities (based on % or based on game
                    credit count)
                  </s-list-item>
                  <s-list-item>Image of the prize</s-list-item>
                  <s-list-item>
                    Prize winning congratulatory message shown to customers
                  </s-list-item>
                  <s-list-item>Campaign schedule</s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderCreditsSystem = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="4. Credits System"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "4.1 How are game credits calculated?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Credits are based on spending.</s-paragraph>
                <s-paragraph>
                  Example:
                  <br />
                  If <strong>$100 = 1 credit</strong>, then:
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>$300 spent → 3 credits</s-list-item>
                  <s-list-item>$600 spent → 6 credits</s-list-item>
                  <s-list-item>$750 spent → 7 credits</s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "4.2 Can customers use all their credits at once?",
            content:
              "Yes. Customers can play multiple times in one session until all credits are used.",
          },
          {
            title:
              "4.3 How do campaign status and credits work after a campaign ends?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Credits are tied to the{" "}
                  <strong>campaign they were earned in.</strong>
                </s-paragraph>
                <s-paragraph>
                  Customers can still access the game and use their credits{" "}
                  <strong>after the campaign schedule ends</strong>, as long as
                  the campaign status remains <strong>Active.</strong>
                </s-paragraph>
                <s-paragraph>If the campaign is:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Set to <strong>Draft</strong>, or
                  </s-list-item>
                  <s-list-item>
                    <strong>Deleted</strong>
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  then the game will no longer be accessible, and customers will
                  see the game as expired.
                </s-paragraph>
                <s-paragraph>
                  This gives you full control over when customers can stop
                  accessing and using their remaining credits.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "4.4 Do credits expire?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Credits are tied to the{" "}
                  <strong>campaign they were earned in.</strong>
                </s-paragraph>
                <s-paragraph>
                  By default, credits do not immediately expire after the campaign
                  schedule ends. Customers can continue using them{" "}
                  <strong>as long as the campaign remains Active.</strong>
                </s-paragraph>
                <s-paragraph>Read 4.3 for more details.</s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "4.5 Do unused credits carry over to new campaigns?",
            content: (
              <s-paragraph>
                No. Credits are <strong>campaign-specific</strong> and do not roll
                over.
              </s-paragraph>
            ),
          },
          {
            title: "4.6 What happens if an order is refunded or cancelled?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  <strong>For cancelled orders or fully refunded orders:</strong>
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    All credits from the order will be <strong>revoked</strong>{" "}
                    and cannot be used.
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  <strong>Partially refunded orders:</strong>
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Credits will be{" "}
                    <strong>adjusted based on the final amount paid</strong>. The
                    customer will retain the remaining credits according to the
                    updated spend amount and your campaign’s credit rules.
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title:
              "4.7 If a customer makes multiple orders, are credits combined?",
            content: (
              <s-paragraph>
                No. Each order generates a <strong>unique game link</strong>, and
                credits are tied to that specific order.
              </s-paragraph>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderPrizesAndWinningLogic = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="5. Prizes & Winning Logic"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "5.1 What types of prizes can I offer?",
            content: (
              <s-stack gap="small">
                <s-paragraph>You can offer:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    <strong>Coupon Codes </strong>(generated from Shopify)
                  </s-list-item>
                  <s-list-item>
                    <strong>Free Products </strong>(from your store)
                  </s-list-item>
                  <s-list-item>
                    <strong>Custom Prizes </strong>(You can set a prize that is
                    not on your Shopify store. E.g. brand new iphone / a massage
                    chair / a free holiday trip / etc)
                  </s-list-item>
                  <s-list-item>
                    <strong>No Prize </strong>(“Try again next time”)
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title:
              "5.2 Can I set more prizes than the number of boxes shown in the game?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Yes. You are not limited by the number of boxes or interactions
                  shown in the game.
                </s-paragraph>
                <s-paragraph>
                  For example, even if a game shows <strong>3 boxes</strong>, you
                  can configure more than 3 prizes in your campaign. The system
                  will determine which prize is awarded based on your configured
                  probabilities or winning game credit count.
                </s-paragraph>
                <s-paragraph>This gives you flexibility to:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>Offer a wider variety of rewards</s-list-item>
                  <s-list-item>
                    Control rarity and distribution of prizes
                  </s-list-item>
                  <s-list-item>
                    Create more dynamic and engaging campaigns
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "5.3 How do customers claim their prize?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Prizes are revealed{" "}
                  <strong>immediately at the end of the game</strong> once the
                  customer completes their play. The prize details are also sent
                  to the customer via email for reference.
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    <strong>Coupon:</strong> The customer will receive the coupon
                    code via email, which can be used on their next purchase.
                  </s-list-item>
                  <s-list-item>
                    <strong>Free Product:</strong> The reward will be
                    automatically added to the customer’s Shopify order cart. Your
                    team can view this within the Shopify order details.
                  </s-list-item>
                  <s-list-item>
                    <strong>Custom Prizes:</strong> The customer will receive an
                    email notification, and your team can follow up with them
                    directly on how to claim the prize.
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "5.4 Can a customer win the same prize multiple times?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  <strong>Probability-based prizes:</strong> Yes, customers may
                  win the same prize multiple times, depending on the
                  probabilities you have set.
                </s-paragraph>
                <s-paragraph>
                  <strong>Credit count prizes</strong> (e.g. “1000th credit
                  count”) No, the prize can only be won once, as it is triggered
                  at a specific play count.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "5.5 What is “Credit Count”?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  This is a fixed win mechanic based on the{" "}
                  <strong>total number of game plays across all users</strong>,
                  not individual attempts.
                </s-paragraph>
                <s-paragraph>
                  <strong>Example:</strong>
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    If the credit count is set to “1000”, the{" "}
                    <strong>1000th game play overall</strong> will win the prize
                  </s-list-item>
                  <s-list-item>
                    It does not refer to how many times a single user has played
                  </s-list-item>
                  <s-list-item>
                    Every play contributes to the same shared count
                  </s-list-item>
                  <s-list-item>
                    The user who happens to play on the 1000th play will be the
                    winner
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  <strong>Key Note: </strong>This is not random, it guarantees
                  exactly one winner at a specific total play count
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "5.6 Can I edit prizes during a live campaign?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Yes. You can update your prizes at any time, including adding,
                  removing, or adjusting their settings.
                </s-paragraph>
                <s-paragraph>
                  All changes will only apply to{" "}
                  <strong>future game plays.</strong>
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "5.7 Will past winners be affected if I change prizes?",
            content: (
              <s-paragraph>
                No. Any changes made will not affect customers who have already
                won. All previously issued prizes remain unchanged.
              </s-paragraph>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderCustomerExperience = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="6. Customer Experience"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "6.1 Can customers share their game link?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Yes, but:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    The link is tied to the{" "}
                    <strong>original order and email</strong>
                  </s-list-item>
                  <s-list-item>
                    Any prizes won will still belong to the original customer
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "6.2 Can I resend the game link to customers?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Yes</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Go to <strong>Orders & Prizes Won</strong>
                  </s-list-item>
                  <s-list-item>
                    Select the relevant campaign from the dropdown
                  </s-list-item>
                  <s-list-item>Search for the customer</s-list-item>
                  <s-list-item>
                    Click on <strong>Share Link To Claim Game Credits</strong>
                  </s-list-item>
                  <s-list-item>
                    Share the link with the customer manually
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "6.3 Can customers still play after a campaign ends?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Yes, customers can still play{" "}
                  <strong>after the campaign schedule ends</strong>, if:
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>They have unused credits, and</s-list-item>
                  <s-list-item>
                    The campaign status remains <strong>Active</strong>
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  If the campaign is <strong>set to Draft</strong> or{" "}
                  <strong>deleted</strong>, the game will no longer be accessible
                  and will appear as <strong>expired</strong>.
                </s-paragraph>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderAnalyticsAndData = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="7. Analytics & Data"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "7.1 Can I view campaign results?",
            content: (
              <s-stack gap="small">
                <s-paragraph>Yes</s-paragraph>
                <s-paragraph>
                  In the <strong>Orders & Prizes Won</strong> tab, you can view
                  detailed campaign results, including:
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>Which customers played</s-list-item>
                  <s-list-item>How much they spent</s-list-item>
                  <s-list-item>What prizes they won</s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderTechnicalAndSettings = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="8. Technical & Settings"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "8.1 Why is the widget enabled but not showing?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Follow these steps to ensure the widget is properly set up:
                </s-paragraph>
                <s-paragraph>
                  <strong>Step 1: Enable the widget in the app</strong>
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Go to the <strong>Settings</strong> tab in the Post-Purchase
                    Gamification app
                  </s-list-item>
                  <s-list-item>
                    Make sure the widget is set to <strong>Enabled</strong>
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  <strong>Step 2: Enable the widget in your Shopify theme</strong>
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Go to <strong>Online Store → Themes</strong>
                  </s-list-item>
                  <s-list-item>
                    Click <strong>Customize</strong> on your active theme
                  </s-list-item>
                  <s-list-item>
                    Go to <strong>App Embeds</strong>
                  </s-list-item>
                  <s-list-item>
                    Turn on both:
                    <s-unordered-list>
                      <s-list-item>
                        <strong>Game Bar</strong>
                      </s-list-item>
                      <s-list-item>
                        <strong>Icon Widget</strong>
                      </s-list-item>
                    </s-unordered-list>
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  If both steps are completed and the widget is still not visible,
                  double-check that you are editing and previewing the{" "}
                  <strong>correct (published) Shopify store theme.</strong>
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "8.2 How is timezone handled?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Campaign scheduling is based on your{" "}
                  <strong>Shopify store’s timezone</strong>.
                </s-paragraph>
                <s-paragraph>This means:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    The <strong>start and end time</strong> of your campaign will
                    follow the timezone set in your Shopify store settings
                  </s-list-item>
                  <s-list-item>
                    Any time you configure in the campaign schedule will be
                    applied according to this timezone
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  Example: <br />
                  If your store timezone is set to Singapore (SGT), and you
                  schedule a campaign for 10:00 AM, it will go live at{" "}
                  <strong>10:00 AM SGT</strong>.
                </s-paragraph>
                <s-paragraph>To change your timezone:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Go to{" "}
                    <strong>Shopify Settings → General → Store Defaults</strong>
                  </s-list-item>
                  <s-list-item>
                    Update your <strong>store timezone</strong>
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderPricing = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="9. Pricing"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "9.1 How does the pricing work?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Our pricing is simple and based on usage.
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    <strong>$1/month base fee</strong>
                    <br /> You will be charged a fixed{" "}
                    <strong>$1 per month</strong> to keep the app installed.
                  </s-list-item>
                  <s-list-item>
                    <strong>1.9% usage fee (only when credits are issued)</strong>
                    <br /> A{" "}
                    <strong>1.9% fee is applied to the order value</strong> only
                    when a customer qualifies for game credits (based on your
                    campaign’s spending criteria).
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
          {
            title: "9.2 When will I be charged the 1.9% fee?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  You are only charged when a customer qualifies for game credits
                  during an active campaign.
                </s-paragraph>
                <s-paragraph>
                  If no credits are issued, no usage fee is applied.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "9.3 What if I don’t run any campaigns?",
            content: (
              <s-paragraph>
                If there are no active campaigns during the month, you will only
                be charged the <strong>$1 base fee.</strong>
              </s-paragraph>
            ),
          },
          {
            title: "9.4 What if I run campaigns for only part of the month?",
            content: (
              <s-stack gap="small">
                <s-paragraph>You will be charged:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    The <strong>$1 base fee</strong>, and
                  </s-list-item>
                  <s-list-item>
                    <strong>1.9% only on qualifying orders</strong> during the
                    period when your campaign is active
                  </s-list-item>
                </s-unordered-list>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  const renderSupport = () => (
    <s-stack rowGap="large-200">
      <Typography
        type="heading"
        text="10. Support"
        size="sm"
        style={{ fontSize: "1rem" }}
      />
      <Accordion
        items={[
          {
            title: "10.1 How can I reach out if I have questions?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  If you have any questions or need assistance, feel free to
                  contact us:
                </s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    <strong>Support form:</strong> Click the{" "}
                    <strong>Support</strong> tab in the app and submit your
                    message, we will get back to you promptly.
                  </s-list-item>
                  <s-list-item>
                    <strong>Email:</strong>{" "}
                    <s-link href="mailto:info@shopxr.org" target="_blank">
                      info@shopxr.org
                    </s-link>
                  </s-list-item>
                  <s-list-item>
                    <strong>WhatsApp:</strong>
                    <s-link
                      href="https://wa.me/6580682886"
                      target="_blank"
                      accessibilityLabel="Chat with us on WhatsApp"
                    >
                      +65 8068 2886
                    </s-link>
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  Our team will respond within 1–2 business days.
                </s-paragraph>
              </s-stack>
            ),
          },
          {
            title: "10.2 Can you help me set up my campaign?",
            content: (
              <s-stack gap="small">
                <s-paragraph>
                  Yes! We can help you set up your post-purchase gamification
                  campaign.
                </s-paragraph>
                <s-paragraph>To get assistance, reach out to us:</s-paragraph>
                <s-unordered-list>
                  <s-list-item>
                    Fill in the Support form under the <strong>Support</strong>{" "}
                    tab, or
                  </s-list-item>
                  <s-list-item>
                    Contact us via <strong>email or WhatsApp</strong> (details
                    above in 10.1)
                  </s-list-item>
                </s-unordered-list>
                <s-paragraph>
                  Once we receive your request, our team will get in touch within{" "}
                  <strong>1–2 business days</strong> to assist with your setup.
                </s-paragraph>
              </s-stack>
            ),
          },
        ].map(item => ({
          ...item,
          globalIndex: getNextIndex(),
        }))}
        openIndex={openIndex}
        onToggle={(idx) => handleToggle(idx)}
      />
    </s-stack>
  );
  
  return (
    <PageLayout>
      <s-stack gap="large-500">
        <SupportForm />
        <s-stack rowGap="large-200">
          <Typography
            type="heading"
            text="Frequently Asked Questions"
            size="base"
          />
          {renderGettingStarted()}
          {renderCampaignSetup()}
          {renderGamesAndCustomization()}
          {renderCreditsSystem()}
          {renderPrizesAndWinningLogic()}
          {renderCustomerExperience()}
          {renderAnalyticsAndData()}
          {renderTechnicalAndSettings()}
          {renderPricing()}
          {renderSupport()}
        </s-stack>
      </s-stack>
    </PageLayout>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};