import { BlockStack, Card, Select } from "@shopify/polaris";
import { Typography } from 'app/components';

type CustomSelectProps = {
  label?: string
  options: {
    value: string;
    label: string;
    disabled?: boolean;
    prefix?: React.ReactNode;
  }[];
  currentValue: string;
  onChange: (value: string) => void;
  insideCard?: boolean;
  subtitle?: string;
  error?: string;
}

const CustomSelect = (props: CustomSelectProps) => {

  const renderSelector = () => (
    <BlockStack gap="500">
      <Select
        label={props.label}
        options={props.options}
        value={props.currentValue}
        onChange={(value) => props.onChange(value.toLowerCase())}
        error={props.error}
      />
      {props.subtitle && <Typography type='subtitle' text={props.subtitle}/>}
    </BlockStack>
  )
  
  return (
    <>
      {props.insideCard 
        ? <Card padding="800" roundedAbove="sm">
            {renderSelector()}
          </Card>
        : renderSelector()
      }
    </>
  )
}

export default CustomSelect;