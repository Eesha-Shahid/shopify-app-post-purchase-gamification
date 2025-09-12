import { Button, ButtonGroup } from "@shopify/polaris";
import React from "react";
const ActionButtons = ({}) => {
  return (
    <ButtonGroup>
      <Button size="large">Discard</Button>
      <Button variant="primary" size="large" submit>
        Save
      </Button>
    </ButtonGroup>
  );
};

export default ActionButtons;
