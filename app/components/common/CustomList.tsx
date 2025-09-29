import { useCallback, useState } from "react";

import { 
  closestCenter, 
  DndContext, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors 
} from "@dnd-kit/core";

import { 
  restrictToVerticalAxis, 
  restrictToParentElement 
} from "@dnd-kit/modifiers";

import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  useSortable, 
  verticalListSortingStrategy 
} from "@dnd-kit/sortable";

import { 
  Badge,
  BlockStack, 
  Box, 
  Button, 
  Card, 
  Divider, 
  IconSource, 
  InlineGrid, 
  InlineStack, 
  ResourceList, 
  Text, 
  Thumbnail 
} from "@shopify/polaris";

import { 
  DragHandleIcon, 
  EditIcon, 
  PlusCircleIcon, 
  XIcon 
} from "@shopify/polaris-icons";

import { CustomModal } from "app/components";
import { ToneValue } from "app/constants/enums";
import { capitalize } from "app/utils";
import { CustomListData, ListItemAction, CustomListProps } from "./types";

const ActiveListItem = ({ 
  item, 
  onRenderHeader, 
  onRenderItem, 
  onDelete 
}: { 
  item: CustomListData; 
  onRenderHeader: (id: number) => React.ReactNode;
  onRenderItem: (id: number) => React.ReactNode;
  onDelete: () => void;
}) => {
  return (
    <BlockStack gap="1200">
      <BlockStack gap="100">
        <InlineStack gap="200" align='end'>
          <Button
            icon={XIcon}
            variant="plain"
            accessibilityLabel={'Remove'}
            onClick={onDelete}
          />
        </InlineStack>
        {onRenderHeader(item.id)}
      </BlockStack>
    {onRenderItem(item.id)}
    </BlockStack>
  );
};

const InactiveListItem = ({ 
  item, 
  index, 
  includeDrag, 
  includeIcon, 
  attributes, 
  listeners, 
  actions 
}: { 
  item: CustomListData; 
  index: number;
  includeDrag?: boolean;
  includeIcon?: boolean;
  attributes: any;
  listeners: any;
  actions: ListItemAction[];
}) => {
  return (
    <InlineGrid columns="1fr auto">
      <InlineStack gap='500' blockAlign='center'>
        {includeDrag && 
          <div
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            className={'opacity-60 hover:opacity-100'}
            style={{ touchAction: 'none' }}
          >
            <DragHandleIcon width='20' height='20' />
          </div>
        }
        <Text as="span" variant="bodyMd" fontWeight="semibold">
          {index}.
        </Text>
        {includeIcon 
          ? item.img 
            ? <div style={{ 
                padding: '4px', 
                border: '2px solid #D9D9D9', 
                borderRadius: '10px',
              }}>
                <img
                  // size='small'
                  alt={item.title}
                  height={40}
                  width={40}
                  src={item.img as string}
                />
              </div>
            : item.colour 
              ? <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '0.5rem',
                    marginLeft: '-2px',
                    backgroundColor: item.colour,
                    border: '1px solid #ccc',
                  }}
                />
              : <div style={{ 
                  padding: '4px', 
                  border: '2px solid #D9D9D9', 
                  borderRadius: '10px',
                  marginLeft: '-2px'
                }}>
                  <div style={{ opacity: '40%' }}>
                    <Thumbnail 
                      size='small' 
                      alt={item.title}                
                      source={"/image-placeholder.png"} 
                    />
                  </div>
                  <style>
                    {`
                    .Polaris-Thumbnail::after {
                      box-shadow: none;
                    }
                    `}
                  </style>
                </div>
          : null}
        {item.title.trim() === '' 
          ? <Text variant='bodyMd'as="h3" tone='disabled'>No Name</Text>
          : <Text variant='bodyMd' as='h3'>
              {item.title}
            </Text>
        }
        {item.status && <Badge tone={ToneValue.Info}>{item.status}</Badge>}
      </InlineStack>
      <InlineStack gap="200" blockAlign='center'>
        {actions.map(({ icon: Icon, label, triggerClick }, idx) => (
          <Button
            key={idx}
            icon={Icon}
            onClick={() => triggerClick?.({ stopPropagation: () => { } } )}
            variant="plain"
            accessibilityLabel={label}
          />
        ))}
      </InlineStack>
    </InlineGrid>
  );
};

const ListItem = (props: { 
  item: CustomListData, 
  index: number, 
  activeId: { value: number | null, onChange: (value: number) => void } 
  includeDrag: boolean,
  includeIcon: boolean,
  handleChange: (value: number | boolean, key: string) => void
  renderActiveHeader: (id: number) => React.ReactNode
  renderActiveItem: (id: number) => React.ReactNode
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.item.id });

  return (
    <div ref={setNodeRef} style={{ 
      ...(transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, transition } : {}),
      zIndex: isDragging ? 1000 : 0,
      position: 'relative',
    }}>
      <div key={props.item.id}>
        {props.index > 1 && <Divider/>}
        <div ref={setNodeRef} style={{
          ...(transform
            ? {
              transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
              transition
            }
            : {}),
          zIndex: isDragging ? 1000 : 0,
          position: 'relative'
        }}>
          <ResourceList.Item
            id={String(props.item.id)}
            accessibilityLabel={`View details for ${props.item.title}`}
            onClick={() => { }}
          >
            {props.item.id === props.activeId.value ? (
              <ActiveListItem
                item={props.item}
                onRenderHeader={props.renderActiveHeader}
                onRenderItem={props.renderActiveItem}
                onDelete={() => {
                  props.handleChange(true, 'modalVisibility')
                  props.handleChange(props.item.id, 'deleteId')
                }}
              />
            ) : (
              <InactiveListItem
                item={props.item}
                index={props.index}
                includeDrag={props.includeDrag}
                includeIcon={props.includeIcon}
                attributes={attributes}
                listeners={listeners}
                actions={[
                  {
                    label: 'Remove',
                    icon: XIcon as IconSource,
                    triggerClick: (e: any) => {
                      e.stopPropagation()
                      props.handleChange(true, 'modalVisibility')
                      props.handleChange(props.item.id, 'deleteId')
                    }
                  },
                  {
                    label: 'Edit',
                    icon: EditIcon,
                    triggerClick: (e: any) => {
                      e.stopPropagation()
                      props.activeId.onChange(props.item.id)
                    }
                  },
                ]}
              />
            )}
          </ResourceList.Item>
        </div>
      </div>
    </div>
  );
};

const CustomList = (props: CustomListProps) => {
  const [state, setState] = useState<{
    deleteId: number | null;
    modalVisibility: boolean;
  }>({
    deleteId: null,
    modalVisibility: false
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const handleChange = useCallback((value: unknown, fieldName: string) => {
    setState(prev => ({ ...prev, [fieldName]: value }));
  }, []);

  const renderModal = () => (
    <CustomModal
      content={{
        title: `Delete ${capitalize(props.resourceName.singular)}`,
        subtitle: `Are you sure you want to delete this ${props.resourceName.singular}? This action cannot be undone.`
      }}
      modal={{
        open: state.modalVisibility,
        setModal: (value) => handleChange(value, 'modalVisibility')
      }}
      actions={{
        primary: {
          tone: ToneValue.Critical,
          content: 'Delete',
          onAction: () => {
            props.onItemPop(state.deleteId as number);
            handleChange(false, 'modalVisibility');
            handleChange(null, 'deleteId');
          }
        },
        secondary: {
          onAction: () => {
            handleChange(false, 'modalVisibility');
            handleChange(null, 'deleteId');
          }
        }
      }}
    />
  )

  const listMarkup = () => {
    if (!props.data || props.data.length === 0) return null;
    return (
      <BlockStack gap='300'>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(event: { active: any; over: any; }) => {
            const { active, over } = event;
            if (active.id !== over.id) {
              const oldIndex = props.data.findIndex((item) => item.id === active.id);
              const newIndex = props.data.findIndex((item) => item.id === over.id);
              const updatedItems = arrayMove(props.data, oldIndex, newIndex);
              props.onDataChange(updatedItems);
            }
          }}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        >
          <SortableContext items={props.data ?? []} strategy={verticalListSortingStrategy}>
            <ResourceList
              resourceName={props.resourceName}
              items={props.data ?? []}
              renderItem={(item: CustomListData, index: any, _id: any) => {
                const indexNumber = props.data.findIndex(d => d.id === item.id)+1;
                return (
                  <div key={item.id}>
                    {indexNumber > 1 && <Divider/>}
                    <ListItem
                      item={item}
                      index={indexNumber}
                      includeDrag={props.includeDrag ?? false}
                      includeIcon={props.includeIcon ?? false}
                      activeId={{
                        value: props.activeId.value,
                        onChange: props.activeId.onChange
                      }}
                      handleChange={handleChange}
                      renderActiveHeader={props.renderActiveHeader}
                      renderActiveItem={props.renderActiveItem}
                    />
                  </div>
                )
              }}>
            </ResourceList>
          </SortableContext>
        </DndContext>
      </BlockStack>
    )
  }

  const footerMarkup = () => (
    <>
      {props.data && props.data.length > 0 && <Divider/> }
      <Box paddingInline='300' paddingBlock='400'>
        <InlineStack blockAlign="center">
          <Button
            variant="monochromePlain"
            size="medium"
            icon={PlusCircleIcon}
            onClick={props.onItemAppend}
          >
            Add {capitalize(props.resourceName.singular)}
          </Button>
        </InlineStack>
      </Box>
    </>
  )

  return (
    <>
      {renderModal()}
      <BlockStack gap={'200'}>
        {listMarkup()}
        {footerMarkup()}
      </BlockStack>
    </>
  )
}

export default CustomList;