/**
 * Modules from the base to the top: each one only imports the ones before it.
 */
const MODULE_ORDER = [
  "shell",
  "auth",
  "marked",
  "features",
  "showcase",
  "profile",
  "images",
  "journal",
  "library",
  "table",
  "sheet",
  "arena",
  "loading",
];

const restrict = (group, message) => ({
  "no-restricted-imports": ["error", { patterns: [{ group, message }] }],
});

const inside = (name) => [`@/modules/${name}`, `@/modules/${name}/**`];

/**
 * The dependency rule of `docs/ARCH.md`: shared is a leaf, core does not know the features and modules never
 * import a module above them. Two files compose the others on purpose: the app store (every slice) and the
 * global providers.
 */
export const layerRules = [
  {
    files: ["src/shared/**"],
    rules: restrict(
      ["@/modules/**", "@/core/**", "@/app/**"],
      "shared é a folha: não importa módulos, core nem app.",
    ),
  },
  {
    files: ["src/core/**"],
    ignores: ["src/core/providers/providers.tsx"],
    rules: restrict(["@/modules/**", "@/app/**"], "core não conhece os módulos."),
  },
  ...MODULE_ORDER.map((name, index) => ({
    files: [`src/modules/${name}/**`],
    ignores: ["src/modules/shell/store/appSlice/**"],
    rules: restrict(
      ["@/app/**", ...MODULE_ORDER.slice(index + 1).flatMap(inside)],
      `${name} não importa módulos acima dele (ordem em eslint.layers.mjs).`,
    ),
  })),
  {
    files: ["src/modules/shell/store/appSlice/**"],
    rules: restrict(
      ["@/app/**", "@/modules/*/{components,hooks,providers,services}/**"],
      "O store só compõe os slices dos módulos.",
    ),
  },
];
