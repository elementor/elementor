import * as React from 'react';
import { useEffect, useRef } from 'react';
import { bootAngieSdk, canUseAngiePluginSidebar, EDITOR_ANGIE_CONTAINER_ID } from '@elementor/editor-angie';
import { closeFloatingPanel, FloatingPanelBody, useFloatingPanelStatus } from '@elementor/editor-floating-panels';

import { ANGIE_PANEL_ID } from '../constants';
import { writeSidebarState } from '../sidebar-state';

export default function AngiePanel() {
	const { isOpen } = useFloatingPanelStatus( ANGIE_PANEL_ID );
	const hasRequestedBoot = useRef( false );
	const skipSharedStateWrite = useRef( true );

	useEffect( () => {
		if ( skipSharedStateWrite.current ) {
			skipSharedStateWrite.current = false;
			return;
		}

		writeSidebarState( isOpen );
	}, [ isOpen ] );

	useEffect( () => {
		if ( ! isOpen ) {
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

		void bootAngieSdk().catch( ( error ) => {
			hasRequestedBoot.current = false;
			// eslint-disable-next-line no-console
			console.error( 'Angie SDK boot failed:', error );
		} );
	}, [ isOpen ] );

	return (
		<FloatingPanelBody>
			<div
				id={ EDITOR_ANGIE_CONTAINER_ID }
				role="region"
				aria-label="Angie"
				style={ { height: '100%', width: '100%' } }
			/>
		</FloatingPanelBody>
	);
}
