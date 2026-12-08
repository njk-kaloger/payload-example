import axeCore, { type AxeResults, type RunOptions } from "axe-core";

/**
 * axe over a rendered component, for the run is asked of every
 * component spec. Pass `render`'s `container` and assert with
 * `toHaveNoViolations()`, which `./setup/react` registers.
 *
 * One rule is off, once, here rather than in any spec: `region` asks that all
 * of a page's content sit inside landmarks. That is a property of a page, and a
 * component rendered on its own is never inside one.
 */
const options: RunOptions = { rules: { region: { enabled: false } } };

export const axe = (container: Element): Promise<AxeResults> =>
  axeCore.run(container, options);
