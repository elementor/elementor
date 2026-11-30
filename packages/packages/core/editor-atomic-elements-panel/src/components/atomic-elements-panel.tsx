import * as React from 'react';
<<<<<<< HEAD
import { useState } from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle } from '@elementor/editor-panels';
import { Box, ErrorBoundary, Tab, Tabs } from '@elementor/ui';
=======
import { useMemo, useState } from 'react';
import { Panel, PanelBody, PanelHeader, PanelHeaderTitle, PanelStickyPromotion } from '@elementor/editor-panels';
import { Box, ErrorBoundary, Tab, Tabs, Typography } from '@elementor/ui';
>>>>>>> upstream/main
import { __ } from '@wordpress/i18n';

import {
	CREATIVE_PANEL_TAB,
	ELEMENTS_PANEL_TAB,
	MY_LIBRARY_PANEL_TAB,
} from '../consts/panel-tabs';
import { isCreativeTabEnabled } from '../gate';
import { AtomicPanelFallback } from './atomic-panel-fallback';
import { CreativeTab } from './creative-tab';
import { ElementsTabBody } from './elements-tab-body';
import { ElementsPanelSwitcher, type ElementsPanelSwitcherProps } from './elements-panel-switcher';
import { MyLibraryTabPlaceholder } from './my-library-tab-placeholder';

const HEADER_SX = {
	justifyContent: 'space-between',
	boxSizing: 'border-box',
	height: 48,
	gap: 0,
	flexShrink: 0,
	borderBottom: 1,
	borderColor: 'divider',
};

const TITLE_SX = {
	flex: 1,
	textAlign: 'center',
	'&.MuiTypography-root': { fontSize: 15, fontWeight: 700, lineHeight: '15px' },
};

const TABS_SX = {
	flexShrink: 0,
	minHeight: 36,
	borderBottom: 1,
	borderColor: 'divider',
	'& .MuiTabs-indicator': { height: 3, backgroundColor: 'text.primary' },
	'& .MuiTab-root.MuiTab-root': {
		minHeight: 35,
		py: 0,
		fontSize: 12,
		fontWeight: 400,
		letterSpacing: 'normal',
		textTransform: 'none',
		color: 'text.secondary',
		'&.Mui-selected': { color: 'text.primary' },
	},
};

const PANEL_BODY_SX = { overflowY: 'auto', height: 'auto', flex: 1, minHeight: 0 };

export function AtomicElementsPanel( props: Omit< ElementsPanelSwitcherProps, 'value' > ) {
	const showCreativeTab = isCreativeTabEnabled();
	const [ activeTab, setActiveTab ] = useState( ELEMENTS_PANEL_TAB );

	return (
		<ErrorBoundary fallback={ <AtomicPanelFallback close={ props.close } /> }>
			<Panel>
				<PanelHeader sx={ HEADER_SX }>
					<PanelHeaderTitle sx={ TITLE_SX }>{ __( 'Add', 'elementor' ) }</PanelHeaderTitle>
					<Box sx={ { display: 'flex', alignItems: 'center', px: 1.5 } }>
						<ElementsPanelSwitcher value="atomic" { ...props } />
					</Box>
				</PanelHeader>
				<Tabs
					value={ activeTab }
					onChange={ ( _, value ) => setActiveTab( value ) }
					variant="fullWidth"
					aria-label={ __( 'Elements panel tabs', 'elementor' ) }
					sx={ TABS_SX }
				>
					<Tab value={ ELEMENTS_PANEL_TAB } label={ __( 'Elements', 'elementor' ) } />
					{ showCreativeTab && <Tab value={ CREATIVE_PANEL_TAB } label={ __( 'Creative', 'elementor' ) } /> }
					<Tab value={ MY_LIBRARY_PANEL_TAB } label={ __( 'My Library', 'elementor' ) } />
				</Tabs>
<<<<<<< HEAD
				<PanelBody sx={ { overflowY: 'auto' } }>
					{ activeTab === ELEMENTS_PANEL_TAB && <ElementsTabBody /> }
					{ activeTab === CREATIVE_PANEL_TAB && showCreativeTab && <CreativeTab /> }
					{ activeTab === MY_LIBRARY_PANEL_TAB && <MyLibraryTabPlaceholder /> }
=======
				<PanelBody sx={ PANEL_BODY_SX } onKeyDown={ onKeyDown }>
					<ElementsSearch
						value={ query }
						isSearching={ isSearching }
						onChange={ setQuery }
						groups={ groups }
					/>
					<Box sx={ { px: 2 } }>
						{ groups.length === 0 ? (
							<Box sx={ { py: 4, textAlign: 'center' } }>
								<Typography variant="body2" color="text.secondary">
									{ isSearching
										? __(
												'No elements found. Clear the search or switch to the Legacy panel.',
												'elementor'
										  )
										: __( 'No atomic elements available.', 'elementor' ) }
								</Typography>
							</Box>
						) : (
							groups.map( ( group ) => (
								<ElementGroup key={ group.id } group={ group } forceOpen={ isSearching } />
							) )
						) }
					</Box>
>>>>>>> upstream/main
				</PanelBody>
				<PanelStickyPromotion />
			</Panel>
		</ErrorBoundary>
	);
}
