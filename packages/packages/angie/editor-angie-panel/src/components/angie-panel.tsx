import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { AngieConsentPanel } from '@elementor/ai-consent';
import {
	bootAngieSdk,
	canUseAngiePluginSidebar,
	clearPendingConsentRequest,
	consumePendingConsentRequest,
	EDITOR_ANGIE_CONTAINER_ID,
	getAngieState,
	openAngie,
} from '@elementor/editor-angie';
import {
	closeFloatingPanel,
	FloatingPanelBody,
	FloatingPanelHeader,
	useFloatingPanelStatus,
} from '@elementor/editor-floating-panels';
import { AngieIcon } from '@elementor/icons';

import { ANGIE_PANEL_ID } from '../constants';
import { writeSidebarState } from '../sidebar-state';

type EditorAngieConfig = {
	canSaveSiteConsent?: boolean;
	hasConsent?: boolean;
};

const getCanSaveSiteConsent = (): boolean => {
	const config = ( window as unknown as { elementorEditorAngie?: EditorAngieConfig } ).elementorEditorAngie;

	return config?.canSaveSiteConsent ?? true;
};

const getHasConsent = (): boolean => {
	const config = ( window as unknown as { elementorEditorAngie?: EditorAngieConfig } ).elementorEditorAngie;

	return config?.hasConsent ?? false;
};

export default function AngiePanel() {
	const { isOpen } = useFloatingPanelStatus( ANGIE_PANEL_ID );
	const hasRequestedBoot = useRef( false );
	const skipSharedStateWrite = useRef( true );
	const [ needsConsent, setNeedsConsent ] = useState( () => getAngieState() === 'promo' );

	useEffect( () => {
		if ( skipSharedStateWrite.current ) {
			skipSharedStateWrite.current = false;
			return;
		}

		writeSidebarState( isOpen );
	}, [ isOpen ] );

	useEffect( () => {
		if ( ! isOpen && needsConsent ) {
			clearPendingConsentRequest();
		}
	}, [ isOpen, needsConsent ] );

	useEffect( () => {
		if ( ! isOpen || needsConsent ) {
			return;
		}

		if ( canUseAngiePluginSidebar() ) {
			skipSharedStateWrite.current = true;
			closeFloatingPanel( ANGIE_PANEL_ID );
			return;
		}

		if ( hasRequestedBoot.current ) {
			return;
		}

		hasRequestedBoot.current = true;

		const pendingRequest = consumePendingConsentRequest();
		const boot = pendingRequest ? openAngie( pendingRequest ) : bootAngieSdk();

		void boot.catch( ( error ) => {
			hasRequestedBoot.current = false;
			// eslint-disable-next-line no-console
			console.error( 'Angie SDK boot failed:', error );
		} );
	}, [ isOpen, needsConsent ] );

	return (
		<>
			<FloatingPanelHeader panelId={ ANGIE_PANEL_ID } title="Angie" icon={ AngieIcon } />
			<FloatingPanelBody>
				{ needsConsent && (
					<AngieConsentPanel
						canSaveSiteConsent={ getCanSaveSiteConsent() }
						onConsented={ () => {
							if ( getHasConsent() ) {
								setNeedsConsent( false );
							}
						} }
					/>
				) }
				<div
					id={ EDITOR_ANGIE_CONTAINER_ID }
					role="region"
					aria-label="Angie"
					style={ { height: '100%', width: '100%', display: needsConsent ? 'none' : 'block' } }
				/>
			</FloatingPanelBody>
		</>
	);
}
