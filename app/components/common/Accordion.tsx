/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { AccordionProps } from "./types";

const Accordion = ({ items, openIndex, onToggle }: AccordionProps) => {
  return (
    <s-stack gap="base">
      {items.map(({ title, content, globalIndex }, index) => {
        const isOpen = globalIndex === openIndex;
        return (
          <s-clickable key={index}>
            <s-box key={index} background="strong" borderRadius="small">
              <s-box
                background="base"
                borderRadius="small"
                paddingBlock="small"
                paddingInline="large"
              >
                <div
                  style={{ cursor: "pointer" }}
                  onClick={() => onToggle(globalIndex!)}
                >
                  <s-stack direction="inline" justifyContent="space-between">
                    <s-text>{title}</s-text>
                    <s-icon type={isOpen ? "chevron-up" : "chevron-down"} />
                  </s-stack>
                </div>
              </s-box>
              {isOpen && (
                <div
                  style={{
                    borderRadius: "0rem 0rem 1rem 1rem",
                    backgroundColor: "#E2E2E2",
                    padding: "1rem",
                  }}
                >
                  {content}
                </div>
              )}
            </s-box>
          </s-clickable>
        );
      })}
    </s-stack>
  );
};

export default Accordion;
