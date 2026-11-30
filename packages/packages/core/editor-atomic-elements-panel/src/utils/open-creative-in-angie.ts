import { isAngieAvailable, openAngieInAskMode } from '@elementor/editor-mcp';

const CREATE_WIDGET_EVENT = 'elementor/editor/create-widget';

export function openCreativeInAngie( prompt: string ): void {
	if ( isAngieAvailable() ) {
		openAngieInAskMode( prompt );

		return;
	}

	window.dispatchEvent(
		new CustomEvent( CREATE_WIDGET_EVENT, {
			detail: {
				entry_point: 'creative_tab',
				prompt,
			},
		} )
	);
}