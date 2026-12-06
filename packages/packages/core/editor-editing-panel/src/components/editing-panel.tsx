import * as React from 'react';
import {
	ControlActionsProvider,
	ControlReplacementsProvider,
	getControlReplacements,
} from '@elementor/editor-controls';
import { useSelectedElementSettings } from '@elementor/editor-elements';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle, PanelStickyPromotion } from '@elementor/editor-panels';
import { ThemeProvider } from '@elementor/editor-ui';
import { AtomIcon } from '@elementor/icons';
import { createLocation } from '@elementor/locations';
import { controlActionsMenu } from '@elementor/menus';
import { SessionStorageProvider } from '@elementor/session';
import { ErrorBoundary } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { ElementProvider } from '../contexts/element-context';
import { getEditingPanelHeaderReplacement } from '../editing-panel-header-replacement-registry';
import { getEditingPanelReplacement } from '../editing-panel-replacement-registry';
import { EditorPanelErrorFallback } from './editing-panel-error-fallback';
import { EditingPanelTabs } from './editing-panel-tabs';

export const { Slot: PanelHeaderTopSlot, inject: injectIntoPanelHeaderTop } = createLocation();

const { useMenuItems } = controlActionsMenu;

export const EditingPanel = () => {
	const { element, elementType, settings } = useSelectedElementSettings();
	const controlReplacements = getControlReplacements();
	const menuItems = useMenuItems().default;

	if ( ! element || ! elementType ) {
		return null;
	}

	/* translators: %s: Element type title. */
	const panelTitle = __( 'Edit %s', 'elementor' ).replace( '%s', elementType.title );

	const { component: ReplacementComponent } = getEditingPanelReplacement( element, elementType ) ?? {};
	const { component: HeaderReplacementComponent } = getEditingPanelHeaderReplacement( element, elementType ) ?? {};

	let panelContent = (
		<>
			<PanelHeader>
				{ HeaderReplacementComponent ? (
					<HeaderReplacementComponent />
				) : (
					<>
						<PanelHeaderTitle>{ panelTitle }</PanelHeaderTitle>
						<AtomIcon fontSize="small" sx={ { color: 'text.tertiary' } } />
					</>
				) }
			</PanelHeader>
			<PanelBody sx={ { height: 'auto', flex: 1, minHeight: 0 } }>
				<EditingPanelTabs />
			</PanelBody>
			<PanelStickyPromotion />
		</>
	);

	if ( ReplacementComponent ) {
		panelContent = <ReplacementComponent />;
	}

	return (
		<ErrorBoundary fallback={ <EditorPanelErrorFallback /> }>
			<SessionStorageProvider prefix={ 'elementor' }>
				<ThemeProvider>
					<ControlActionsProvider items={ menuItems }>
						<ControlReplacementsProvider replacements={ controlReplacements }>
							<ElementProvider element={ element } elementType={ elementType } settings={ settings }>
								<Panel>
									<PanelHeaderTopSlot />
									{ panelContent }
								</Panel>
							</ElementProvider>
						</ControlReplacementsProvider>
					</ControlActionsProvider>
				</ThemeProvider>
			</SessionStorageProvider>
		</ErrorBoundary>
	);
};
