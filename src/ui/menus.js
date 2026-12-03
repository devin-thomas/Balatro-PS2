// Menus barrel re-exporting Title, Profile, New Run, Options, and Collection screens.

export { drawTitleScreen, handleTitleInput, drawProfileScreen, handleProfileInput } from "./menus/title_profile.js";
export { drawNewRunScreen, handleNewRunInput } from "./menus/new_run.js";
export {
    drawOptionsScreen,
    handleOptionsInput,
    drawCollectionScreen,
    handleCollectionInput,
} from "./menus/options_collection.js";
