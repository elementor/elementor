import { useIsLegacyElementsPanelSelected } from '@elementor/editor-elements-panel';

import { useOpenDesignSystemToolbar } from './use-open-design-system-toolbar';

const EVENT_TOGGLE = 'elementor/toggle-design-system';

export function useSidebarDesignSystemProps() {
	const toolbarProps = useOpenDesignSystemToolbar();
	const isLegacySelected = useIsLegacyElementsPanelSelected();

	return {
		...toolbarProps,
		id: 'e-editor-design-system',
		onClick: () => {
			if ( toolbarProps.selected ) {
				window.dispatchEvent( new CustomEvent( EVENT_TOGGLE, { detail: { close: true } } ) );

				return;
			}

			toolbarProps.onClick?.();
		},
		disabled: ( toolbarProps.disabled ?? false ) || ( isLegacySelected && ! toolbarProps.selected ),
	};
}
