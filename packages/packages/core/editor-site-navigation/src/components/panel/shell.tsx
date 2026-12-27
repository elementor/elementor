import * as React from 'react';
import { useCallback, useRef, useState } from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { Box, Divider, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type Slug } from '../../api/post';
import {
	ContentPanelCoordinatorProvider,
	type ContentPanelSectionId,
	type SiteContentView,
} from '../../contexts/content-panel-coordinator';
import { PostListContextProvider } from '../../contexts/post-list-context';
import { SiteContentSectionToolbarProvider } from '../../contexts/site-content-section-toolbar';
import useAccessiblePanelPostTypes from '../../hooks/use-accessible-panel-post-types';
import { trackSiteContent } from '../../utils/tracking';
import { getContentPanelShellHeaderStackSx } from './content-panel-chrome';
import ContentPanelHeaderAdd from './content-panel-header-add';
import ContentPanelSectionHeaderActions from './content-panel-section-header-actions';
import ErrorSnackbar from './error-snackbar';
import ShellPanelBodyContent from './shell-panel-body-content';
import { SiteContentSectionHeader } from './site-content-section-header';

function isPostTypeSectionView( view: SiteContentView, accessiblePostTypes: Slug[] ): view is Slug {
	return view !== null && accessiblePostTypes.includes( view as Slug );
}

const Shell = () => {
	const sidebarPanelChrome = isEditorExperienceEnabled();
	const [ isErrorSnackbarOpen, setIsErrorSnackbarOpen ] = useState( false );
	const { accessiblePostTypes, isUserPending, showUserLoadError } = useAccessiblePanelPostTypes();
	const [ currentView, setCurrentView ] = useState< SiteContentView >( null );
	const clearPendingCreateRef = useRef< ( () => void ) | undefined >();

	const openSection = useCallback( ( sectionId: ContentPanelSectionId ) => {
		clearPendingCreateRef.current?.();
		setCurrentView( sectionId );
	}, [] );

	const goHome = useCallback( () => {
		clearPendingCreateRef.current?.();
		setCurrentView( null );
	}, [] );

	// A section the user can no longer access (e.g. capabilities changed) falls back to home, header and body alike.
	const postTypeSection = isPostTypeSectionView( currentView, accessiblePostTypes as Slug[] );
	const activeView: SiteContentView = postTypeSection ? currentView : null;
	const panel = (
		<Panel>
			<PanelHeader>
				<Stack
					alignItems="center"
					direction="row"
					spacing={ 0.5 }
					sx={ getContentPanelShellHeaderStackSx( sidebarPanelChrome ) }
				>
					{ activeView === null ? (
						<>
							<PanelHeaderTitle sx={ { flex: 1, minWidth: 0, textAlign: 'start' } }>
								{ __( 'Site content', 'elementor' ) }
							</PanelHeaderTitle>
							<ContentPanelHeaderAdd />
						</>
					) : (
						<>
							<SiteContentSectionHeader
								sectionId={ activeView }
								onBack={ () => {
									trackSiteContent( 'backClicked', { section: activeView } );
									goHome();
								} }
							/>
							<ContentPanelSectionHeaderActions />
						</>
					) }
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
						currentView={ activeView }
						isUserPending={ isUserPending }
						onSelectSection={ openSection }
						showUserLoadError={ showUserLoadError }
					/>
				</Box>
				<ErrorSnackbar open={ isErrorSnackbarOpen } onClose={ () => setIsErrorSnackbarOpen( false ) } />
			</PanelBody>
		</Panel>
	);

	const panelWithProviders = postTypeSection ? (
		<PostListContextProvider type={ currentView } setError={ () => setIsErrorSnackbarOpen( true ) }>
			<SiteContentSectionToolbarProvider statusFilterCountSlugs={ [ currentView ] }>
				{ panel }
			</SiteContentSectionToolbarProvider>
		</PostListContextProvider>
	) : (
		panel
	);

	return (
		<ContentPanelCoordinatorProvider
			clearPendingCreateRef={ clearPendingCreateRef }
			onNavigateToSection={ openSection }
		>
			{ panelWithProviders }
		</ContentPanelCoordinatorProvider>
	);
};

export default Shell;
