// The app's JSX runtime: React's, with "Ann" set in Ann's face in text children (see annify.ts).
import * as R from "react/jsx-runtime";
import { annifyProps } from "./annify";

type Jsx = typeof R.jsx;
export const Fragment = R.Fragment;
export const jsx: Jsx = (type, props, key) => R.jsx(type, annifyProps(type, props as never) as never, key);
export const jsxs: Jsx = (type, props, key) => R.jsxs(type, annifyProps(type, props as never) as never, key);
