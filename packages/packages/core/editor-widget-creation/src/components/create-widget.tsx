import * as React from 'react';
import { useEffect, useState } from 'react';
import { ConsentModal } from '@elementor/ai-consent-modal';
import { isAngieAvailable, openAngieInAskMode, sendPromptToAngie } from '@elementor/editor-mcp';
import { trackEvent } from '@elementor/events';
import { __ } from '@wordpress/i18n';

type ShowModalEventDetail = {
	prompt?: string;
	entry_point: string;
};

type CreateWidgetModalProps = {
	entryPoint: string;
	prompt?: string;
	onClose: () => void;
};

const CREATE_WIDGET_EVENT = 'elementor/editor/create-widget';
const ANGIE_MODAL_PROMOTION_IMAGE_URL =
	'https://assets.elementor.com/packages/v1/images/angie-top-bar-promotion-modal-0926.png';
const ANGIE_CTA_CLICKED_EVENT = 'ai_widget_cta_clicked' as const;
const ANGIE_INSTALL_ABANDONED_EVENT = 'angie_install_abandoned' as const;

function CreateWidgetModal( { entryPoint, prompt, onClose }: CreateWidgetModalProps ) {
	const handleClose = () => {
		trackEvent( {
			eventName: ANGIE_INSTALL_ABANDONED_EVENT,
			abandon_step: 'install_modal',
			trigger_source: entryPoint,
		} );

		onClose();
	};

	const handleConsented = () => {
		onClose();

		if ( prompt ) {
			sendPromptToAngie( prompt );
		} else {
			openAngieInAskMode();
		}
	};

	return (
		<ConsentModal
			open
			title={
				<>
					{ __( 'Pages, layouts,', 'elementor' ) }
					<br />
					{ __( 'widgets and more', 'elementor' ) }
				</>
			}
			description={ __(
				'Ask AI to build pages, layouts, widgets, and more directly in Elementor.',
				'elementor'
			) }
			imageUrl={ ANGIE_MODAL_PROMOTION_IMAGE_URL }
			onClose={ handleClose }
			onConsented={ handleConsented }
		/>
	);
}

export function CreateWidget() {
	const [ modalData, setModalData ] = useState< ShowModalEventDetail | null >( null );

	useEffect( () => {
		const handleShow = ( event: Event ) => {
			const customEvent = event as CustomEvent< ShowModalEventDetail >;
			const hasAngieInstalled = isAngieAvailable();

			trackEvent( {
				eventName: ANGIE_CTA_CLICKED_EVENT,
				entry_point: customEvent.detail.entry_point,
				has_angie_installed: hasAngieInstalled,
			} );

			if ( hasAngieInstalled ) {
				sendPromptToAngie( customEvent.detail?.prompt );

				return;
			}

			setModalData( customEvent.detail );
		};

		window.addEventListener( CREATE_WIDGET_EVENT, handleShow );

		return () => {
			window.removeEventListener( CREATE_WIDGET_EVENT, handleShow );
		};
	}, [] );

	if ( ! modalData ) {
		return null;
	}

	return (
		<CreateWidgetModal
			entryPoint={ modalData.entry_point }
			prompt={ modalData.prompt }
			onClose={ () => setModalData( null ) }
		/>
	);
}
