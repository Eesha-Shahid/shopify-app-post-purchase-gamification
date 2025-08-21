import { Text } from '@shopify/polaris';

type TypographyProps = {
  type: 'title' | 'subtitle';
  size?: 'lg' | 'md' | 'sm' | 'xs'
  text: string;
}

const Typography = (props: TypographyProps) => {
  return (
    <>
      {props.type === 'title'
        ? <Text 
            as="h2" 
            variant={`${props.size === 'xs'
                          ? 'headingXs'
                          : props.size === 'sm' 
                          ? 'headingSm' 
                          : props.size === 'md'
                            ? 'headingMd'
                            : 'headingLg'
                        }`} 
            fontWeight="medium">
            {props.text}
          </Text>
        : <Text 
            as="span" 
            variant={`${props.size === 'lg'
                        ? 'bodyLg' 
                        : props.size === 'md'
                          ? 'bodyMd'
                          : 'bodySm'
                      }`}  
            tone="subdued">
          {props.text}
        </Text>
      }
    </>
    
  )
}

export default Typography;