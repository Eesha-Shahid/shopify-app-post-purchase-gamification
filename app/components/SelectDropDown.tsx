import { Select } from "@shopify/polaris";
import { useState, useCallback } from "react";

const SelectDropDown = () => {
  const [selected, setSelected] = useState("today");

  const handleSelectChange = useCallback(
    (value: string) => setSelected(value),
    [],
  );

  const options = [
    { label: "Campaign 1", value: "campaign1" },
    { label: "Campaign 2", value: "campaign2" },
    { label: "Campaign 3", value: "campaign3" },
  ];

  return (
    <Select
      label
      options={options}
      onChange={handleSelectChange}
      value={selected}
    />
  );
};

export default SelectDropDown;
