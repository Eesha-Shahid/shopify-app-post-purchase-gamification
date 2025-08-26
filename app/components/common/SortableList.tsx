import React from 'react';
import type {
    IconSource
  } from '@shopify/polaris';
import {
    BlockStack,
    Card,
    ResourceList,
    Text,
    ResourceItem,
    Thumbnail,
    Box,
    InlineStack,
    Button,
    InlineGrid,
    Divider,
    TextField,
    Badge
  } from '@shopify/polaris';
import { DragHandleIcon, EditIcon, XIcon } from '@shopify/polaris-icons';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove
} from '@dnd-kit/sortable';
import { restrictToVerticalAxis, restrictToParentElement } from '@dnd-kit/modifiers';
import { useNavigate } from '@remix-run/react';
import { capitalize, getToneForLabel } from 'app/utils';
import type { StatusType, ToneValue } from 'app/constants/enums';

type ListItemAction = {
  icon: IconSource;
  label: string;
  onClick: (item: ItemProps) => void
};

type SortableListItem = ItemProps & { 
  draggable?: boolean;
  actions?: ListItemAction[];
  index: number; 
  selected?: boolean;
  onSelect?: () => void;
  onDeSelect?: () => void;
  renderBody?: (item: ItemProps) => React.ReactNode;
};

export type ItemProps = {
  id: number | string;
  title: string;
  url: string | null;
  color?: string;
  status?: StatusType | string;
  disabled?: boolean;
}

type SortableListProps = {
  resourceName: {
    singular: string;
    plural: string;
  }

  emptyState?: React.ReactNode;

  content: {
    headerTitle?: string;
    body?: (item: ItemProps) => React.ReactNode;
    footer?: React.ReactNode;
  }
  
  items: {
    value: ItemProps[] | null;
    onChange: (items: ItemProps[]) => void;
  };
  draggable?: boolean;

  query?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
  }

  primaryAction?: {
    label: string;
    onAction: () => void;
  }

  selectedItem?: {
    value: ItemProps | undefined;
    onChange: (item: ItemProps | null) => void;
  }

  actions?: {
    onEdit?: (item: ItemProps | null) => void;
    onRemove?: (item: ItemProps) => void;
  }
}

const Item = ({ id, title, url, color, status, draggable, actions, index, onSelect, selected, renderBody }: SortableListItem) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id
  });

  const style: React.CSSProperties = {
    ...(transform
      ? {
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
          transition
        }
      : {}),
    zIndex: isDragging ? 1000 : 0,
    position: 'relative'
  };

  const renderMain = () => {
    return (
      <InlineGrid columns="1fr auto">
        <InlineStack gap='500' blockAlign='center'>
          {draggable && 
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
            {index+1}.
          </Text>
          <Thumbnail 
            size='small' 
            alt={title}
            source={url?.trim() === '' || !url ? 'https://static.thenounproject.com/png/1211233-200.png' : url} 
          />
          {color && (
            <div 
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '4px',
                backgroundColor: color,
                border: '1px solid #ccc',
              }} 
            />
          )}
          <Text variant='bodyMd' as='h3'>
            {title}
          </Text>
          {status &&
            <Badge tone={getToneForLabel(status as string) as ToneValue ?? 'info'}>
              {capitalize(status as string)}
            </Badge>
          }
        </InlineStack>
        {actions && actions.length > 0 && (
          <InlineStack gap="200" blockAlign='center'>
            {actions.map(({ icon: Icon, label, onClick }, idx) => (
              <Button
                key={idx}
                icon={Icon}
                onClick={() => {
                  if (label === 'Edit') {
                    if (onSelect) {
                      onSelect();
                    }
                  }
                  else {
                    onClick({ id, title, url })
                  }
                }}
                variant="plain"
                accessibilityLabel={label}
              />
            ))}
          </InlineStack>
        )}
      </InlineGrid>
    )
  }

  return (
    <div style={style} ref={setNodeRef}>
      { index > 0 && <Divider/> }
      <ResourceItem
        id={String(id)}
        accessibilityLabel={`View details for ${title}`}
        onClick={(e: any) => {
          return e.stopPropagation();
        }}
      >
        {selected && renderBody
          ? <div onClick={(e) => e.stopPropagation()}>
              {renderBody({ id, title, url, color })}
            </div>
          : renderMain()
        }       
      </ResourceItem>
    </div>
  );
};

const SortableList = ({ 
  emptyState,
  content, 
  items, 
  draggable = false, 
  query,
  primaryAction,
  actions, 
  selectedItem,
  resourceName
}: SortableListProps) => {
  const navigate = useNavigate();
  
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates
    })
  );

  const handleDragEnd = (event: { active: any; over: any; }) => {
    const { active, over } = event;

    if (active.id !== over.id && items.value) {
      const oldIndex = items.value.findIndex((item) => item.id === active.id);
      const newIndex = items.value.findIndex((item) => item.id === over.id);
      const updatedItems = arrayMove(items.value, oldIndex, newIndex);
      items.onChange(updatedItems)
    }
  };

  const renderedActions: ListItemAction[] = [
    actions?.onEdit && { icon: EditIcon, label: 'Edit', onClick: actions.onEdit },
    actions?.onRemove && { icon: XIcon, label: 'Remove', onClick: actions.onRemove }
  ].filter(Boolean) as ListItemAction[];

  return (
    <Card padding="300" roundedAbove="sm">
      <BlockStack gap='300'>
        {content.headerTitle && (
          <Box paddingBlockStart='300' paddingInlineStart='300' zIndex='100'>
            <Text as="h2" variant="headingMd" fontWeight="medium">
              {content.headerTitle}
            </Text>
          </Box>
        )}

        {query && (
          <Box paddingInline="500">
            <InlineStack align="space-between" blockAlign="center" gap="400" wrap={false}>
              <Box width="100%">
                <TextField
                  label="Search"
                  labelHidden
                  placeholder={query.placeholder ?? 'Search'}
                  value={query.value}
                  onChange={query.onChange}
                  autoComplete="off"
                />
              </Box>
              {primaryAction && (
                <Button variant="secondary" onClick={primaryAction.onAction}>
                  {primaryAction.label}
                </Button>
              )}
            </InlineStack>
          </Box>
        )}

        {items.value && items.value.length > 0 
          ? <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            >
              <SortableContext items={items.value ?? []} strategy={verticalListSortingStrategy}>
                <ResourceList
                  resourceName={resourceName}
                  items={items.value ?? []}
                  renderItem={(item, index, _id) => (
                    <React.Fragment key={item.id}>
                      <Item
                        {...item}
                        index={_id}
                        draggable={draggable}
                        actions={renderedActions}
                        selected={selectedItem && selectedItem.value?.id === item.id}
                        renderBody={content.body}
                        onDeSelect={() => {
                          selectedItem?.onChange?.(null);
                          actions?.onEdit?.(null);
                        }}
                        onSelect={() => {
                          selectedItem?.onChange?.(item);
                          actions?.onEdit?.(item);
                        }}
                      />
                    </React.Fragment>
                  )}
                />
              </SortableContext>
            </DndContext>
          : emptyState 
        }
        {items.value && items.value.length > 0 && <Divider/>}
        {content.footer &&
          <Box paddingInline='300' paddingBlock={'300'}>
            {content.footer}
          </Box>
        }
      </BlockStack>
    </Card>
  );
};

export default SortableList;