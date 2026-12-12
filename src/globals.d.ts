// Compile-time constants: vite.config.mts `define`. Tests set them as globals
// (vitest.setup.ts).
declare const __BUILD_TIME__: number | string | undefined;
declare const __SHARING__: boolean;
declare const __OFFLINE__: boolean;
declare const __HOSTED_URL__: string;
