import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

export const getDesignSystemOpenedFrom = () => ( isEditorExperienceEnabled() ? 'sidebar' : 'top_bar' );
