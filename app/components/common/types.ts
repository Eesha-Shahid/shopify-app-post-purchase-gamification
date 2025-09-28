import { AcceptedFileType, StatusType, ToneValue } from "app/constants/enums";
import { IconSource, TabProps } from "@shopify/polaris";
import { ResponsiveProp } from "@shopify/polaris/build/ts/src/utilities/css";
import { SpaceScale } from "node_modules/@shopify/polaris-tokens/dist/types/src";

/* ---------- Base Types ---------- */
export type ItemProps = {
  id: number | string;
  title: string;
  url: string | null;
  color?: string;
  status?: StatusType | string;
  disabled?: boolean;
}

type ListItemAction = {
  icon: IconSource;
  label: string;
  triggerClick: (e?: unknown) => void
};

type CustomListData = {
  id: number;
  title: string;
  img?: string;
  colour?: string;
  status?: string;
}

type TableData = {
  id: number;
  name: string;
  status?: StatusType;
  [key: string]: any;
}

type SortableListItemAction = {
  icon: IconSource;
  label: string;
  onClick: (item: ItemProps) => void
};

interface SortableListItem extends ItemProps { 
  draggable?: boolean;
  actions?: SortableListItemAction[];
  index: number; 
  selected?: boolean;
  onSelect?: () => void;
  onDeSelect?: () => void;
  renderBody?: (item: ItemProps) => React.ReactNode;
};

type BannerState = {
  content: string | null;
  visible: boolean;
};

/* ---------- Form State ---------- */
interface ConnectedItemsState<T extends ItemProps> {
  emptyPlaceholder: {
    items: React.ReactNode | undefined;
    connectedItems: React.ReactNode | undefined;
  };
  query: {
    items: string,
    connectedItems: string,
    placeholder: string;
  };
  modalVisibility: boolean;
  items: {
    selected: T[];
    filteredConnected: T[];
    filtered: T[];
  };
};

interface CustomFiltersState {
  selected: number;
  sortSelected: string[];
  queryValue: string;
  filter: {
    name: string;
    status?: string;
  }
}

/* ---------- Props ---------- */
interface ConnectedItemsProps<T extends ItemProps> {
  withinCard?: boolean;
  labelHidden?: boolean;
  error?: string;
  showEmptyPlaceholder?: boolean;
  resourceName: {
    singular: string;
    plural: string;
  };
  connectedItems: T[];
  items: T[];
  action: {
    onRemove: (id: number) => void;
    onSave: (items: T[]) => void;
  };
  isSubmitting: boolean;
};

interface CustomDatepickerProps {
  label?: string;
  currentValue: Date;
  onChange: (value: string) => void;
  disableDatesBefore?: boolean;
  disabled?: boolean;
  error?: string | boolean;
}

interface CustomDropZoneProps {
  label?: string;
  title?: string;
  subtitle?: string;
  value?: File | string;
  acceptedTypes: AcceptedFileType[];
  onChange?: (files: File[] | File | null) => void;
  error?: string;
};

interface CustomFiltersProps {
  data: TableData[];
  onSortedDataChange: (data: TableData[] | undefined) => void;  
  onCancel: {
    disabled: boolean;
    loading: boolean;
    onAction: () => void
  }
}

interface CustomInlineErrorProps {
  error?: string | null;
}

interface CustomListProps {
  title: string;
  includeDrag?: boolean;
  includeIcon?: boolean;
  resourceName: { singular: string; plural: string };
  data: CustomListData[];
  activeId: {
    value: number | null,
    onChange: (value: number | null) => void;
  }
  onDataChange: (listData: CustomListData[]) => void;
  onItemAppend: () => void;
  onItemPop: (id: number) => void;
  renderActiveHeader: (id: number) => React.ReactNode;
  renderActiveItem: (id: number) => React.ReactNode;
}

interface CustomModalProps { 
  content: {
    title: string,
    subtitle?: string,
  }
  modal: {
    open: boolean;
    setModal: (value: boolean) => void;
  }
  children?: React.ReactNode;
  actions?: {
    primary: {
      content: string;
      onAction: () => void;
      tone?: ToneValue.Critical | ToneValue.Success;
      loading?: boolean;
    },
    secondary?: {
      content?: string;
      onAction?: () => void;
    }
  }
}

interface CustomSelectProps {
  label?: string | React.ReactNode;
  labelInline?: boolean;
  prefix?: string;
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

interface CustomTableProps {
  data: TableData[];
  selectable?: boolean;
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
  includePagination?: boolean;
  includeFilters?: boolean;
}

interface CustomTabsProps {
  title?: string;
  options: TabProps[];
  currentValue: string | number;
  onChange: (value: string | number) => void;
  children?: React.ReactNode;
}

interface CustomTextfieldProps {
  label: string;
  type?: 'text' | 'email' | 'number' | 'integer' | 'password' | 'search' | 'tel' | 'url' | 'date' | 'datetime-local' | 'month' | 'time' | 'week' | 'currency';
  autoComplete?: string;
  currentValue: string;
  onChange: (value: string) => void;
  error?: string;
  multiline?: number | undefined;
  placeholder?: string;
  prefix?: string;
  suffix?: React.ReactNode;
  width?: number;
  subtitle?: string;
  min?: number;
  max?: number;
}

interface CustomTimepickerProps {
  label?: string;
  currentValue: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | boolean;
};


interface ErrorBannerProps {
  content: string;
  visible: boolean;
  onDismiss: (payload: BannerState) => void;
}

interface FormSectionProps {
  title?: string;
  children: React.ReactNode;
  gap?: ResponsiveProp<SpaceScale>;
  padding?: ResponsiveProp<SpaceScale>
}

interface SortableListProps {
  error?: string;
  resourceName: {
    singular: string;
    plural: string;
  }

  emptyState?: React.ReactNode;

  content?: {
    headerTitle?: string;
    body?: (item: ItemProps) => React.ReactNode;
    footer?: React.ReactNode;
  }
  
  items: {
    value: ItemProps[] | null;
    onChange: (items: ItemProps[]) => void;
  };
  draggable?: boolean;
  withinCard?: boolean;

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

interface TypographyProps {
  type: 'title' | 'subtitle';
  size?: 'lg' | 'md' | 'sm' | 'xs'
  text: string;
}

export type {
  // Props
  ConnectedItemsProps,
  CustomDatepickerProps,
  CustomDropZoneProps,
  CustomFiltersProps,
  CustomInlineErrorProps,
  CustomListProps,
  CustomModalProps,
  CustomSelectProps,
  CustomTableProps,
  CustomTabsProps,
  CustomTextfieldProps,
  CustomTimepickerProps,
  ErrorBannerProps,
  FormSectionProps,
  SortableListProps,
  TypographyProps,

  // States
  ConnectedItemsState,
  CustomFiltersState,

  // Base Types
  CustomListData,
  TableData,
  ListItemAction,
  SortableListItem,
  SortableListItemAction,
  BannerState
}