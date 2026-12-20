// Compile-time constants: vite.config.mts `define`. Tests set them as globals
// (vitest.setup.ts).
// `var` makes them properties of globalThis too, which is how the tests set them.
/* eslint-disable no-var */
declare var __APP_VERSION__: string;
declare var __BUILD_TIME__: number | string | undefined;
declare var __SHARING__: boolean;
declare var __OFFLINE__: boolean;
declare var __HOSTED_URL__: string;
// This copy's repository and maintainer (scripts/repository.ts), empty when unknown.
declare var __REPOSITORY_URL__: string;
declare var __MAINTAINER__: string;
/* eslint-enable no-var */
