import { 
  Badge, 
  Card, 
  IndexTable,
  Text, 
  Link, 
  useBreakpoints, 
  useIndexResourceState
} from "@shopify/polaris";

import { StatusType, ToneValue } from "app/constants/enums";
import { useState } from "react";
import { CustomFilters } from "app/components";
import { getToneForLabel, capitalize } from "app/utils";
import { useNavigate } from "@remix-run/react";
import { redirect } from "react-router";

export type TableData = {
  id: number;
  name: string;
  status?: StatusType;
  [key: string]: any;
}

type CustomTableProps = {
  data: TableData[];
  resourceName: {
    singular: string;
    plural: string;
  },
  columns?: {
    title: string;
    key: string;
  }[];
  renderers?: {
    [key: string]: (value: any) => React.ReactNode
  };
  primaryRoute: string;
  actions: {
    primary: {
      content: string;
      accessibilityLabel: string;
      onAction?: () => void;
      url?: string;
    },
    cancel: { 
      onAction: () => void;
      disabled: boolean;
      loading: boolean; 
    };
  };
  includeFilters?: boolean;
}

const CustomTable = (props: CustomTableProps) => {
  const navigate = useNavigate();
  const [sortedData, setSortedData] = useState<TableData[]>();
  const {selectedResources, allResourcesSelected, handleSelectionChange} = 
    useIndexResourceState((sortedData && sortedData.map(item => ({ ...item }))) || []);

   const rowMarkup = sortedData && sortedData?.map(({ id, name, status, ...rest }, index) => (
    <IndexTable.Row
      id={String(id)}
      key={id}
      selected={selectedResources.includes(String(id))}
      position={index}
    >
      <IndexTable.Cell>
        <Link
          onClick={() => {
            redirect(props.primaryRoute+id)
          }}
          dataPrimaryLink
          url={props.primaryRoute+id}
          monochrome
          removeUnderline
          accessibilityLabel={`View ${name} details`}
        >
          <Text variant="bodyMd" fontWeight="bold" as="span">{name}</Text>
        </Link>
      </IndexTable.Cell>
      {status && <IndexTable.Cell><Badge tone={getToneForLabel(status as string) as `${ToneValue}` ?? 'info'}>{capitalize(status as string)}</Badge></IndexTable.Cell>}
      {props.columns?.map(({ key }) => {
        const value = rest[key];
        const renderer = props.renderers?.[key];

        return (
          <IndexTable.Cell key={key}>
            {renderer ? renderer(value) : value ?? '-'}
          </IndexTable.Cell>
        );
      })}
    </IndexTable.Row>
  ))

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
          condensed={useBreakpoints().smDown}
          resourceName={props.resourceName}
          itemCount={props.data ? props.data.length : 0}
          selectedItemsCount={allResourcesSelected ? 'All' : selectedResources.length}
          onSelectionChange={handleSelectionChange}
          headings={[
            { title: 'Name' },
            ...(sortedData && sortedData[0]?.status ? [{ title: 'Status' }] : []),
            ...(props.columns ? props.columns.map(col => ({ title: col.title })) : [])
          ]}
          pagination={{
            label: `${sortedData?.length} of ${sortedData?.length} ${props.resourceName.plural}` ,
          }}
        >
          {rowMarkup}
        </IndexTable>
      </Card>
  )
}

export default CustomTable;