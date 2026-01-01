// custom-elements.d.ts

import * as React from 'react';
import {
  UIModalAttributes,
  SAppWindowAttributes,
  UINavMenuAttributes,
  SAppNavAttributes,
  UISaveBarAttributes,
  UITitleBarAttributes,
  SPageAttributes,
  ButtonHTMLAttributes
} from '@shopify/app-bridge-types';

interface AppBridgeElements {
  'ui-modal': UIModalAttributes;
  's-app-window': SAppWindowAttributes;
  'ui-nav-menu': UINavMenuAttributes;
  's-app-nav': SAppNavAttributes;
  'ui-save-bar': UISaveBarAttributes;
  'ui-title-bar': UITitleBarAttributes;
  's-page': SPageAttributes;
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends AppBridgeElements {}
  }
}