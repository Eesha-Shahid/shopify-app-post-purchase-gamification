import { IndexFilters, IndexFiltersProps, TabProps, TextField, useSetIndexFiltersMode } from "@shopify/polaris";
import { SORT_OPTIONS, SORT_LABELS, TABLE_LABELS } from "app/constants";
import { FilterKeys, StatusType, ToneValue } from "app/constants/enums";
import { capitalize, disambiguateLabel, isEmpty } from "app/utils";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TableData } from "./CustomTable";

type CustomFiltersState = {
  selected: number;
  sortSelected: string[];
  queryValue: string;
  filter: {
    name: string;
    status?: string;
  }
}

type CustomFiltersProps = {
  data: TableData[];
  onSortedDataChange: (data: TableData[] | undefined) => void;  
  onCancel: {
    disabled: boolean;
    loading: boolean;
    onAction: () => void
  }
}

const CustomFilters = (props: CustomFiltersProps) => {
  const {mode, setMode} = useSetIndexFiltersMode();
  const [state, setState] = useState<CustomFiltersState>({
    selected: 0,
    sortSelected: [SORT_OPTIONS.NAME_ASC],
    queryValue: '',
    filter: {
      name: '',
      status: undefined,
    }
  });

  const handleChange = useCallback((value: unknown, fieldName: keyof CustomFiltersState | string) => {
    if (fieldName.includes('.')) {
      const [parent, child] = fieldName.split('.') as [keyof CustomFiltersState, string];
      setState(prev => ({
        ...prev,
        [parent]: {
          ...(prev[parent] as any),
          [child]: value,
        }
      }));
    } else {
      setState(prev => ({ ...prev, [fieldName]: value }));
    }
  }, []);

  const itemStrings = Object.values(TABLE_LABELS).map(option => capitalize(option.label))

  const filteredData = useMemo(() => {
    return props.data.filter(item => {
      if (state.queryValue && !item.name.toLowerCase().includes(state.queryValue.toLowerCase())) {
        return false;
      }
      if (state.filter.name && !item.name.toLowerCase().includes(state.filter.name.toLowerCase())) {
        return false;
      }
      if (state.selected > 0) {
        const statusFilter = itemStrings[state.selected].toLowerCase();
        if (statusFilter !== 'all' && item.status !== statusFilter) {
          return false;
        }
      }
      return true;
    });
  }, [props.data, state.queryValue, state.filter.name, state.selected, itemStrings]);

  const sortedData = useMemo(() => {
    if (filteredData) {
      const sortOption = state.sortSelected[0];
      
      return [...filteredData].sort((a, b) => {
        if (sortOption === SORT_OPTIONS.NAME_ASC) {
          return a.name.localeCompare(b.name);
        } else if (sortOption === SORT_OPTIONS.NAME_DESC) {
          return b.name.localeCompare(a.name);
        }
        return 0;
      });
    }
  }, [filteredData, state.sortSelected]);

  useEffect(() => {
    if (props.onSortedDataChange) {
      props.onSortedDataChange(sortedData);
    }
  }, [sortedData, props]);

  const tabsMarkup: TabProps[] =
    itemStrings.map((item, index) => ({
      content: item,
      index,
      onAction: () => {},
      id: `${item}-${index}`,
      isLocked: index === 0,
    }))

  const appliedFilters: IndexFiltersProps['appliedFilters'] = [];
  if (!isEmpty(state.filter.name)) {
    appliedFilters.push({
      key: FilterKeys.NAME,
      label: disambiguateLabel(FilterKeys.NAME, state.filter.name),
      onRemove: () => handleChange('', 'filter.name'),
    });
  }

  const filterMarkup = [
    {
      key: FilterKeys.NAME,
      label: 'Name',
      filter: (
        <TextField
          label="Name"
          value={state.filter.name}
          onChange={(value) => handleChange(value, 'filter.name')}
          autoComplete="off"
          labelHidden
        />
      ),
      shortcut: true,
    }
  ]

  return (
    <IndexFilters
      sortOptions={SORT_LABELS}
      sortSelected={state.sortSelected}
      queryValue={state.queryValue}
      queryPlaceholder="Searching in all"
      onQueryChange={(value: string) => handleChange(value, 'queryValue')}
      onQueryClear={() => handleChange('', 'queryValue')}
      onSort={(value) => handleChange(value, 'sortSelected')}
      selected={state.selected}
      onSelect={(value) => handleChange(value, 'selected')}
      tabs={tabsMarkup}
      filters={filterMarkup}
      appliedFilters={appliedFilters}
      cancelAction={props.onCancel}
      onClearAll={() => handleChange('', 'filter.name')}
      mode={mode}
      setMode={setMode}
    />
  )
}

export default CustomFilters;