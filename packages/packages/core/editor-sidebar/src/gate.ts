import { isExperimentActive } from '@elementor/editor-v1-adapters';

const V4_EXPERIMENT = 'e_atomic_elements';
const EDITOR_EXPERIENCE_EXPERIMENT = 'e_editor_experience';

export function isEditorExperienceEnabled() {
	return isExperimentActive( V4_EXPERIMENT ) && isExperimentActive( EDITOR_EXPERIENCE_EXPERIMENT );
}
