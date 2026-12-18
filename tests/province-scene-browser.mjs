// Compatibility entry point: geographic scene assertions have been replaced by
// real galaxy/stage/landmark checks. No scene or media mocks are installed.
process.env.GALAXY_VIEWPORT ||= process.env.SCENE_VIEWPORT;
process.env.GALAXY_PROVINCES ||= process.env.SCENE_PROVINCES;
process.env.GALAXY_SCREENSHOTS ||= process.env.SCENE_SCREENSHOTS;
process.env.GALAXY_RESULTS ||= process.env.SCENE_RESULTS;
await import('./galaxy-browser.mjs');
