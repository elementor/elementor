import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

export const getRailLocation = ( locations: Record< string, string > ) =>
	isEditorExperienceEnabled() ? locations.sidebar : locations.topBar;
