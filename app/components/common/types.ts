import { AcceptedFileType, StatusType } from "app/constants/enums";

// /* ---------- Base Types ---------- */
export type ItemProps = {
  id: number | string;
  title: string;
  url: string | null;
  color?: string;
  status?: StatusType | string;
  disabled?: boolean;
}

type BannerState = {
  content: string | null;
  visible: boolean;
};

// /* ---------- Form State ---------- */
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

// /* ---------- Props ---------- */
interface ConnectedItemsProps<T extends ItemProps> {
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
};

interface CustomDropZoneProps {
  label: string;
  value?: File | string;
  acceptedTypes: AcceptedFileType[];
  onChange?: (files: File[] | File | null) => void;
  error?: string;
};

interface CustomInlineErrorProps {
  error?: string | null;
}

interface CustomSelectProps {
  label?: string;
  options: {
    value: string;
    label: string;
  }[];
  currentValue: string;
  onChange: (value: string) => void;
  error?: string;
  size?: 'small' | 'base'
}

interface CustomTextfieldProps {
  label?: string;
  type?: "text" | "number" | "textarea";
  currentValue: string;
  onChange?: (value: string) => void;
  onInput?: (value: string) => void;
  error?: string;
  placeholder?: string;
  size?: 'base' | 'small';
  icon?: string;
  required?: boolean;

  // number-only props
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
  inputMode?: 'decimal' | 'numeric'
}

interface CustomTimepickerProps {
  label: string;
  currentValue: string;
  onChange: (value: string) => void;
  // disabled?: boolean;
  error?: string | boolean;
};


interface ErrorBannerProps {
  content: string;
  visible: boolean;
  onDismiss: (payload: BannerState) => void;
}

export type {
  // Props
  ConnectedItemsProps,
  CustomDropZoneProps,
  CustomInlineErrorProps,
  CustomSelectProps,
  CustomTextfieldProps,
  CustomTimepickerProps,
  ErrorBannerProps,

  // States
  ConnectedItemsState,

  // Base Types
  BannerState
}