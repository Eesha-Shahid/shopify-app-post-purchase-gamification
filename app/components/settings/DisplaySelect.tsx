import { Select } from "@shopify/polaris";

interface DisplaySelectProps {
  selected: string;
  onChange: (value: string) => void;
}

const DisplaySelect = ({ selected, onChange }: DisplaySelectProps) => {
  const options = [
    { label: "Enabled", value: "enabled" },
    { label: "Disabled", value: "disabled" },
  ];

  return (
    <Select
      label="Display"
      options={options}
      onChange={onChange}
      value={selected}
    />
  );
};

export default DisplaySelect;
