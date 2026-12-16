import { useEffect } from 'react';
import { isAngieAvailable, sendPromptToAngie } from '@elementor/editor-mcp';
import { trackEvent } from '@elementor/events';

type ShowWidgetEventDetail = {
	prompt?: string;
	entry_point: string;
};

const CREATE_WIDGET_EVENT = 'elementor/editor/create-widget';
const ANGIE_CTA_CLICKED_EVENT = 'ai_widget_cta_clicked' as const;

const getOpenAngie = () => window.elementorV2?.editorAngie?.openAngie;

export function CreateWidget() {
	useEffect( () => {
		const handleShow = ( event: Event ) => {
			const customEvent = event as CustomEvent< ShowWidgetEventDetail >;
			const hasAngieInstalled = isAngieAvailable();

			trackEvent( {
				eventName: ANGIE_CTA_CLICKED_EVENT,
				entry_point: customEvent.detail.entry_point,
				has_angie_installed: hasAngieInstalled,
			} );

			const openAngie = getOpenAngie();

			if ( ! openAngie ) {
				if ( hasAngieInstalled ) {
					sendPromptToAngie( customEvent.detail.prompt );
				}
				return;
			}

			void openAngie( {
				prompt: customEvent.detail.prompt ?? '',
			} );
		};

		window.addEventListener( CREATE_WIDGET_EVENT, handleShow );

		return () => {
			window.removeEventListener( CREATE_WIDGET_EVENT, handleShow );
		};
	}, [] );

	return null;
}
