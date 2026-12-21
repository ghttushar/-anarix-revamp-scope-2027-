// The app's JSX dev runtime: React's, with "Ann" set in Ann's face in text children (see annify.ts).
import * as R from "react/jsx-dev-runtime";
import { annifyProps } from "./annify";

export const Fragment = R.Fragment;
export const jsxDEV = ((type: never, props: never, ...rest: never[]) =>
  (R.jsxDEV as (...a: unknown[]) => unknown)(type, annifyProps(type, props), ...rest)) as typeof R.jsxDEV;
