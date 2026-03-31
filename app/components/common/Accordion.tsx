/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useState } from "react";
import { AccordionProps } from "./types";

const Accordion = ({ items }: AccordionProps) => {
  const [expanded, setExpanded] = useState<number | null>(0);
  return (
    <s-stack gap='base'>
      {items.map(({ title, content }, index) => {
        const isExpanded = expanded === index;
        return (
          <s-clickable key={index}>
            <s-box
              key={index}
              background='strong'
              borderRadius='small'
            >
              <s-box
                background='base'
                borderRadius='small'
                paddingBlock='small'
                paddingInline='large'
              >
                <div
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    return setExpanded((prev) => (index === prev ? null : index));
                  }}
                >
                  <s-stack direction='inline' justifyContent='space-between'>
                    <s-text>{title}</s-text>
                    <s-icon type={isExpanded ? 'chevron-up' : 'chevron-down'} />
                  </s-stack>
                </div>
              </s-box>
              {isExpanded && (
                <div style={{ borderRadius: '0rem 0rem 1rem 1rem', backgroundColor: '#E2E2E2', padding: '1rem' }}>
              {content}
              </div>
              )}
            </s-box>
          </s-clickable>
        )
      })}
    </s-stack>
  )
}

export default Accordion;