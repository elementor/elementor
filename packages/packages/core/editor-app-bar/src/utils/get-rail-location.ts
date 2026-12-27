import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

export const getRailLocation = ( locations: Record< string, string > ) =>
	isEditorExperienceEnabled() ? locations.sidebar : locations.topBar;

export const getRailSecondaryLocation = ( secondaryLocations: Record< string, string >, sidebarItem: string ) =>
	isEditorExperienceEnabled() ? secondaryLocations[ sidebarItem ] : secondaryLocations.elementorLogo;
