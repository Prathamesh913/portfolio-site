import type {
  ConfluenceVariant,
  ConfluenceVariantEngine,
  ConfluenceVariantMeta,
} from "../types";
import { haloVariant } from "./halo";
import { mandalaVariant } from "./mandala";
import { vortexVariant } from "./vortex";
import { weaveVariant } from "./weave";
import { wreathVariant } from "./wreath";

export const VARIANT_ENGINES: Record<
  ConfluenceVariant,
  ConfluenceVariantEngine
> = {
  weave: weaveVariant,
  halo: haloVariant,
  vortex: vortexVariant,
  wreath: wreathVariant,
  mandala: mandalaVariant,
};

export const CONFLUENCE_VARIANTS: readonly ConfluenceVariantMeta[] = [
  weaveVariant,
  haloVariant,
  vortexVariant,
  wreathVariant,
  mandalaVariant,
].map(({ id, label, description }) => ({ id, label, description }));
