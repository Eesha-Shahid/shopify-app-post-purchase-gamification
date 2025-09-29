import { useState } from "react";

import { 
  Badge, 
  Card, 
  IndexTable,
  Text, 
  Link, 
  useBreakpoints, 
  useIndexResourceState
} from "@shopify/polaris";
import { ToneValue } from "app/constants/enums";
import { CustomFilters } from "app/components";
import { getToneForLabel, capitalize } from "app/utils";
import { CustomTableProps, TableData } from "./types";

const CustomTable = (props: CustomTableProps) => {
  const [sortedData, setSortedData] = useState<TableData[]>();
  const {selectedResources, allResourcesSelected, handleSelectionChange} = 
    useIndexResourceState((sortedData && sortedData.map(item => ({ ...item }))) || []);

   const rowMarkup = sortedData && sortedData?.map(({ id, name, status, disabled, ...rest }, index) => {
    const tone = disabled ? 'disabled' : 'base'
    return (
      <IndexTable.Row
        id={String(id)}
        key={id}
        selected={selectedResources.includes(String(id))}
        position={index}
      >
        <IndexTable.Cell>
          <Link
            key={id}
            dataPrimaryLink
            url={`${props.primaryRoute}/${id}`}
            monochrome
            removeUnderline
            accessibilityLabel={`View ${name} details`}
          >
            <Text tone={tone} variant="bodyMd" fontWeight="bold" as="span">{name}</Text>
          </Link>
        </IndexTable.Cell>
        {status && 
          <IndexTable.Cell>
            <Badge tone={disabled 
              ? 'new' 
              : getToneForLabel(status as string) as `${ToneValue}` ?? 'info'}>{capitalize(status as string)}
            </Badge>
          </IndexTable.Cell>
        }
        {props.columns?.map(({ key }) => {
          const value = rest[key];
          const renderer = props.renderers?.[key];

          return (
            <IndexTable.Cell key={key}>
             <Text as='span' tone={tone}>{renderer ? renderer(value) : value ?? '-'}</Text>
            </IndexTable.Cell>
          );
        })}
      </IndexTable.Row>
    )
   })

  return (
      <Card>
        {props.includeFilters &&
          <CustomFilters
            data={props.data}
            onSortedDataChange={setSortedData}
            onCancel={props.actions.cancel}
          />
        }
        <IndexTable
          selectable={props.selectable ?? false}
          condensed={useBreakpoints().smDown}
          resourceName={props.resourceName}
          itemCount={props.data ? props.data.length : 0}
          // selectedItemsCount={allResourcesSelected ? 'All' : selectedResources.length}
          // onSelectionChange={handleSelectionChange}
          headings={[
            { title: 'Name' },
            ...(sortedData && sortedData[0]?.status ? [{ title: 'Status' }] : []),
            ...(props.columns ? props.columns.map(col => ({ title: col.title })) : [])
          ]}
          {...(props.includePagination && {
            pagination: {
              label: `${sortedData?.length} of ${sortedData?.length} ${props.resourceName.plural}`,
            },
          })}
        >
          {rowMarkup}
        </IndexTable>
      </Card>
  )
}

export default CustomTable;