import * as React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle } from '@elementor/editor-panels';
import { isSidebarEnabled } from '@elementor/editor-sidebar';
import { Box, Divider, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type Slug } from '../../api/post';
import {
	ContentPanelCoordinatorProvider,
	type ContentPanelSectionId,
} from '../../contexts/content-panel-coordinator';
import useAccessiblePanelPostTypes from '../../hooks/use-accessible-panel-post-types';
import {
	getInitialSiteContentView,
	notifySiteContentViewChange,
	type SiteContentView,
} from '../../site-content-view';
import { contentPanelHeaderStackSx } from './content-panel-chrome';
import ContentPanelHeaderAdd from './content-panel-header-add';
import ErrorSnackbar from './error-snackbar';
import { SiteContentSectionHeader } from './site-content-section-header';
import ShellPanelBodyContent from './shell-panel-body-content';

const Shell = () => {
	const sidebarPanelChrome = isSidebarEnabled();
	const [ isErrorSnackbarOpen, setIsErrorSnackbarOpen ] = useState( false );
	const { accessiblePostTypes, isUserPending, showUserLoadError } = useAccessiblePanelPostTypes();
	const [ currentView, setCurrentView ] = useState< SiteContentView >( () => getInitialSiteContentView() );

	const openSection = useCallback( ( sectionId: ContentPanelSectionId ) => {
		setCurrentView( sectionId );
		notifySiteContentViewChange( sectionId );
	}, [] );

	const goHome = useCallback( () => {
		setCurrentView( null );
		notifySiteContentViewChange( null );
	}, [] );

	useEffect( () => {
		notifySiteContentViewChange( currentView );
	}, [ currentView ] );

	const showHome = currentView === null;

	return (
		<ContentPanelCoordinatorProvider onNavigateToSection={ openSection }>
			<Panel>
				<PanelHeader>
					<Stack
						alignItems="center"
						direction="row"
						spacing={ 0.5 }
						sx={ {
							...contentPanelHeaderStackSx,
							...( sidebarPanelChrome ? {} : { p: 1, pl: 2 } ),
						} }
					>
						{ showHome ? (
							<PanelHeaderTitle sx={ { flex: 1, minWidth: 0, textAlign: 'start' } }>
								{ __( 'Site content', 'elementor' ) }
							</PanelHeaderTitle>
						) : (
							<SiteContentSectionHeader sectionId={ currentView } onBack={ goHome } />
						) }
						{ showHome ? <ContentPanelHeaderAdd /> : null }
					</Stack>
				</PanelHeader>
				<Divider />
				<PanelBody
					sx={ {
						display: 'flex',
						flexDirection: 'column',
						height: '100%',
						overflow: 'hidden',
						minHeight: 0,
					} }
				>
					<Box sx={ { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' } }>
						<ShellPanelBodyContent
							accessiblePostTypes={ accessiblePostTypes as Slug[] }
							currentView={ currentView }
							isUserPending={ isUserPending }
							onListError={ () => setIsErrorSnackbarOpen( true ) }
							onSelectSection={ openSection }
							showUserLoadError={ showUserLoadError }
						/>
					</Box>
					<ErrorSnackbar open={ isErrorSnackbarOpen } onClose={ () => setIsErrorSnackbarOpen( false ) } />
				</PanelBody>
			</Panel>
		</ContentPanelCoordinatorProvider>
	);
};

export default Shell;