import { ActionFunctionArgs } from "react-router";
import { sendSupportRequest } from "app/api";
import { Accordion, PageLayout, SupportForm, Typography } from "app/components";
import { SupportFormType } from "app/definitions/types";
import { authenticate } from "app/shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = Object.fromEntries(await request.formData());
  return await sendSupportRequest({
    ...(formData as unknown as SupportFormType),
    shop: `https://${session.shop}`,
  });
};

const renderFAQs = () => (
  <s-stack rowGap="large-200">
    <Typography type="heading" text="Frequently Asked Questions" size="base" />
    <Accordion
      items={[
        {
          title: "Question 1",
          content:
            "This service is designed for businesses that want to showcase their products in 3D and augmented reality, allowing customers to view them in their own space. We create high-quality 3D models that integrate seamlessly with our 3D and AR visualiser on your Shopify store.",
        },
        {
          title: "Question 2",
          content: (
            <s-stack gap="small">
              <s-paragraph>
                Please provide clear product photos showing the front, side,
                back, and angled views, along with product dimensions and any
                available reference materials. This helps us understand your
                product in detail to ensure accurate modeling.
              </s-paragraph>
              <s-paragraph>
                You may already have many of these images on your product pages.
                In most cases, those are sufficient for us to begin.
              </s-paragraph>
              <s-paragraph>
                If available, we also recommend sharing flat, seamless texture
                images such as fabric patterns or surface materials. These
                enhance the realism and detail of the final 3D model.
              </s-paragraph>
            </s-stack>
          ),
        },
        {
          title: "Question 3",
          content:
            "Standard delivery takes between 5 to 15 business days, depending on the complexity of the product and the number of models required. We will keep you informed throughout the process.",
        },
      ]}
    />
  </s-stack>
);

export default function SupportPage() {
  return (
    <PageLayout>
      <s-stack gap="large-500">
        <SupportForm />
        {renderFAQs()}
      </s-stack>
    </PageLayout>
  );
}
