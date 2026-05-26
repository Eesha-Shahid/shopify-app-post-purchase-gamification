import { CustomTextfield, SectionLayout, Typography } from "app/components";
import { useCallback, useEffect, useRef, useState } from "react";
import { Form, useNavigation, useSubmit } from "react-router";
import { SupportFormType } from "app/definitions/types";
import { ErrorPayload, parseError } from "app/utils/error";
import { SupportFormSchema } from "app/definitions/validators/support-form";
import { ButtonVariant } from "app/constants/enums";

const SupportForm = () => {
  const [formState, setFormState] = useState<SupportFormType>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    message: "",
  });

  enum ColumnKey {
    FirstName = "firstName",
    LastNamae = "lastName",
    Email = "email",
    Phone = "phone",
    Message = "message",
  }

  const submit = useSubmit();
  const navigation = useNavigation();
  const [errorPayload, setErrorPayload] = useState<ErrorPayload | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const prevNavState = useRef(navigation.state);

  const handleChange = useCallback(
    (value: unknown, fieldName: keyof SupportFormType) => {
      setFormState((prev) => ({ ...prev, [fieldName]: value }));
    },
    [],
  );

  const handleSubmit = () => {
    const validation = SupportFormSchema.safeParse(formState);
    if (validation && !validation.success) {
      const errorPayload = parseError(validation);
      setErrorPayload(errorPayload);
      setTimeout(() => setErrorPayload(null), 3000);
      return;
    }

    const formData = new FormData();
    formData.append("formAction", "support-form");

    for (const [key, value] of Object.entries(formState)) {
      formData.append(
        key,
        typeof value === "object" ? JSON.stringify(value) : value,
      );
    }
    submit(formData, { method: "post", action: "/app/support" });
  };

  useEffect(() => {
    if (prevNavState.current === "loading" && navigation.state === "idle") {
      setSubmitted(true);
      setFormState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        message: "",
      });
      setErrorPayload(null);
    }
    prevNavState.current = navigation.state;
  }, [navigation.state]);

  const renderForm = () => {
    if (submitted) {
      return (
        <s-stack gap='base'>
          <s-stack
            gap="large"
            justifyContent="center"
            alignItems="center"
            paddingBlock="large-500"
            paddingInlineStart="large-100"
          >
            <Typography
              type="heading"
              size="lg"
              text="Thank you. Your request has been submitted."
            />
            <Typography
              type="paragraph"
              size="sm"
              text={
                <>
                  Our team will review the details and get back to you within 1
                  to 2 business days. Please keep an eye out for an email from{" "}
                  <strong>info@shopxr.org</strong>.
                </>
              }
            />
          </s-stack>
          <s-stack direction="inline" justifyContent="end">
            <s-button
              onClick={() => setSubmitted(false)}
              variant={ButtonVariant.Primary}
            >
              Submit Another Request
            </s-button>
          </s-stack>
        </s-stack>
      )
    }

    return (
      <Form>
        <s-stack gap="large">
          <s-grid gridTemplateColumns="repeat(12, 1fr)" gap="base">
            <s-grid-item gridColumn="span 6">
              <CustomTextfield
                label="First Name"
                currentValue={formState.firstName}
                onChange={(value) => handleChange(value, "firstName")}
                error={
                  errorPayload && errorPayload.key === ColumnKey.FirstName
                    ? errorPayload.error
                    : undefined
                }
              />
            </s-grid-item>
            <s-grid-item gridColumn="span 6">
              <CustomTextfield
                label="Last Name"
                currentValue={formState.lastName}
                onChange={(value) => handleChange(value, "lastName")}
                error={
                  errorPayload && errorPayload.key === ColumnKey.LastNamae
                    ? errorPayload.error
                    : undefined
                }
              />
            </s-grid-item>
            <s-grid-item gridColumn="span 6">
              <CustomTextfield
                type="email"
                label="Email"
                currentValue={formState.email}
                onChange={(value) => handleChange(value, "email")}
                error={
                  errorPayload && errorPayload.key === ColumnKey.Email
                    ? errorPayload.error
                    : undefined
                }
              />
            </s-grid-item>
            <s-grid-item gridColumn="span 6">
              <CustomTextfield
                type="tel"
                label="Phone Number"
                currentValue={formState.phone}
                onChange={(value) => handleChange(value, "phone")}
                error={
                  errorPayload && errorPayload.key === ColumnKey.Phone
                    ? errorPayload.error
                    : undefined
                }
              />
            </s-grid-item>
            <s-grid-item gridColumn="span 12">
              <CustomTextfield
                type="textarea"
                label="Please share more details about how we can assist you:"
                maxLength={1000}
                currentValue={formState.message}
                onChange={(value) => handleChange(value, "message")}
                error={
                  errorPayload && errorPayload.key === ColumnKey.Message
                    ? errorPayload.error
                    : undefined
                }
              />
            </s-grid-item>
          </s-grid>
          <s-stack direction="inline" justifyContent="end">
            <s-button
              loading={navigation.state === "submitting"}
              variant={ButtonVariant.Primary}
              onClick={handleSubmit}
            >
              Submit
            </s-button>
          </s-stack>
        </s-stack>
      </Form>
    )
  }
  
  return (
    <SectionLayout title="Support">{renderForm()}</SectionLayout>
  )
}

export default SupportForm;