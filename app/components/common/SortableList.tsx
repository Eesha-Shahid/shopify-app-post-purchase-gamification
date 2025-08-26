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
import { capitalize, getToneForLabel } from 'app/utils';
import type { ToneValue } from 'app/constants/enums';
import CustomInlineError from './CustomInlineError';
import { SortableListItem, SortableListItemAction, SortableListProps } from './types';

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
  withinCard = false,
  query,
  primaryAction,
  actions, 
  selectedItem,
  resourceName,
  error
}: SortableListProps) => {
  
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

  const renderedActions: SortableListItemAction[] = [
    actions?.onEdit && { icon: EditIcon, label: 'Edit', onClick: actions.onEdit },
    actions?.onRemove && { icon: XIcon, label: 'Remove', onClick: actions.onRemove }
  ].filter(Boolean) as SortableListItemAction[];

  const renderList = () => (
    <BlockStack gap='300'>
      {content && content.headerTitle && (
        <Box paddingBlockStart='300' paddingInlineStart='300' zIndex='100'>
          <Text as="h2" variant="headingMd" fontWeight="medium">
            {content.headerTitle}
          </Text>
        </Box>
      )}

      {query && (
        <Box paddingInline={`${withinCard ? "500" : '0'}`}>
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
                      renderBody={content && content.body}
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
      <CustomInlineError error={error}/>
      {content && content.footer &&
        <Box paddingInline='300' paddingBlock={'300'}>
          {content.footer}
        </Box>
      }
    </BlockStack>
  )

  return (
    <> {withinCard  
        ? <Card padding="300" roundedAbove="sm">
            {renderList()}
          </Card>
        : renderList()
      }
    </>
  );
};

export default SortableList;