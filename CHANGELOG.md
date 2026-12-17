## [2.5.29](https://github.com/hyperi-io/claudemeter/compare/v2.5.28...v2.5.29) (2026-12-17)


### Bug Fixes

* **context:** 1M on Opus 4.7+ without Pro credits ([9f1babc](https://github.com/hyperi-io/claudemeter/commit/9f1babcd3c87c6b6745482759654ea2286b69a2d))
* **profiles:** name the Max and Ultra profiles ([2d9303e](https://github.com/hyperi-io/claudemeter/commit/2d9303e313dcc6330e87f46b312527407f67bbf4))

## [2.5.28](https://github.com/hyperi-io/claudemeter/compare/v2.5.27...v2.5.28) (2026-12-17)


### Bug Fixes

* **simulator:** simulate the auto-compact window ([2a3bcea](https://github.com/hyperi-io/claudemeter/commit/2a3bcea49560100608127f8a173daa014197463c))

## [2.5.27](https://github.com/hyperi-io/claudemeter/compare/v2.5.26...v2.5.27) (2026-12-16)


### Bug Fixes

* **deps:** hold semantic-release below 26, fix the Node guard ([39ecfc0](https://github.com/hyperi-io/claudemeter/commit/39ecfc0ea00a659d7067806eac5000de86e0fc18))

## [2.5.26](https://github.com/hyperi-io/claudemeter/compare/v2.5.25...v2.5.26) (2026-12-16)


### Bug Fixes

* **deps:** update semver 7.8.6, actions and Renovate Node cap ([92e522a](https://github.com/hyperi-io/claudemeter/commit/92e522a77e40417bf7bb75c14357103caa0828c1))

## [2.5.25](https://github.com/hyperi-io/claudemeter/compare/v2.5.24...v2.5.25) (2026-12-15)


### Bug Fixes

* **usage:** per-account usage cache and auto-compact marker ([286d111](https://github.com/hyperi-io/claudemeter/commit/286d111ab58dfa1b1b60b78269975521c7c72db3))

## [2.5.24](https://github.com/hyperi-io/claudemeter/compare/v2.5.23...v2.5.24) (2026-10-31)


### Bug Fixes

* handle Ultra accounts with no 5-hour limit ([#76](https://github.com/hyperi-io/claudemeter/issues/76)) ([76a3b93](https://github.com/hyperi-io/claudemeter/commit/76a3b932e5b9fc91a560fd07a0cce80a28b140af))

## [2.5.23](https://github.com/hyperi-io/claudemeter/compare/v2.5.22...v2.5.23) (2026-10-19)


### Bug Fixes

* keep Tk and the usage bars legible on any status bar ([#69](https://github.com/hyperi-io/claudemeter/issues/69)) ([4f4de4d](https://github.com/hyperi-io/claudemeter/commit/4f4de4db063dda5a5a1a2425f21de2359733ecaf)), closes [#163a63](https://github.com/hyperi-io/claudemeter/issues/163a63)

## [2.5.22](https://github.com/hyperi-io/claudemeter/compare/v2.5.21...v2.5.22) (2026-10-16)


### Bug Fixes

* keep the Tk gauge working on huge transcripts and over Remote-SSH ([#67](https://github.com/hyperi-io/claudemeter/issues/67)) ([873da8c](https://github.com/hyperi-io/claudemeter/commit/873da8c764a2fa17c4734aa7c4dbbf58ce1bd02b))

## [2.5.21](https://github.com/hyperi-io/claudemeter/compare/v2.5.20...v2.5.21) (2026-10-12)


### Bug Fixes

* report only Claude Code and API service status ([a90b3d7](https://github.com/hyperi-io/claudemeter/commit/a90b3d7de823baeb90e441002671ab8c852cc692))

## [2.5.20](https://github.com/hyperi-io/claudemeter/compare/v2.5.19...v2.5.20) (2026-08-13)


### Bug Fixes

* **deps:** update dependency nanoid to v6 ([021758b](https://github.com/hyperi-io/claudemeter/commit/021758bde7db0cc9788122c3d616c2b48a41ab1b))
* tell a store missing its login apart from no store at all ([4a561fa](https://github.com/hyperi-io/claudemeter/commit/4a561fa6663bd6d584c0c0662c5784f8a3c3a8a6)), closes [#61](https://github.com/hyperi-io/claudemeter/issues/61)

## [2.5.19](https://github.com/hyperi-io/claudemeter/compare/v2.5.18...v2.5.19) (2026-08-13)


### Bug Fixes

* add Nopilot, an opt-in declutter for the built-in AI surfaces ([eba9dbe](https://github.com/hyperi-io/claudemeter/commit/eba9dbea8c98d79d03e101e5e4e1654f3f0cb054))
* point the blank-token remedy at deleting the store, not logout ([833e7d6](https://github.com/hyperi-io/claudemeter/commit/833e7d6d036b300349919540d1c38b2f4594677d)), closes [#57](https://github.com/hyperi-io/claudemeter/issues/57) [anthropics/claude-code#84331](https://github.com/anthropics/claude-code/issues/84331) [#83345](https://github.com/hyperi-io/claudemeter/issues/83345) [#83464](https://github.com/hyperi-io/claudemeter/issues/83464)
* trim the Nopilot scope note from the README ([4f8ed88](https://github.com/hyperi-io/claudemeter/commit/4f8ed889af80758b1221ec7f45fca84d691651e5))

## [2.5.18](https://github.com/hyperi-io/claudemeter/compare/v2.5.17...v2.5.18) (2026-08-12)


### Bug Fixes

* ship happy hour disabled by default ([17387b7](https://github.com/hyperi-io/claudemeter/commit/17387b7bcf8bf75f84e7517a8d29e04ca92097df))

## [2.5.17](https://github.com/hyperi-io/claudemeter/compare/v2.5.16...v2.5.17) (2026-08-05)


### Bug Fixes

* **ci:** mint the App token from the client ID, not the app ID ([#59](https://github.com/hyperi-io/claudemeter/issues/59)) ([ebaceed](https://github.com/hyperi-io/claudemeter/commit/ebaceed50068b5763c7f9e190bbd3e67a381e2b8)), closes [hyperi-io/hyperi-ci#100](https://github.com/hyperi-io/hyperi-ci/issues/100)

## [2.5.16](https://github.com/hyperi-io/claudemeter/compare/v2.5.15...v2.5.16) (2026-08-04)


### Bug Fixes

* **deps:** clear the seven open advisories in the dev tree ([29ec938](https://github.com/hyperi-io/claudemeter/commit/29ec938af308c42fa4f071673e84dfd5e4cfba61))
* hide the context gauge in a remote window instead of guessing ([58996a8](https://github.com/hyperi-io/claudemeter/commit/58996a8358958c9dffa12e2de814877e5caa4ae7)), closes [#58](https://github.com/hyperi-io/claudemeter/issues/58)

## [2.5.15](https://github.com/hyperi-io/claudemeter/compare/v2.5.14...v2.5.15) (2026-08-04)


### Bug Fixes

* stop offering a login that lands on the wrong machine ([c4cc3cb](https://github.com/hyperi-io/claudemeter/commit/c4cc3cb426236652fc169c8b6ab457abaa7d0222)), closes [#57](https://github.com/hyperi-io/claudemeter/issues/57) [#58](https://github.com/hyperi-io/claudemeter/issues/58)

## [2.5.14](https://github.com/hyperi-io/claudemeter/compare/v2.5.13...v2.5.14) (2026-08-04)


### Bug Fixes

* close the leaks and the regression the auth-failure review found ([a0fdc9a](https://github.com/hyperi-io/claudemeter/commit/a0fdc9a8a760a4360f984399fc594eda009298ec)), closes [#57](https://github.com/hyperi-io/claudemeter/issues/57)
* stop gauges flickering when mixed extension versions share the cache ([914c4fb](https://github.com/hyperi-io/claudemeter/commit/914c4fb11c9dbd22a532e2e9d2204ef35efba9c8))
* tell the truth about why a Claude login failed ([da4b4c4](https://github.com/hyperi-io/claudemeter/commit/da4b4c4c28e1b62fbd6abde34df0734285ea9fb9)), closes [#57](https://github.com/hyperi-io/claudemeter/issues/57) [anthropics/claude-code#83345](https://github.com/anthropics/claude-code/issues/83345) [#83464](https://github.com/hyperi-io/claudemeter/issues/83464) [#83639](https://github.com/hyperi-io/claudemeter/issues/83639) [#57](https://github.com/hyperi-io/claudemeter/issues/57)

## [2.5.13](https://github.com/hyperi-io/claudemeter/compare/v2.5.12...v2.5.13) (2026-08-03)


### Bug Fixes

* **deps:** raise the brace-expansion override past GHSA-mh99-v99m-4gvg ([158f43f](https://github.com/hyperi-io/claudemeter/commit/158f43fd53740b2d73727a058a6f99d9b28486dc))
* resolve the context window from the model, and draw the per-model weekly caps ([040d69c](https://github.com/hyperi-io/claudemeter/commit/040d69cbb70f8e6cc7a9455ba58707c1cc606c5e)), closes [#55](https://github.com/hyperi-io/claudemeter/issues/55) [#56](https://github.com/hyperi-io/claudemeter/issues/56) [#55](https://github.com/hyperi-io/claudemeter/issues/55) [#56](https://github.com/hyperi-io/claudemeter/issues/56)

## [2.5.12](https://github.com/hyperi-io/claudemeter/compare/v2.5.11...v2.5.12) (2026-07-30)


### Bug Fixes

* judge session liveness by the newest prompt, not the file mtime ([9bb52cf](https://github.com/hyperi-io/claudemeter/commit/9bb52cf944a28c91482e4a08adcaadbc00c61953))

## [2.5.11](https://github.com/hyperi-io/claudemeter/compare/v2.5.10...v2.5.11) (2026-07-29)


### Bug Fixes

* remove per-plan context window claims from the Tk profiles ([36766a3](https://github.com/hyperi-io/claudemeter/commit/36766a321767751f2387eb527c199dd773a32aac))

## [2.5.10](https://github.com/hyperi-io/claudemeter/compare/v2.5.9...v2.5.10) (2026-07-28)


### Bug Fixes

* Derek manual rework and removal fix for ai code. Oh the irony. ([091de49](https://github.com/hyperi-io/claudemeter/commit/091de49891eeab41fc8dd7d7fe536585a5883d03))

## [2.5.9](https://github.com/hyperi-io/claudemeter/compare/v2.5.8...v2.5.9) (2026-07-28)


### Bug Fixes

* DT complete review ([7cfd2b1](https://github.com/hyperi-io/claudemeter/commit/7cfd2b1e8b490ba7fae747c093e30c175a0f2549))
* **tk:** key transcript identity off the first line, not a byte window ([418bd7d](https://github.com/hyperi-io/claudemeter/commit/418bd7d3803e553b3eb9b5a04858d111720e105e))

## [2.5.8](https://github.com/hyperi-io/claudemeter/compare/v2.5.7...v2.5.8) (2026-07-28)


### Bug Fixes

* **tk:** detect a transcript rewritten to the same size ([769b824](https://github.com/hyperi-io/claudemeter/commit/769b824ac70925801305fc7e76bbdf1c566897bd))

## [2.5.7](https://github.com/hyperi-io/claudemeter/compare/v2.5.6...v2.5.7) (2026-07-28)


### Bug Fixes

* **tk:** warn against where the session actually auto-compacts ([cbe5412](https://github.com/hyperi-io/claudemeter/commit/cbe5412aa84119443732fd48d25ccf0d43c9bdf7))

## [2.5.6](https://github.com/hyperi-io/claudemeter/compare/v2.5.5...v2.5.6) (2026-07-20)


### Bug Fixes

* Tk context accounting and project-directory resolution ([0f30815](https://github.com/hyperi-io/claudemeter/commit/0f308156ced21e0b07f8204f4bcb41025cd0c5bc)), closes [#54](https://github.com/hyperi-io/claudemeter/issues/54) [#52](https://github.com/hyperi-io/claudemeter/issues/52) [#53](https://github.com/hyperi-io/claudemeter/issues/53)

## [2.5.5](https://github.com/hyperi-io/claudemeter/compare/v2.5.4...v2.5.5) (2026-07-14)


### Bug Fixes

* local plan detection via organizationType ([c62bdc8](https://github.com/hyperi-io/claudemeter/commit/c62bdc8d81f43c687fbede283152f3093e6b1b42)), closes [#51](https://github.com/hyperi-io/claudemeter/issues/51)

## [2.5.4](https://github.com/hyperi-io/claudemeter/compare/v2.5.3...v2.5.4) (2026-07-08)


### Bug Fixes

* valid Keychain token over stale file ([#50](https://github.com/hyperi-io/claudemeter/issues/50)) ([ee3b17f](https://github.com/hyperi-io/claudemeter/commit/ee3b17f9e62bf6d95e0666e604c0b1623876faec))

## [2.5.3](https://github.com/hyperi-io/claudemeter/compare/v2.5.2...v2.5.3) (2026-07-08)


### Bug Fixes

* order tooltip Current context above Session ([17d9358](https://github.com/hyperi-io/claudemeter/commit/17d9358fe5cfdfb49410186dc62d039b3671ad03))

## [2.5.2](https://github.com/hyperi-io/claudemeter/compare/v2.5.1...v2.5.2) (2026-07-08)


### Bug Fixes

* require VS Code 1.125+ / Node 24; HyperI mark ([b6f56e3](https://github.com/hyperi-io/claudemeter/commit/b6f56e39c3352e6ae8a870ddcbe01b61fa5d60c5))

## [2.5.1](https://github.com/hyperi-io/claudemeter/compare/v2.5.0...v2.5.1) (2026-07-08)


### Bug Fixes

* tooltip nudge, log privacy, logout cache ([1a5b46d](https://github.com/hyperi-io/claudemeter/commit/1a5b46de58b873a5ebbb43919e39fe7f42c914fe))

# [2.5.0](https://github.com/hyperi-io/claudemeter/compare/v2.4.13...v2.5.0) (2026-07-07)


### Features

* browserless usage via Claude Code token ([bf2ef65](https://github.com/hyperi-io/claudemeter/commit/bf2ef658aeaacf45e42effd9c996a237887c005e)), closes [#49](https://github.com/hyperi-io/claudemeter/issues/49)

## [2.4.13](https://github.com/hyperi-io/claudemeter/compare/v2.4.12...v2.4.13) (2026-06-14)


### Bug Fixes

* **login:** carry device cookies, reactive expiry ([eede401](https://github.com/hyperi-io/claudemeter/commit/eede401a6a45bcb3b458fc1112a9ccb9403ed0cc))

## [2.4.12](https://github.com/hyperi-io/claudemeter/compare/v2.4.11...v2.4.12) (2026-06-14)


### Bug Fixes

* **login:** code login hangs on networkidle goto ([f4a1521](https://github.com/hyperi-io/claudemeter/commit/f4a152115927b4b770b8ae0e99d3557fb4764e72))

## [2.4.11](https://github.com/hyperi-io/claudemeter/compare/v2.4.10...v2.4.11) (2026-06-11)


### Bug Fixes

* add session hard deck and 10min live window ([d8c9b0f](https://github.com/hyperi-io/claudemeter/commit/d8c9b0f4cc598649bdd1170d16afe7cea5f9ebf4))

## [2.4.10](https://github.com/hyperi-io/claudemeter/compare/v2.4.9...v2.4.10) (2026-06-11)


### Bug Fixes

* Tk shows largest live session in window ([f56ae41](https://github.com/hyperi-io/claudemeter/commit/f56ae4199c1a9283629da6eb91052d1e93cf6dae))

## [2.4.9](https://github.com/hyperi-io/claudemeter/compare/v2.4.8...v2.4.9) (2026-06-11)


### Bug Fixes

* dash spaces in workspace path for Tk gauge ([885562a](https://github.com/hyperi-io/claudemeter/commit/885562aaa075a667b9076303814cc3445a860e60)), closes [#43](https://github.com/hyperi-io/claudemeter/issues/43)
* detect 1M context window for Fable 5 ([113d13d](https://github.com/hyperi-io/claudemeter/commit/113d13da706b47a26f900e73419ffa9943f1e3d0))
* gate Tk rot on window size not the profile ([03466a2](https://github.com/hyperi-io/claudemeter/commit/03466a246a3412df0e5a9d6fadb9c503903700b4))
* Tk gauge follows the active conversation ([a10c2cc](https://github.com/hyperi-io/claudemeter/commit/a10c2cc55d6f986b158b1c05ca95f56ba2aec972))

## [2.4.8](https://github.com/hyperi-io/claudemeter/compare/v2.4.7...v2.4.8) (2026-06-10)


### Bug Fixes

* verify session cookie before ending login ([e97c199](https://github.com/hyperi-io/claudemeter/commit/e97c199644de350c99318a4e208b333fa5c7186c)), closes [#42](https://github.com/hyperi-io/claudemeter/issues/42) [#42](https://github.com/hyperi-io/claudemeter/issues/42)

## [2.4.7](https://github.com/hyperi-io/claudemeter/compare/v2.4.6...v2.4.7) (2026-05-29)


### Bug Fixes

* **deps:** patch dependency advisories; remove private tooling from repo ([95d3db8](https://github.com/hyperi-io/claudemeter/commit/95d3db8c6a7c9ec4e8bb616048d7c0e5d0a2bb10))

## [2.4.6](https://github.com/hyperi-io/claudemeter/compare/v2.4.5...v2.4.6) (2026-05-29)


### Bug Fixes

* **tk:** continuous white→blue rot gauge gradient ([e6dba52](https://github.com/hyperi-io/claudemeter/commit/e6dba527b67dbabd9026478fcf8237f4e50cb006)), closes [#eef5fc](https://github.com/hyperi-io/claudemeter/issues/eef5fc) [#163a63](https://github.com/hyperi-io/claudemeter/issues/163a63)

## [2.4.5](https://github.com/hyperi-io/claudemeter/compare/v2.4.4...v2.4.5) (2026-05-24)


### Bug Fixes

* **login:** pid-liveness lock, sandbox-flag cleanup, paste-cookie fallback ([#37](https://github.com/hyperi-io/claudemeter/issues/37)) ([8cff58b](https://github.com/hyperi-io/claudemeter/commit/8cff58bfecf5e5aae3ecdab04800fa897f78eec3))

## [2.4.4](https://github.com/hyperi-io/claudemeter/compare/v2.4.3...v2.4.4) (2026-05-20)


### Bug Fixes

* **login:** give the initial login goto 5 min instead of 45s ([ba63750](https://github.com/hyperi-io/claudemeter/commit/ba63750ef8adcf8c8b9f46047e85296a8de2dc3d))

## [2.4.3](https://github.com/hyperi-io/claudemeter/compare/v2.4.2...v2.4.3) (2026-05-20)


### Bug Fixes

* **login:** tiny-window, sandbox-warning, and tempdir-cleanup bugs ([efab74d](https://github.com/hyperi-io/claudemeter/commit/efab74dea1b7b7107847eb80c367a31dbe1a1fdd))

## [2.4.2](https://github.com/hyperi-io/claudemeter/compare/v2.4.1...v2.4.2) (2026-05-20)


### Bug Fixes

* **ci:** stop stripping node_modules from the published VSIX ([ce8839a](https://github.com/hyperi-io/claudemeter/commit/ce8839aedb3f82289c7904a37883ec8e80ac97de))

## [2.4.1](https://github.com/hyperi-io/claudemeter/compare/v2.4.0...v2.4.1) (2026-05-18)


### Bug Fixes

* **tk:** clarify rot tier tooltip headlines ([37ec24f](https://github.com/hyperi-io/claudemeter/commit/37ec24f934cbacb5b114d2f1d65f5333eaba8954))

# [2.4.0](https://github.com/hyperi-io/claudemeter/compare/v2.3.10...v2.4.0) (2026-05-15)


### Bug Fixes

* **deps:** npm audit fix — resolve 3 vulnerabilities (fast-uri, basic-ftp, ip-address) ([5cc5898](https://github.com/hyperi-io/claudemeter/commit/5cc589833ceceee6af7d88f3930fda184a29ed35))
* ship playwright-core as external dependency, refactor extension.js ([d0179ca](https://github.com/hyperi-io/claudemeter/commit/d0179cafd567261b6838a2eb68b64bc457ac8427))
* **tk:** convert profileSelector.js from ESM to CommonJS ([5a2f3f7](https://github.com/hyperi-io/claudemeter/commit/5a2f3f73545d364e3506c23bb8bdde65c703f21b))
* **tk:** pass tokensInfo to composeTooltip + cleanup ([6420f72](https://github.com/hyperi-io/claudemeter/commit/6420f72651cf63bf634bbb76b75b0a6b5b8761a4))


### Features

* **deps:** migrate puppeteer-core → playwright-core; Node 22 baseline; F5 simulator expansion ([3b0f892](https://github.com/hyperi-io/claudemeter/commit/3b0f8920512de20cddca22020f5a7bb267aa4b02)), closes [microsoft/playwright#33031](https://github.com/microsoft/playwright/issues/33031)
* **schema:** profile-driven Tk threshold settings + theme colours ([b57faad](https://github.com/hyperi-io/claudemeter/commit/b57faad2b3d1ae798a39f3c396a32569ba7fa5ae))
* **simulator:** test-mode simulator state for F5 debugging ([ac49c0d](https://github.com/hyperi-io/claudemeter/commit/ac49c0db7939a51e9f7c922b1ca38df49727e839))
* **simulator:** wire overrides into statusBar + 8 palette commands ([3b7a4b2](https://github.com/hyperi-io/claudemeter/commit/3b7a4b2907f1a3bdcf4010ae40a7850787a939a2))
* **tk:** colorResolver — three-layer tier-colour resolution ([e7e6851](https://github.com/hyperi-io/claudemeter/commit/e7e6851cbf7a027c87527800813241da5f3b72f9))
* **tk:** data modules — tier→colour map and tier→recommendation map ([8c12b53](https://github.com/hyperi-io/claudemeter/commit/8c12b53fc0a9d455e7de30376ec9b76f3b724d12))
* **tk:** getTkLevel — pure 5-tier resolver anchored to absolute tokens ([8341a59](https://github.com/hyperi-io/claudemeter/commit/8341a59ad274c3d67d3ceff832075bfd89f95c1e))
* **tk:** one-shot legacy-settings migration to profile-driven model ([0980f20](https://github.com/hyperi-io/claudemeter/commit/0980f20c4a7dfd286036994a9ee6ab1f9713dd0c))
* **tk:** profile definitions per Claude account tier ([b908fe5](https://github.com/hyperi-io/claudemeter/commit/b908fe5cda36d758c0b231c2d864f5edfd74a581))
* **tk:** profileSelector — explicit priority chain over detection signals ([61dc1d0](https://github.com/hyperi-io/claudemeter/commit/61dc1d052d133bb5baad930622d9ff973f01968e))
* tooltip section split + tier-colour wrapping ([e94f998](https://github.com/hyperi-io/claudemeter/commit/e94f9988a6e258d25e0e3e9411ce26ddee6a50d6))
* wire legacy-settings migration on extension activation ([ae6a71f](https://github.com/hyperi-io/claudemeter/commit/ae6a71fb568bcda990412c32c5c64edc1d30eb0a))
* wire profile-driven Tk threshold system into statusBar ([26eb817](https://github.com/hyperi-io/claudemeter/commit/26eb8171b4dfa823cc62d3e2323be381e9bfe68d))

## [2.3.10](https://github.com/hyperi-io/claudemeter/compare/v2.3.9...v2.3.10) (2026-05-06)


### Bug Fixes

* rework gauge thresholds and status icons ([0680729](https://github.com/hyperi-io/claudemeter/commit/0680729793ba2b903546bebf65a74f00adb70973))

## [2.3.9](https://github.com/hyperi-io/claudemeter/compare/v2.3.8...v2.3.9) (2026-04-30)


### Bug Fixes

* rework outage rendering and panel grouping ([6891955](https://github.com/hyperi-io/claudemeter/commit/6891955153f025f0d05709f93f4812e591ae3312))

## [2.3.8](https://github.com/hyperi-io/claudemeter/compare/v2.3.7...v2.3.8) (2026-04-26)


### Bug Fixes

* **perf:** debounce JSONL watcher to coalesce per-message bursts ([c11a01e](https://github.com/hyperi-io/claudemeter/commit/c11a01e30e193f9d8d8169bd39ae0a5eef53b601)), closes [#32](https://github.com/hyperi-io/claudemeter/issues/32)

## [2.3.7](https://github.com/hyperi-io/claudemeter/compare/v2.3.6...v2.3.7) (2026-04-25)


### Bug Fixes

* **security:** wire up real submodule guard in CI gates and gitignore ([2e72bde](https://github.com/hyperi-io/claudemeter/commit/2e72bde5f42cb7cceb9267659c5679e9e9d19e72))

## [2.3.6](https://github.com/hyperi-io/claudemeter/compare/v2.3.5...v2.3.6) (2026-04-25)


### Bug Fixes

* **windows:** convert drive-letter colon to dash in Claude project dir lookup ([c4e8d53](https://github.com/hyperi-io/claudemeter/commit/c4e8d538ed601e900dfe106cba09a3373af09ef1))
* **windows:** default usageFormat to barLight where Geometric Shapes don't render ([b6655d7](https://github.com/hyperi-io/claudemeter/commit/b6655d7d9b59b087c64cf776d299806156864e58))

## [2.3.5](https://github.com/hyperi-io/claudemeter/compare/v2.3.4...v2.3.5) (2026-04-20)


### Bug Fixes

* correct peak-window end to 23:00 LA (was 11:00) ([2bbfdb6](https://github.com/hyperi-io/claudemeter/commit/2bbfdb619bbd221db46ed8436e5aea786f1eb569))
* move happy hour to dedicated status-bar panel ([afd0576](https://github.com/hyperi-io/claudemeter/commit/afd05765d8e7b2645983031d46c66a3bbe38c4ff))

## [2.3.4](https://github.com/hyperi-io/claudemeter/compare/v2.3.3...v2.3.4) (2026-04-20)


### Bug Fixes

* address semgrep SAST findings + add hyperi-ci config ([9d8a7b5](https://github.com/hyperi-io/claudemeter/commit/9d8a7b58881e8dc132f9808233069a98bf983e1e))
* detect and render Claude Code rate-limit events in status bar ([6d795f4](https://github.com/hyperi-io/claudemeter/commit/6d795f4b556167561a75feeb2ae5c645ad32b6a6))
* expand tokensDisplay enum with value/limit modes, new default 'limit' ([ac261f7](https://github.com/hyperi-io/claudemeter/commit/ac261f7857ba4263f913358e91db6055f5d23e8f))
* rate-limit badge dev-test tooling + UX cleanups ([9efb12b](https://github.com/hyperi-io/claudemeter/commit/9efb12b49f6889c2805d4124710c0880b0ca08e1))
* render happy-hour icon on Claude label panel ([6b57580](https://github.com/hyperi-io/claudemeter/commit/6b575802bd2f8d42d3538f33dd3767b4419f89a7))
* **wip:** claudeLabelComposer module — platform-state icon composition ([f743017](https://github.com/hyperi-io/claudemeter/commit/f74301794b928416f48e7797327f8cba0a76fcbe))
* **wip:** happyHour module for peak-window detection ([c7fdd63](https://github.com/hyperi-io/claudemeter/commit/c7fdd635c57a26e1133aebea781ebef735d4a859))
* **wip:** rateLimitDetector module — classify + scanTail ([e8fcfa6](https://github.com/hyperi-io/claudemeter/commit/e8fcfa6bc244a56f9bfaba0233b4bf8fb51472c4))
* **wip:** tooltipComposer pure module (extraction scaffold) ([9d17513](https://github.com/hyperi-io/claudemeter/commit/9d17513b1934774cff6468c915a57dd1c3824d43))

## [2.3.3](https://github.com/hyperi-io/claudemeter/compare/v2.3.2...v2.3.3) (2026-04-16)


### Bug Fixes

* **deps:** update puppeteer-core to v24.41.0 ([#26](https://github.com/hyperi-io/claudemeter/issues/26)) ([83576f1](https://github.com/hyperi-io/claudemeter/commit/83576f199057d5a709fe8a4d1a88b94fba8c49be))

## [2.3.2](https://github.com/hyperi-io/claudemeter/compare/v2.3.1...v2.3.2) (2026-04-16)


### Bug Fixes

* display 1M+ token counts in compact m-format ([28aef27](https://github.com/hyperi-io/claudemeter/commit/28aef27c3a78d4722f3a46862d66e2043bab1111))

## [2.3.1](https://github.com/hyperi-io/claudemeter/compare/v2.3.0...v2.3.1) (2026-04-14)


### Bug Fixes

* skip API-only orgs and make login browser stateless ([3902e04](https://github.com/hyperi-io/claudemeter/commit/3902e04be068b0c4afdf726b8bb289c9dd6c4be1))

# [2.3.0](https://github.com/hyperi-io/claudemeter/compare/v2.2.4...v2.3.0) (2026-04-12)


### Bug Fixes

* align context window detection with recent Claude Code changes ([bb60f39](https://github.com/hyperi-io/claudemeter/commit/bb60f39abbf4d0f6f1ef512a16c162905056d384))
* exclude tests, vitest config and renovate config from VSIX ([55efe1b](https://github.com/hyperi-io/claudemeter/commit/55efe1b078a51de3f5963554ecb91c6334d4c328))


### Features

* new tokensDisplay option for Tk status bar item ([507a495](https://github.com/hyperi-io/claudemeter/commit/507a49564dcb281e32c97afb324aced6e2776396))

## [2.2.4](https://github.com/hyperi-io/claudemeter/compare/v2.2.3...v2.2.4) (2026-04-11)


### Bug Fixes

* update marketplace description and docs for recent features ([59eaf9f](https://github.com/hyperi-io/claudemeter/commit/59eaf9f255d52be83edb0cca77cadaafdebe7f63))

## [2.2.3](https://github.com/hyperi-io/claudemeter/compare/v2.2.2...v2.2.3) (2026-04-11)


### Bug Fixes

* stub proxy-agent to drop basic-ftp from bundle ([d15fbeb](https://github.com/hyperi-io/claudemeter/commit/d15fbebb7c257170f6d6783de48242786d31052f))

## [2.2.2](https://github.com/hyperi-io/claudemeter/compare/v2.2.1...v2.2.2) (2026-04-11)


### Bug Fixes

* patch transitive CVEs in basic-ftp, vite, lodash via overrides ([35fac38](https://github.com/hyperi-io/claudemeter/commit/35fac38d9c5df6f20325384f960112863156bc49))

## [2.2.1](https://github.com/hyperi-io/claudemeter/compare/v2.2.0...v2.2.1) (2026-04-11)


### Bug Fixes

* robust account detection, 1M context, multi-instance session safety ([43ec08a](https://github.com/hyperi-io/claudemeter/commit/43ec08a5d269f0a4ca1222ccd826e1928cf3e43a)), closes [#18](https://github.com/hyperi-io/claudemeter/issues/18)

# [2.2.0](https://github.com/hyperi-io/claudemeter/compare/v2.1.5...v2.2.0) (2026-04-02)


### Features

* add AI/ML training restriction policy and crawler blocklist ([ca7cddc](https://github.com/hyperi-io/claudemeter/commit/ca7cddca4a332044058c66698b017e5918676236))


### Reverts

* restore MIT LICENSE, remove FSL/AI policy files (erroneously applied) ([d38e916](https://github.com/hyperi-io/claudemeter/commit/d38e916c73d969092f24e967f802bb656710ccf3))

## [2.1.5](https://github.com/hyperi-io/claudemeter/compare/v2.1.4...v2.1.5) (2026-03-30)


### Bug Fixes

* expand pop culture status messages with 200+ new quotes ([2046077](https://github.com/hyperi-io/claudemeter/commit/2046077dd45487c75144fbe5e2c6bbab53b553d2))

## [2.1.4](https://github.com/hyperi-io/claudemeter/compare/v2.1.3...v2.1.4) (2026-03-24)


### Bug Fixes

* show account email and org type (Personal/Team/Enterprise) in tooltip ([2ef57ea](https://github.com/hyperi-io/claudemeter/commit/2ef57ea68f2f6c9bbff4b50400e69f334078a7d2))

## [2.1.3](https://github.com/hyperi-io/claudemeter/compare/v2.1.2...v2.1.3) (2026-03-24)


### Bug Fixes

* update semantic-release-action to v6 for node24 support ([5573d17](https://github.com/hyperi-io/claudemeter/commit/5573d1761d4c9d32e16fe6077d19862a2fb1d365))

## [2.1.2](https://github.com/hyperi-io/claudemeter/compare/v2.1.1...v2.1.2) (2026-03-24)


### Bug Fixes

* bump engines.vscode to match @types/vscode 1.110.0 ([359f42a](https://github.com/hyperi-io/claudemeter/commit/359f42a3804f7ab7a121c70fe84c7cc52a795d8b))

## [2.1.1](https://github.com/hyperi-io/claudemeter/compare/v2.1.0...v2.1.1) (2026-03-24)


### Bug Fixes

* update dependencies and patch transitive security vulnerabilities ([4456bf9](https://github.com/hyperi-io/claudemeter/commit/4456bf94bee3365e038f127e52b82b333b8a5535))

# [2.1.0](https://github.com/hyperi-io/claudemeter/compare/v2.0.6...v2.1.0) (2026-03-17)


### Features

* auto-detect context window from Claude Code model selection ([fb5406c](https://github.com/hyperi-io/claudemeter/commit/fb5406c0162ef08eade0fcfb4f676499e5deb2a0))

## [2.0.6](https://github.com/hyperi-io/claudemeter/compare/v2.0.5...v2.0.6) (2026-03-16)


### Bug Fixes

* update all CI dependencies to latest versions ([#12](https://github.com/hyperi-io/claudemeter/issues/12)) ([02e5ea7](https://github.com/hyperi-io/claudemeter/commit/02e5ea793e7578b451abff1414d04d626c932513))

## [2.0.5](https://github.com/hyperi-io/claudemeter/compare/v2.0.4...v2.0.5) (2026-03-16)


### Bug Fixes

* add sec commit type to semantic-release config ([6db6691](https://github.com/hyperi-io/claudemeter/commit/6db669156dfc0bc5f061f5f2aab6203078044b4d))

## [2.0.4](https://github.com/hyperi-io/claudemeter/compare/v2.0.3...v2.0.4) (2026-03-16)


### Bug Fixes

* auto-detect context window from model ID ([95e58ee](https://github.com/hyperi-io/claudemeter/commit/95e58ee56933f4660ac12f859acbd3fbceee4134))

## [2.0.3](https://github.com/hyperi-io/claudemeter/compare/v2.0.2...v2.0.3) (2026-03-09)


### Bug Fixes

* add resync account command and clean VSIX build output ([6ae3127](https://github.com/hyperi-io/claudemeter/commit/6ae3127169f653dda4d9ff4ac02db18ab63c6614))

## [2.0.2](https://github.com/hyperi-io/claudemeter/compare/v2.0.1...v2.0.2) (2026-03-06)


### Bug Fixes

* use orgId-only comparison for account switch detection ([bd1ac2e](https://github.com/hyperi-io/claudemeter/commit/bd1ac2e3000d50e8e3ef697a5d198a04921e2da7))

## [2.0.1](https://github.com/hyperi-io/claudemeter/compare/v2.0.0...v2.0.1) (2026-03-06)


### Bug Fixes

* show token gauge in tokenOnlyMode without requiring login ([#11](https://github.com/hyperi-io/claudemeter/issues/11)) ([38df997](https://github.com/hyperi-io/claudemeter/commit/38df9973652c5f32370a615e8523b9d50dd40c28))

# [2.0.0](https://github.com/hyperi-io/claudemeter/compare/v1.3.10...v2.0.0) (2026-03-06)


* feat!: Claudemeter v2 — streamlined HTTP fetching, account verification, HyperI rebrand ([21dd141](https://github.com/hyperi-io/claudemeter/commit/21dd1415c35523cc45673ec72a29a61675d39506))
* feat!: v2 lightweight release — replace Puppeteer with HTTP cookie-based fetching ([6d780fc](https://github.com/hyperi-io/claudemeter/commit/6d780fcb19e6a255fea1a71365d8c251dc759c33))
* feat!: v2 streamlined release — docs and submodule migration ([67dcc3b](https://github.com/hyperi-io/claudemeter/commit/67dcc3b4f05029f71ab64f44cd9fe02c364de1b7))


### Features

* v2 streamlined release — HTTP fetching, account verification, and UX polish ([67fead3](https://github.com/hyperi-io/claudemeter/commit/67fead31b818a7505c47d7d0846c44f389945d2f))


### BREAKING CHANGES

* v2 replaces Puppeteer browser automation with streamlined
HTTP cookie-based fetching. Existing browser sessions are not migrated;
a fresh login is required on first use of v2.

## Features
- HTTP cookie-based fetching: usage data via direct API calls (1-3s, no
  browser overhead) replaces full Puppeteer browser automation (~200MB)
- Self-contained 4.5MB bundle: puppeteer-core bundled via esbuild, no
  node_modules at runtime
- Account verification: after browser login, verifies the browser account
  matches the Claude Code CLI account; rejects mismatched accounts with
  error and re-login prompt showing the expected email
- Account switch detection: credentials watcher detects CLI account changes,
  clears login browser cache, prompts re-login for the new account
- First-run login prompt: prompts user to log in on first v2 launch
  instead of silently doing nothing
- Extension version shown in status bar tooltip
- Org UUID resolution via /api/bootstrap (CLI org ID != web org ID)

## Bug Fixes
- Lazy-load puppeteer-core and scraper module to prevent crash on load
- Fix 404 on usage API by resolving correct web org UUID

## Chores
- Rebrand HyperSec to HyperI across codebase (marketplace publisher ID
  stays hypersec, display name updated to HyperI)
- Rename terminology: "lightweight" to "streamlined"
- Migrate ai/ submodule to hyperi-ai/
- Update README: account verification, Cloudflare check, account switch
  flow, troubleshooting, privacy section

# Conflicts:
#	package-lock.json
* v2 replaces Puppeteer browser automation with streamlined
HTTP cookie-based fetching. Existing browser sessions are not migrated;
a fresh login is required on first use of v2.

## What's New in v2

### Features
- HTTP cookie-based fetching: usage data via direct API calls (1-3s, no
  browser overhead) replaces full Puppeteer browser automation (~200MB)
- Self-contained 4.5MB bundle: puppeteer-core bundled via esbuild, no
  node_modules at runtime
- Account verification: after browser login, verifies the browser account
  matches the Claude Code CLI account; rejects mismatched accounts with
  error and re-login prompt
- Account switch detection: credentials watcher detects CLI account changes,
  clears login browser cache, prompts re-login for the new account
- First-run login prompt: prompts user to log in on first v2 launch
  instead of silently doing nothing
- Extension version shown in status bar tooltip
- Org UUID resolution via /api/bootstrap (CLI org ID != web org ID)

### Bug Fixes
- Lazy-load puppeteer-core and scraper module to prevent crash on load
- Fix 404 on usage API by resolving correct web org UUID

### Chores
- Rebrand HyperSec to HyperI across codebase (marketplace publisher ID
  stays hypersec per VS Code Marketplace constraints, display name updated)
- Rename terminology: "lightweight" to "streamlined"
- Migrate ai/ submodule to hyperi-ai/

### Documentation
- README: document account verification, Cloudflare check, account switch
  flow, new troubleshooting section for wrong account after login
- README: update Privacy section — self-contained bundle, account verification
- README: fix typos ("ony top of", "nee HyperSec" → "formerly HyperSec")
* Replace browser automation with direct HTTP API calls.

- Replace puppeteer (~200MB) with puppeteer-core (~2MB, no bundled Chromium)
- All usage fetches now via native fetch() with stored sessionKey cookie (1-3s)
- Browser only launched once for initial login flow
- Retain legacy browser scraper as opt-in fallback (claudemeter.useLegacyScraper)
  because usage API endpoints are undocumented and could change without notice
- Remove proper-lockfile dependency, use file-based locks
- Remove headless setting (no longer applicable)
- Add httpFetcher.js as default fetch engine, legacyAuth.js for legacy scraper
- Update README with v2 architecture, rationale, and troubleshooting
- Update package.json settings and command titles

## [1.3.10](https://github.com/hyperi-io/claudemeter/compare/v1.3.9...v1.3.10) (2026-03-04)


### Bug Fixes

* use refreshToken instead of accessToken for account switch detection ([d9e9202](https://github.com/hyperi-io/claudemeter/commit/d9e9202fab172ba3b610a1635e797bcb33b8a7bb))

## [1.3.9](https://github.com/hyperi-io/claudemeter/compare/v1.3.8...v1.3.9) (2026-03-04)


### Bug Fixes

* bump engines.vscode to match @types/vscode 1.109.0 ([ec36f70](https://github.com/hyperi-io/claudemeter/commit/ec36f70adea4d03a3550bf1b97b92a69d7e18f3c))

## [1.3.8](https://github.com/hyperi-io/claudemeter/compare/v1.3.7...v1.3.8) (2026-03-04)


### Bug Fixes

* account swap detection for org and personal accounts ([#6](https://github.com/hyperi-io/claudemeter/issues/6)) ([425b0e0](https://github.com/hyperi-io/claudemeter/commit/425b0e0f8fecdf0731d749aa59b33c40a1ec4eff))
* clear stale login_failed state on manual retry ([#6](https://github.com/hyperi-io/claudemeter/issues/6)) ([3292cd5](https://github.com/hyperi-io/claudemeter/commit/3292cd58f1f92886f719087745a29fc1381e707c))
* correct YAML syntax in CI and release workflows ([ae1f886](https://github.com/hyperi-io/claudemeter/commit/ae1f886ffd2442e6ef7c9ada2476b518f9d01d98))
* detect account switching and show active account in tooltip ([#6](https://github.com/hyperi-io/claudemeter/issues/6)) ([268caad](https://github.com/hyperi-io/claudemeter/commit/268caade0763f657c8a582cccee2b9da70fe6433))
* show plan details on separate tooltip line ([#6](https://github.com/hyperi-io/claudemeter/issues/6)) ([0c08277](https://github.com/hyperi-io/claudemeter/commit/0c0827711fb6d286f4a3c26a158e92f397781109))
* strip org suffix from personal account names in tooltip ([#6](https://github.com/hyperi-io/claudemeter/issues/6)) ([6950f23](https://github.com/hyperi-io/claudemeter/commit/6950f23642141d974dc0928d066245d215b5d4ee))
* use GH_RUNNER_DEFAULT variable instead of hardcoded runner ([3173c7d](https://github.com/hyperi-io/claudemeter/commit/3173c7d84b8434aaeab51554cf031cfce07cde41))
* watch credentials file for account switching, show plan in tooltip ([#6](https://github.com/hyperi-io/claudemeter/issues/6)) ([551b42a](https://github.com/hyperi-io/claudemeter/commit/551b42a97197ab621ae307849a4a9768a6b73f12))

## [1.3.7](https://github.com/hyperi-io/claudemeter/compare/v1.3.6...v1.3.7) (2026-02-21)


### Bug Fixes

* update CI security gate for submodule-aware repo layout ([bb59a71](https://github.com/hyperi-io/claudemeter/commit/bb59a713dfc0a6f0be6230fbac0bde52ceac609c))

## [1.3.6](https://github.com/hyperi-io/claudemeter/compare/v1.3.5...v1.3.6) (2026-02-10)


### Bug Fixes

* add missing assets for marketplace README rendering ([ff3b4ec](https://github.com/hyperi-io/claudemeter/commit/ff3b4ecc530b56f243d2376a2d22c918bda6847b))

## [1.3.5](https://github.com/hyperi-io/claudemeter/compare/v1.3.4...v1.3.5) (2026-02-10)


### Bug Fixes

* compact mode now shows service status icon ([d8d0468](https://github.com/hyperi-io/claudemeter/commit/d8d0468256830a3d9bec7180e58fa30229bdda3a))
* rebrand to hyperi-io, update README screenshots and typos ([ca2cfef](https://github.com/hyperi-io/claudemeter/commit/ca2cfef90549e781fcfa3c6f4d94c13d8fae5c41))
* update .releaserc.json repositoryUrl for hyperi-io rename ([bbf80e5](https://github.com/hyperi-io/claudemeter/commit/bbf80e55eef0216ff1e3db77da1a3a9cbeb54d71))
* update release workflow repo check for hyperi-io rename ([14189a1](https://github.com/hyperi-io/claudemeter/commit/14189a14160b9d111b47c918fc5f78969ebb8469))

## [1.3.4](https://github.com/hypersec-io/claudemeter/compare/v1.3.3...v1.3.4) (2026-02-03)


### Bug Fixes

* change default timeFormat to countdown ([b2c66bb](https://github.com/hypersec-io/claudemeter/commit/b2c66bb4fb9d0954c57a1202f4d7794fc348bcb7))

## [1.3.3](https://github.com/hypersec-io/claudemeter/compare/v1.3.2...v1.3.3) (2026-02-03)


### Bug Fixes

* change default usageFormat to barCircle ([ad49e13](https://github.com/hypersec-io/claudemeter/commit/ad49e136ef231b331ec89804c74e177d0461c73d))

## [1.3.2](https://github.com/hypersec-io/claudemeter/compare/v1.3.1...v1.3.2) (2026-02-02)


### Bug Fixes

* add timeFormat and usageFormat enum settings ([c609731](https://github.com/hypersec-io/claudemeter/commit/c6097315381bdad2729d03118c9e2ab5329ec1b4)), closes [#5](https://github.com/hypersec-io/claudemeter/issues/5)

## [1.3.1](https://github.com/hypersec-io/claudemeter/compare/v1.3.0...v1.3.1) (2026-02-01)


### Bug Fixes

* add status bar position and progress bar options ([63e4b20](https://github.com/hypersec-io/claudemeter/commit/63e4b201d6016871016db7554f22886df7793474)), closes [#2](https://github.com/hypersec-io/claudemeter/issues/2)

# [1.3.0](https://github.com/hypersec-io/claudemeter/compare/v1.2.4...v1.3.0) (2026-02-01)


### Features

* add 24-hour time format option ([7ed71de](https://github.com/hypersec-io/claudemeter/commit/7ed71de14fde2a3571298cefb271dee57e78a094)), closes [#4](https://github.com/hypersec-io/claudemeter/issues/4)

## [1.2.4](https://github.com/hypersec-io/claudemeter/compare/v1.2.3...v1.2.4) (2026-01-31)


### Bug Fixes

* separate poll intervals for local tokens and web scraping ([dfedf01](https://github.com/hypersec-io/claudemeter/commit/dfedf01c2cb75e02dce90988dda656d80330d3e4))

## [1.2.3](https://github.com/hypersec-io/claudemeter/compare/v1.2.2...v1.2.3) (2026-01-31)


### Bug Fixes

* cross-platform line ending handling for JSONL parsing ([971d3b2](https://github.com/hypersec-io/claudemeter/commit/971d3b23caf4e873ed739d629f0d693d52a17538))

## [1.2.2](https://github.com/hypersec-io/claudemeter/compare/v1.2.1...v1.2.2) (2026-01-31)


### Bug Fixes

* Windows token monitoring path handling ([d04eed2](https://github.com/hypersec-io/claudemeter/commit/d04eed25a2634ebf05d8090562c49c830fb8e771))

## [1.2.1](https://github.com/hypersec-io/claudemeter/compare/v1.2.0...v1.2.1) (2026-01-30)


### Bug Fixes

* prevent unnecessary login browser popup on transient errors ([936478f](https://github.com/hypersec-io/claudemeter/commit/936478f641f5e202d332ba294e1205a910be57fb))

# [1.2.0](https://github.com/hypersec-io/claudemeter/compare/v1.1.4...v1.2.0) (2026-01-29)


### Features

* add Claude service status indicator ([194f605](https://github.com/hypersec-io/claudemeter/commit/194f6054d5ee8e6b39d83303f866d764a9eaf506))

## [1.1.4](https://github.com/hypersec-io/claudemeter/compare/v1.1.3...v1.1.4) (2026-01-18)


### Bug Fixes

* multi-window browser coordination ([#3](https://github.com/hypersec-io/claudemeter/issues/3)) ([72aea5d](https://github.com/hypersec-io/claudemeter/commit/72aea5deb005efd5f42b52cc33cb275b6991438f))

## [1.1.3](https://github.com/hypersec-io/claudemeter/compare/v1.1.2...v1.1.3) (2026-01-15)


### Bug Fixes

* revert multi-session changes due to bugs discovered in regression testing ([3c2c3c2](https://github.com/hypersec-io/claudemeter/commit/3c2c3c2776fc6ce2421a4feef9954a99e8ce70a9))

## [1.1.2](https://github.com/hypersec-io/claudemeter/compare/v1.1.1...v1.1.2) (2026-01-15)


### Bug Fixes

* multi-session support showing highest token usage ([aa6b4a6](https://github.com/hypersec-io/claudemeter/commit/aa6b4a6263b9dcbab8f891b4c69ade2748f04409))

## [1.1.1](https://github.com/hypersec-io/claudemeter/compare/v1.1.0...v1.1.1) (2026-01-13)


### Bug Fixes

* remove emojis from release bot comments ([a2a46e5](https://github.com/hypersec-io/claudemeter/commit/a2a46e544e7d1a1d85d0221ea24ac0e5ff47195a))

# [1.1.0](https://github.com/hypersec-io/claudemeter/compare/v1.0.2...v1.1.0) (2026-01-13)


### Features

* support Remote SSH sessions ([96350d7](https://github.com/hypersec-io/claudemeter/commit/96350d765fd63000f0a6e73a5253d17b50966a92)), closes [#1](https://github.com/hypersec-io/claudemeter/issues/1)

## [1.0.2](https://github.com/hypersec-io/claudemeter/compare/v1.0.1...v1.0.2) (2026-01-13)


### Bug Fixes

* use lowercase publisher ID for marketplace ([7c78f23](https://github.com/hypersec-io/claudemeter/commit/7c78f23bcd71a679bceef82ef767d55dc6037d56))

## [1.0.1](https://github.com/hypersec-io/claudemeter/compare/v1.0.0...v1.0.1) (2026-01-13)


### Bug Fixes

* exclude AI tooling from VSIX package ([e178d6f](https://github.com/hypersec-io/claudemeter/commit/e178d6ffe0b80e0e48b520b293568928867b0001))

# 1.0.0 (2026-01-13)


### Bug Fixes

* add keywords to extension for marketplace ([540fa7b](https://github.com/hypersec-io/claudemeter/commit/540fa7bbc6f5316c3c69bd1f8e081dafbb4426a7))
* update README and login screenshots ([bb70dcf](https://github.com/hypersec-io/claudemeter/commit/bb70dcf7ad2c3c9b448a0a98812cf4f07b0702a8))

# 1.0.0 (2026-01-13)


### Bug Fixes

* add keywords to extension for marketplace ([540fa7b](https://github.com/hypersec-io/claudemeter/commit/540fa7bbc6f5316c3c69bd1f8e081dafbb4426a7))
* update README and login screenshots ([bb70dcf](https://github.com/hypersec-io/claudemeter/commit/bb70dcf7ad2c3c9b448a0a98812cf4f07b0702a8))

# 1.0.0 (2026-01-13)


### Bug Fixes

* add keywords to extension for marketplace ([540fa7b](https://github.com/hypersec-io/claudemeter/commit/540fa7bbc6f5316c3c69bd1f8e081dafbb4426a7))

## [1.2.1](https://github.com/hypersec-io/claudemeter/compare/v1.2.0...v1.2.1) (2026-01-13)


### Bug Fixes

* update icon path to match renamed asset ([26e9828](https://github.com/hypersec-io/claudemeter/commit/26e98284b2767318b5d0d34acd94a8dd04e93258))

# [1.2.0](https://github.com/hypersec-io/claudemeter/compare/v1.1.1...v1.2.0) (2026-01-13)


### Features

* add VS Code Marketplace CI deployment and consolidate assets ([73d0816](https://github.com/hypersec-io/claudemeter/commit/73d081681c06f25aaa74e3546fb76e2cb15e250a))

## [1.1.1](https://github.com/hypersec-io/claudemeter/compare/v1.1.0...v1.1.1) (2026-01-12)


### Bug Fixes

* show prepaid credits balance in Extra Usage tooltip ([3ced959](https://github.com/hypersec-io/claudemeter/commit/3ced9590ae38e6ff9912f477a9935a217cfdd839))

# [1.1.0](https://github.com/hypersec-io/claudemeter/compare/v1.0.0...v1.1.0) (2026-01-12)


### Features

* add token-only mode and improve browser detection ([ca4273f](https://github.com/hypersec-io/claudemeter/commit/ca4273f67eb95d19851b1a7416b09f9bad95c019))

# 1.0.0 (2026-01-06)


### Bug Fixes

* **ci:** use gitleaks binary instead of action ([627aea3](https://github.com/hypersec-io/claudemeter/commit/627aea30ea73fdab3e7a7f5b8730dba6a6881325))

# Changelog

All notable changes to Claudemeter will be documented in this file.

## [1.0.0] - 2026-01-06

### Initial Release

Claudemeter is a VS Code extension for monitoring Claude.ai web usage and Claude Code token consumption.

#### Features

- **Direct API Access**: Fast, reliable data retrieval using Claude.ai's internal API
  - 2-3x faster than traditional web scraping
  - Intelligent fallback to HTML scraping if API fails

- **Comprehensive Usage Tracking**: Monitor all Claude.ai usage metrics
  - Session usage with reset countdown
  - Rolling weekly usage
  - Sonnet model weekly usage
  - Opus model weekly usage (Max plans)
  - Extra Usage (spending cap) monitoring

- **Claude Code Token Tracking**: Real-time monitoring of development sessions
  - Automatic JSONL file monitoring
  - Per-project token tracking
  - Input, output, and cache token breakdown

- **Configurable Status Bar**: Choose which metrics to display
  - Session, Weekly, Sonnet, Opus, Tokens, Credits
  - Each metric can be shown/hidden independently
  - Color-coded warnings (configurable thresholds)
  - Detailed tooltips with reset times and activity status

- **Configurable Thresholds**: Customize warning and error levels
  - Global warning threshold (default 80%)
  - Global error threshold (default 90%)
  - Per-gauge overrides for session, tokens, weekly, Sonnet, Opus, credits
  - Token threshold defaults to 65% (VS Code auto-compacts at ~65-75%)

- **Auto-Refresh**: Configurable interval (1-60 minutes, default 5)

- **Silent Mode**: Runs browser in headless mode, shows only if login needed

- **Session Persistence**: Log in once, stay authenticated across sessions

---

**Attribution:** Based on [claude-usage-monitor](https://github.com/Gronsten/claude-usage-monitor) by Mark Campbell.
